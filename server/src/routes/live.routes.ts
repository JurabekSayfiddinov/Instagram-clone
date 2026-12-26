import { createHmac, randomUUID } from "node:crypto"
import { Router } from "express"
import { z } from "zod"
import { prisma } from "../config/prisma.js"
import { authMiddleware } from "../middlewares/auth.middleware.js"
import { unblockedBy } from "../services/profile-social.service.js"
import { AppError } from "../utils/app-error.js"

const router = Router()
const lifetime = 45_000
const capacity = 6
const streams = new Map<string, Stream>()

interface Viewer {
  id: string
  userId: string
  offer: string
  answer?: string
  expiresAt: number
}

interface Stream {
  id: string
  host: { id: string; username: string; fullName: string | null; avatarUrl: string | null }
  expiresAt: number
  viewers: Map<string, Viewer>
}

const description = z.object({ sdp: z.string().min(1).max(32_000) })

function getDescription(body: unknown) {
  const result = description.safeParse(body)
  if (!result.success) throw new AppError(400, "Invalid session description")
  return result.data.sdp
}

function getStream(id: string) {
  const stream = streams.get(id)
  if (!stream) throw new AppError(404, "Live has ended")
  return stream
}

function getHostStream(id: string, userId: string) {
  const stream = getStream(id)
  if (stream.host.id !== userId) throw new AppError(403, "Only the host can manage this live")
  return stream
}

function getViewer(stream: Stream, id: string, userId: string) {
  const viewer = stream.viewers.get(id)
  if (!viewer || viewer.userId !== userId) throw new AppError(404, "Viewer session has expired")
  return viewer
}

router.use(authMiddleware, (req, res, next) => {
  res.set("Cache-Control", "private, no-store")
  if (req.method !== "GET" && req.get("origin") !== (process.env.CLIENT_URL || "http://localhost:3000")) {
    next(new AppError(403, "Untrusted request origin"))
    return
  }
  const now = Date.now()
  for (const [id, stream] of streams) {
    if (stream.expiresAt <= now) {
      streams.delete(id)
    } else {
      for (const [viewerId, viewer] of stream.viewers) {
        if (viewer.expiresAt <= now) stream.viewers.delete(viewerId)
      }
    }
  }
  next()
})

router.get("/", async (req, res) => {
  const current = [...streams.values()]
  const hosts = await prisma.user.findMany({
    where: { id: { in: current.map((stream) => stream.host.id) }, ...unblockedBy(req.userId!) },
    select: { id: true },
  })
  const visible = new Set(hosts.map(({ id }) => id))
  res.json({ data: current.filter(({ host }) => visible.has(host.id)).map(({ id, host, viewers }) => ({ id, host, viewersCount: viewers.size })) })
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
  const host = await prisma.user.findUnique({
    where: { id: req.userId! },
    select: { id: true, username: true, fullName: true, avatarUrl: true },
  })
  if (!host) throw new AppError(401, "Account unavailable")
  if ([...streams.values()].some((stream) => stream.host.id === host.id)) throw new AppError(409, "You already have an active live")
  if (streams.size >= 100) throw new AppError(503, "Live is at capacity")
  const id = randomUUID()
  streams.set(id, { id, host, expiresAt: Date.now() + lifetime, viewers: new Map() })
  res.status(201).json({ data: { id } })
})

router.post("/:id/host", (req, res) => {
  const stream = getHostStream(req.params.id, req.userId!)
  stream.expiresAt = Date.now() + lifetime
  const viewers = [...stream.viewers.values()].map(({ id, offer }) => ({ id, offer }))
  res.json({ data: viewers })
})

router.delete("/:id", (req, res) => {
  getHostStream(req.params.id, req.userId!)
  streams.delete(req.params.id)
  res.sendStatus(204)
})

router.post("/:id/viewers", async (req, res) => {
  const offer = getDescription(req.body)
  const stream = getStream(req.params.id)
  const viewerId = req.userId!
  if (stream.host.id === viewerId) throw new AppError(400, "The host is already in this live")
  const host = await prisma.user.findUnique({
    where: { id: stream.host.id, ...unblockedBy(viewerId) },
    select: { id: true },
  })
  if (!host || streams.get(stream.id) !== stream || stream.expiresAt <= Date.now()) throw new AppError(404, "Live has ended")
  const previous = [...stream.viewers.values()].find((viewer) => viewer.userId === viewerId)
  if (previous) stream.viewers.delete(previous.id)
  if (stream.viewers.size >= capacity) throw new AppError(409, "Live is at capacity")
  const id = randomUUID()
  stream.viewers.set(id, { id, userId: viewerId, offer, expiresAt: Date.now() + lifetime })
  res.status(201).json({ data: { id } })
})

router.put("/:id/viewers/:viewerId", (req, res) => {
  const stream = getHostStream(req.params.id, req.userId!)
  const viewer = stream.viewers.get(req.params.viewerId)
  if (!viewer) throw new AppError(404, "Viewer session has expired")
  viewer.answer = getDescription(req.body)
  res.sendStatus(204)
})

router.post("/:id/viewers/:viewerId", (req, res) => {
  const viewer = getViewer(getStream(req.params.id), req.params.viewerId, req.userId!)
  viewer.expiresAt = Date.now() + lifetime
  res.json({ data: { answer: viewer.answer ?? null } })
})

router.delete("/:id/viewers/:viewerId", (req, res) => {
  const stream = getStream(req.params.id)
  getViewer(stream, req.params.viewerId, req.userId!)
  stream.viewers.delete(req.params.viewerId)
  res.sendStatus(204)
})

export default router
