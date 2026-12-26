import { createHmac, randomUUID } from "node:crypto"
import { Router } from "express"
import { z } from "zod"
import { prisma } from "../config/prisma.js"
import { Prisma } from "../generated/prisma/client.js"
import { authMiddleware } from "../middlewares/auth.middleware.js"
import { unblockedBy } from "../services/profile-social.service.js"
import { AppError } from "../utils/app-error.js"

const router = Router()
const lifetime = 45_000
const capacity = 6
const author = { id: true, username: true, fullName: true, avatarUrl: true } as const
const description = z.object({ sdp: z.string().min(1).max(32_000) })
const comment = z.object({ text: z.string().trim().min(1).max(300) })
const active = () => ({ gt: new Date() })
const expiresAt = () => new Date(Date.now() + lifetime)

function getDescription(body: unknown) {
  const result = description.safeParse(body)
  if (!result.success) throw new AppError(400, "Invalid session description")
  return result.data.sdp
}

async function getHostStream(id: string, userId: string) {
  const stream = await prisma.liveBroadcast.findUnique({ where: { id, expiresAt: active() }, select: { hostId: true } })
  if (!stream) throw new AppError(404, "Live has ended")
  if (stream.hostId !== userId) throw new AppError(403, "Only the host can manage this live")
  return stream
}

async function getChatStream(id: string, userId: string) {
  const stream = await prisma.liveBroadcast.findUnique({
    where: {
      id, expiresAt: active(), host: unblockedBy(userId),
      OR: [{ hostId: userId }, { viewers: { some: { userId, expiresAt: active() } } }],
    },
    select: { id: true },
  })
  if (!stream) throw new AppError(404, "Live chat unavailable")
}

function viewerWhere(broadcastId: string, id: string, userId: string) {
  return {
    id, broadcastId, userId, expiresAt: active(),
    broadcast: { expiresAt: active(), host: unblockedBy(userId) },
  }
}

router.use(authMiddleware, (req, res, next) => {
  res.set("Cache-Control", "private, no-store")
  if (req.method !== "GET" && req.get("origin") !== (process.env.CLIENT_URL || "http://localhost:3000")) {
    next(new AppError(403, "Untrusted request origin"))
    return
  }
  next()
})

router.get("/", async (req, res) => {
  const streams = await prisma.liveBroadcast.findMany({
    relationLoadStrategy: "join",
    where: { expiresAt: active(), host: unblockedBy(req.userId!) },
    select: {
      id: true, host: { select: author },
      _count: { select: { viewers: { where: { expiresAt: active(), connected: true, user: unblockedBy(req.userId!) } } } },
    },
    orderBy: { expiresAt: "desc" },
    take: 100,
  })
  res.json({ data: streams.map(({ id, host, _count }) => ({ id, host, viewersCount: _count.viewers })) })
})

router.get("/ice", (req, res) => {
  const { LIVE_STUN_URL, LIVE_TURN_URL, LIVE_TURN_SECRET } = process.env
  const iceServers: { urls: string; username?: string; credential?: string }[] = []
  if (LIVE_STUN_URL) iceServers.push({ urls: LIVE_STUN_URL })
  if (LIVE_TURN_URL && LIVE_TURN_SECRET) {
    const expiresAt = Math.floor(Date.now() / 1_000) + 3_600
    const username = `${expiresAt}:${req.userId}`
    const credential = createHmac("sha1", LIVE_TURN_SECRET).update(username).digest("base64")
    iceServers.push({ urls: LIVE_TURN_URL, username, credential })
  }
  res.json({ data: iceServers })
})

router.post("/", async (req, res) => {
  await prisma.liveBroadcast.deleteMany({ where: { expiresAt: { lte: new Date() } } })
  if (await prisma.liveBroadcast.count() >= 100) throw new AppError(503, "Live is at capacity")
  try {
    const broadcast = await prisma.liveBroadcast.create({ data: { hostId: req.userId!, expiresAt: expiresAt() }, select: { id: true } })
    res.status(201).json({ data: broadcast })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new AppError(409, "You already have an active live")
    }
    throw error
  }
})

router.post("/:id/host", async (req, res) => {
  const { id } = req.params
  const { hostId } = await getHostStream(id, req.userId!)
  const renewed = await prisma.liveBroadcast.updateMany({ where: { id, hostId, expiresAt: active() }, data: { expiresAt: expiresAt() } })
  if (!renewed.count) throw new AppError(404, "Live has ended")
  const viewers = await prisma.liveViewer.findMany({
    where: { broadcastId: id, expiresAt: active(), user: unblockedBy(hostId) },
    select: { id: true, offer: true },
  })
  res.json({ data: viewers })
})

router.delete("/:id", async (req, res) => {
  await getHostStream(req.params.id, req.userId!)
  await prisma.liveBroadcast.deleteMany({ where: { id: req.params.id, hostId: req.userId! } })
  res.sendStatus(204)
})

router.post("/:id/viewers", async (req, res) => {
  const offer = getDescription(req.body)
  const broadcastId = req.params.id
  const userId = req.userId!
  const viewer = await prisma.$transaction(async (db) => {
    await db.$queryRaw`SELECT id FROM "LiveBroadcast" WHERE id = ${broadcastId} FOR UPDATE`
    const stream = await db.liveBroadcast.findUnique({
      where: { id: broadcastId, expiresAt: active(), host: unblockedBy(userId) },
      select: { hostId: true },
    })
    if (!stream) throw new AppError(404, "Live has ended")
    if (stream.hostId === userId) throw new AppError(400, "The host is already in this live")
    const viewers = await db.liveViewer.count({ where: { broadcastId, userId: { not: userId }, expiresAt: active(), user: unblockedBy(stream.hostId) } })
    if (viewers >= capacity) throw new AppError(409, "Live is at capacity")
    return db.liveViewer.upsert({
      where: { broadcastId_userId: { broadcastId, userId } },
      create: { broadcastId, userId, offer, expiresAt: expiresAt() },
      update: { id: randomUUID(), offer, answer: null, connected: false, expiresAt: expiresAt() },
      select: { id: true },
    })
  })
  res.status(201).json({ data: viewer })
})

router.put("/:id/viewers/:viewerId", async (req, res) => {
  const { id, viewerId } = req.params
  const { hostId } = await getHostStream(id, req.userId!)
  const answer = getDescription(req.body)
  const updated = await prisma.liveViewer.updateMany({
    where: { id: viewerId, broadcastId: id, expiresAt: active(), user: unblockedBy(hostId) },
    data: { answer },
  })
  if (!updated.count) throw new AppError(404, "Viewer session has expired")
  res.sendStatus(204)
})

router.post("/:id/viewers/:viewerId", async (req, res) => {
  const { id, viewerId } = req.params
  const [viewer] = await prisma.liveViewer.updateManyAndReturn({
    where: viewerWhere(id, viewerId, req.userId!),
    data: { expiresAt: expiresAt(), connected: req.body?.connected === true },
    select: { answer: true },
  })
  if (!viewer) throw new AppError(404, "Viewer session has expired")
  res.json({ data: viewer })
})

router.delete("/:id/viewers/:viewerId", async (req, res) => {
  const { id, viewerId } = req.params
  const removed = await prisma.liveViewer.deleteMany({ where: { id: viewerId, broadcastId: id, userId: req.userId! } })
  if (!removed.count) throw new AppError(404, "Viewer session has expired")
  res.sendStatus(204)
})

router.get("/:id/comments", async (req, res) => {
  const broadcastId = req.params.id
  const viewerId = req.userId!
  await getChatStream(broadcastId, viewerId)
  const messages = await prisma.liveComment.findMany({
    relationLoadStrategy: "join",
    where: { broadcastId, author: unblockedBy(viewerId) },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 50,
    select: { id: true, text: true, author: { select: author } },
  })
  res.json({ data: messages.reverse() })
})

router.post("/:id/comments", async (req, res) => {
  const broadcastId = req.params.id
  const authorId = req.userId!
  const result = comment.safeParse(req.body)
  if (!result.success) throw new AppError(400, "Invalid live comment")
  await getChatStream(broadcastId, authorId)
  try {
    const message = await prisma.liveComment.create({
      data: { broadcastId, authorId, text: result.data.text },
      select: { id: true, text: true, author: { select: author } },
    })
    res.status(201).json({ data: message })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      throw new AppError(404, "Live has ended")
    }
    throw error
  }
})

export default router
