import { Router } from "express"
import { z } from "zod"
import { prisma } from "../config/prisma.js"
import { authMiddleware } from "../middlewares/auth.middleware.js"
import { unblockedBy } from "../services/profile-social.service.js"
import { AppError } from "../utils/app-error.js"

const router = Router()
const author = { id: true, username: true, fullName: true, avatarUrl: true }
const input = z.object({ postId: z.uuid(), recipientIds: z.array(z.uuid()).min(1).max(20) })

function connectedUsers(userId: string) {
  return {
    ...unblockedBy(userId),
    id: { not: userId },
    OR: [
      { followers: { some: { followerId: userId } } },
      { following: { some: { followingId: userId } } },
    ],
  }
}

router.use(authMiddleware)

router.get("/recipients", async (req, res) => {
  const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 100) : ""
  const data = await prisma.user.findMany({
    where: { ...connectedUsers(req.userId!), ...(q && { AND: [{ OR: [
      { username: { contains: q, mode: "insensitive" } },
      { fullName: { contains: q, mode: "insensitive" } },
    ] }] }) },
    orderBy: { username: "asc" },
    take: 50,
    select: author,
  })
  res.set("Cache-Control", "private, no-store").json({ data })
})

router.get("/inbox", async (req, res) => {
  const viewerId = req.userId!
  const data = await prisma.postShare.findMany({
    where: { recipientId: viewerId, sender: unblockedBy(viewerId), post: { user: unblockedBy(viewerId) } },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      createdAt: true,
      sender: { select: author },
      post: { select: { id: true, caption: true, imageUrl: true, videoUrl: true, isReel: true } },
    },
  })
  res.set("Cache-Control", "private, no-store").json({ data })
})

router.post("/", async (req, res) => {
  if (req.get("origin") !== (process.env.CLIENT_URL || "http://localhost:3000")) throw new AppError(403, "Untrusted request origin")
  const parsed = input.safeParse(req.body)
  if (!parsed.success) throw new AppError(400, "Choose at least one recipient")
  const { postId } = parsed.data
  const ids = [...new Set(parsed.data.recipientIds)]
  const senderId = req.userId!
  await prisma.$transaction(async (transaction) => {
    const post = await transaction.post.findUnique({
      where: { id: postId, user: unblockedBy(senderId) },
      select: { userId: true },
    })
    if (!post) throw new AppError(404, "Post not found")
    const recipients = await transaction.user.findMany({
      where: { AND: [connectedUsers(senderId), unblockedBy(post.userId), { id: { in: ids } }] },
      select: { id: true },
    })
    if (recipients.length !== ids.length) throw new AppError(400, "One or more recipients are unavailable")
    await transaction.postShare.createMany({
      data: recipients.map(({ id }) => ({ senderId, recipientId: id, postId })),
      skipDuplicates: true,
    })
  })
  res.status(204).end()
})

export default router
