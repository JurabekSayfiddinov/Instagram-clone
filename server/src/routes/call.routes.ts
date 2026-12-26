import { randomUUID } from "node:crypto"
import { Router } from "express"
import { z } from "zod"
import { prisma } from "../config/prisma.js"
import { authMiddleware } from "../middlewares/auth.middleware.js"
import { AppError } from "../utils/app-error.js"

/**
 * 1-on-1 audio/video calls in Direct.
 * Signalling lives in memory (like Live): the caller posts a full SDP offer,
 * the callee polls /incoming, posts an answer, both poll /:id for status.
 */
const router = Router()
const RING_MS = 40_000 // unanswered call becomes "missed"
const IDLE_MS = 20_000 // active call ends if a side stops polling

type Person = { id: string; username: string; fullName: string | null; avatarUrl: string | null }
interface Call {
  id: string
  conversationId: string
  caller: Person
  callee: Person
  video: boolean
  offer: string
  answer?: string
  status: "ringing" | "active" | "ended"
  createdAt: number
  startedAt?: number
  seen: Record<string, number>
}
const calls = new Map<string, Call>()
const personSelect = { id: true, username: true, fullName: true, avatarUrl: true } as const
const sdpBody = z.object({ sdp: z.string().min(1).max(32_000) })

function fmt(ms: number) {
  const s = Math.round(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`
}

/** Writes a chat message about the call, like Instagram ("Видеозвонок · 1:23" / "Пропущенный звонок"). */
async function finish(call: Call, byUserId?: string) {
  if (call.status === "ended") return
  const wasActive = call.status === "active"
  call.status = "ended"
  setTimeout(() => calls.delete(call.id), 15_000)
  const kind = call.video ? "Видеозвонок" : "Аудиозвонок"
  const content = wasActive && call.startedAt
    ? `📞 ${kind} · ${fmt(Date.now() - call.startedAt)}`
    : byUserId === call.callee.id ? `📞 ${kind} отклонён` : `📞 Пропущенный ${kind.toLowerCase()}`
  try {
    await prisma.$transaction([
      prisma.message.create({ data: { conversationId: call.conversationId, senderId: call.caller.id, content } }),
      prisma.conversation.update({ where: { id: call.conversationId }, data: { updatedAt: new Date() } }),
    ])
  } catch (e) {
    console.error("call message failed", e)
  }
}

function sweep() {
  const now = Date.now()
  for (const call of calls.values()) {
    if (call.status === "ringing" && now - call.createdAt > RING_MS) void finish(call)
    if (call.status === "active" && Object.values(call.seen).some((t) => now - t > IDLE_MS)) void finish(call)
  }
}

function getCall(id: string, userId: string) {
  const call = calls.get(id)
  if (!call || (call.caller.id !== userId && call.callee.id !== userId)) throw new AppError(404, "Call not found")
  return call
}

const busy = (userId: string) =>
  [...calls.values()].some((c) => c.status !== "ended" && (c.caller.id === userId || c.callee.id === userId))

router.use(authMiddleware, (req, res, next) => {
  res.set("Cache-Control", "private, no-store")
  if (req.method !== "GET" && req.get("origin") !== (process.env.CLIENT_URL || "http://localhost:3000")) {
    next(new AppError(403, "Untrusted request origin"))
    return
  }
  sweep()
  next()
})

// Start a call
router.post("/", async (req, res) => {
  const body = z.object({ conversationId: z.string().uuid(), video: z.boolean(), sdp: z.string().min(1).max(32_000) }).safeParse(req.body)
  if (!body.success) throw new AppError(400, "Invalid call request")
  const userId = req.userId!
  const participants = await prisma.conversationParticipant.findMany({
    where: { conversationId: body.data.conversationId },
    select: { user: { select: personSelect } },
  })
  const me = participants.find((p) => p.user.id === userId)?.user
  const other = participants.find((p) => p.user.id !== userId)?.user
  if (!me || !other) throw new AppError(403, "Not a participant")
  if (busy(userId)) throw new AppError(409, "You are already in a call")
  if (busy(other.id)) throw new AppError(409, "Пользователь занят")
  const now = Date.now()
  const call: Call = {
    id: randomUUID(), conversationId: body.data.conversationId, caller: me, callee: other,
    video: body.data.video, offer: body.data.sdp, status: "ringing", createdAt: now, seen: { [me.id]: now },
  }
  calls.set(call.id, call)
  res.status(201).json({ data: { id: call.id } })
})

// Callee polls for an incoming call
router.get("/incoming", (req, res) => {
  const call = [...calls.values()].find((c) => c.status === "ringing" && c.callee.id === req.userId)
  res.json({ data: call ? { id: call.id, conversationId: call.conversationId, caller: call.caller, video: call.video, offer: call.offer } : null })
})

// Both sides poll the call state (also a heartbeat)
router.get("/:id", (req, res) => {
  const call = getCall(req.params.id, req.userId!)
  call.seen[req.userId!] = Date.now()
  res.json({ data: { status: call.status, answer: call.caller.id === req.userId ? call.answer ?? null : null, startedAt: call.startedAt ?? null } })
})

router.post("/:id/answer", (req, res) => {
  const call = getCall(req.params.id, req.userId!)
  if (call.callee.id !== req.userId) throw new AppError(403, "Only the callee can answer")
  if (call.status !== "ringing") throw new AppError(410, "Call has ended")
  const body = sdpBody.safeParse(req.body)
  if (!body.success) throw new AppError(400, "Invalid session description")
  call.answer = body.data.sdp
  call.status = "active"
  call.startedAt = Date.now()
  call.seen[req.userId!] = Date.now()
  res.json({ data: { ok: true } })
})

router.post("/:id/end", async (req, res) => {
  const call = getCall(req.params.id, req.userId!)
  await finish(call, req.userId!)
  res.json({ data: { ok: true } })
})

export default router
