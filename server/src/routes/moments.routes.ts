import { Router } from "express"
import { prisma } from "../config/prisma.js"
import { Prisma } from "../generated/prisma/client.js"
import { authMiddleware } from "../middlewares/auth.middleware.js"
import { uploadImage, uploadReel } from "../middlewares/upload.middleware.js"
import { unblockedBy } from "../services/profile-social.service.js"
import { AppError } from "../utils/app-error.js"

const router = Router()
const day = 24 * 60 * 60 * 1_000
const metadata = {
  id: true,
  kind: true,
  mimeType: true,
  createdAt: true,
  expiresAt: true,
  user: { select: { id: true, username: true, fullName: true, avatarUrl: true } },
} satisfies Prisma.MomentSelect

function visibleTo(userId: string): Prisma.MomentWhereInput {
  const following = { followers: { some: { followerId: userId } } }
  return {
    expiresAt: { gt: new Date() },
    user: unblockedBy(userId),
    OR: [
      { userId },
      { kind: "story", user: following },
      { kind: "instant", user: { ...following, following: { some: { followingId: userId } } } },
    ],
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
  const username = typeof req.query.username === "string" ? req.query.username : undefined
  const rows = await prisma.moment.findMany({
    where: username
      ? { AND: [visibleTo(req.userId!), { kind: "story", user: { username } }] }
      : visibleTo(req.userId!),
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: metadata,
    take: 100,
  })
  res.json({ data: rows })
})

router.get("/:id/media", async (req, res) => {
  const row = await prisma.moment.findFirst({
    where: { id: req.params.id, ...visibleTo(req.userId!) },
    select: { mimeType: true, media: true },
  })
  if (!row) throw new AppError(404, "Moment unavailable")
  res.type(row.mimeType).send(Buffer.from(row.media))
})

router.delete("/:id", async (req, res) => {
  const result = await prisma.moment.deleteMany({ where: { id: req.params.id, userId: req.userId! } })
  if (!result.count) throw new AppError(404, "Moment unavailable")
  res.status(204).end()
})

function imageType(buffer: Buffer) {
  if (buffer.toString("hex", 0, 3) === "ffd8ff") return "image/jpeg"
  if (buffer.toString("hex", 0, 8) === "89504e470d0a1a0a") return "image/png"
  return "image/webp"
}

router.post("/:kind/:mediaType", (req, res, next) => {
  const { kind, mediaType } = req.params
  if ((kind !== "story" && kind !== "instant") || (mediaType !== "photo" && (kind !== "story" || mediaType !== "video"))) {
    next(new AppError(400, "Unsupported moment format"))
    return
  }
  if (mediaType === "video") uploadReel(req, res, next)
  else uploadImage(req, res, next)
}, async (req, res) => {
  const userId = req.userId!
  const buffer = req.file!.buffer
  const now = new Date()
  try {
    const row = await prisma.$transaction(async (transaction) => {
      const count = await transaction.moment.count({ where: { userId, expiresAt: { gt: now } } })
      if (count >= 20) throw new AppError(429, "Active moments limit reached")
      return transaction.moment.create({
        data: {
          userId,
          media: new Uint8Array(buffer),
          kind: req.params.kind,
          mimeType: req.params.mediaType === "video" ? req.file!.mimetype : imageType(buffer),
          expiresAt: new Date(now.getTime() + day),
        },
        select: metadata,
      })
    }, { isolationLevel: "Serializable" })
    res.status(201).json({ data: row })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      throw new AppError(409, "Please retry publishing")
    }
    throw error
  }
})

export default router
