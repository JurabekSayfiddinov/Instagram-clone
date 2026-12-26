import { Router } from "express"
import { z } from "zod"
import { prisma } from "../config/prisma.js"
import { authMiddleware } from "../middlewares/auth.middleware.js"
import { AppError } from "../utils/app-error.js"

/**
 * 1-on-1 audio/video calls in Direct.
 * Signalling is stored in the shared DB (table "Call"), so it works even when
 * the caller and the callee run different API servers.
 * The caller posts a full SDP offer, the callee polls /incoming and posts an answer,
 * both poll /:id for the status (this also acts as a heartbeat).
 */
const router = Router()
const RING_MS = 40_000 // unanswered call becomes "missed"
const IDLE_MS = 25_000 // active call ends if one side stops polling

const personSelect = { id: true, username: true, fullName: true, avatarUrl: true } as const
const sdpBody = z.object({ sdp: z.string().min(1).max(32_000) })
type CallRow = NonNullable<Awaited<ReturnType<typeof prisma.call.findUnique>>>

function fmt(ms: number) {
  const s = Math.round(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`
}

/** Ends the call once (safe if both servers try) and writes a chat message like Instagram. */
async function finish(call: CallRow, byUserId?: string) {
  const { count } = await prisma.call.updateMany({ where: { id: call.id, status: { not: "ended" } }, data: { status: "ended" } })
  if (!count) return
  const kind = call.video ? "Видеозвонок" : "Аудиозвонок"
  const content = call.status === "active" && call.startedAt
    ? `📞 ${kind} · ${fmt(Date.now() - call.startedAt.getTime())}`
    : byUserId === call.calleeId ? `📞 ${kind} отклонён` : `📞 Пропущенный ${kind.toLowerCase()}`
  await prisma.$transaction([
    prisma.message.create({ data: { conversationId: call.conversationId, senderId: call.callerId, content } }),
    prisma.conversation.update({ where: { id: call.conversationId }, data: { updatedAt: new Date() } }),
  ])
}

const isStale = (call: CallRow, now = Date.now()) =>
  (call.status === "ringing" && now - call.createdAt.getTime() > RING_MS) ||
  (call.status === "active" &&
    (now - call.callerSeenAt.getTime() > IDLE_MS || now - (call.calleeSeenAt ?? call.callerSeenAt).getTime() > IDLE_MS))

async function getCall(id: string, userId: string) {
  const call = await prisma.call.findUnique({ where: { id } })
  if (!call || (call.callerId !== userId && call.calleeId !== userId)) throw new AppError(404, "Call not found")
  return call
}

/** Is the user in a live (not stale) call? Stale ones are closed on the way. */
async function busy(userId: string) {
  const open = await prisma.call.findMany({
    where: { status: { not: "ended" }, OR: [{ callerId: userId }, { calleeId: userId }] },
  })
  let live = false
  for (const call of open) {
    if (isStale(call)) await finish(call)
    else live = true
  }
  return live
}

router.use(authMiddleware, (req, res, next) => {
  res.set("Cache-Control", "private, no-store")
  if (req.method !== "GET" && req.get("origin") !== (process.env.CLIENT_URL || "http://localhost:3000")) {
    next(new AppError(403, "Untrusted request origin"))
    return
  }
  next()
})

// Start a call
router.post("/", async (req, res) => {
  const body = z.object({ conversationId: z.string().uuid(), video: z.boolean(), sdp: z.string().min(1).max(32_000) }).safeParse(req.body)
  if (!body.success) throw new AppError(400, "Invalid call request")
  const userId = req.userId!
  const participants = await prisma.conversationParticipant.findMany({
    where: { conversationId: body.data.conversationId },
    select: { userId: true },
  })
  const other = participants.find((p) => p.userId !== userId)
  if (!participants.some((p) => p.userId === userId) || !other) throw new AppError(403, "Not a participant")
  if (await busy(userId)) throw new AppError(409, "Вы уже в звонке")
  if (await busy(other.userId)) throw new AppError(409, "Пользователь занят")
  const call = await prisma.call.create({
    data: { conversationId: body.data.conversationId, callerId: userId, calleeId: other.userId, video: body.data.video, offer: body.data.sdp },
  })
  res.status(201).json({ data: { id: call.id } })
})

// Callee polls for an incoming call
router.get("/incoming", async (req, res) => {
  const call = await prisma.call.findFirst({
    where: { calleeId: req.userId!, status: "ringing", createdAt: { gt: new Date(Date.now() - RING_MS) } },
    orderBy: { createdAt: "desc" },
  })
  if (!call) {
    res.json({ data: null })
    return
  }
  const caller = await prisma.user.findUnique({ where: { id: call.callerId }, select: personSelect })
  res.json({ data: { id: call.id, conversationId: call.conversationId, caller, video: call.video, offer: call.offer } })
})

// Both sides poll the call state (also a heartbeat)
router.get("/:id", async (req, res) => {
  const userId = req.userId!
  let call = await getCall(req.params.id, userId)
  if (call.status !== "ended" && isStale(call)) {
    await finish(call)
    call = { ...call, status: "ended" }
  }
  if (call.status !== "ended") {
    await prisma.call.update({
      where: { id: call.id },
      data: call.callerId === userId ? { callerSeenAt: new Date() } : { calleeSeenAt: new Date() },
    })
  }
  res.json({
    data: {
      status: call.status,
      answer: call.callerId === userId ? call.answer : null,
      startedAt: call.startedAt?.getTime() ?? null,
    },
  })
})

router.post("/:id/answer", async (req, res) => {
  const userId = req.userId!
  const call = await getCall(req.params.id, userId)
  if (call.calleeId !== userId) throw new AppError(403, "Only the callee can answer")
  const body = sdpBody.safeParse(req.body)
  if (!body.success) throw new AppError(400, "Invalid session description")
  const now = new Date()
  const { count } = await prisma.call.updateMany({
    where: { id: call.id, status: "ringing" },
    data: { answer: body.data.sdp, status: "active", startedAt: now, calleeSeenAt: now, callerSeenAt: now },
  })
  if (!count) throw new AppError(410, "Call has ended")
  res.json({ data: { ok: true } })
})

router.post("/:id/end", async (req, res) => {
  const call = await getCall(req.params.id, req.userId!)
  await finish(call, req.userId!)
  res.json({ data: { ok: true } })
})

export default router
