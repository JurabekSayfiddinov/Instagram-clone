import { Router } from "express"
import { z } from "zod"
import { prisma } from "../config/prisma.js"
import { authMiddleware } from "../middlewares/auth.middleware.js"
import { unblockedBy } from "../services/profile-social.service.js"
import { AppError } from "../utils/app-error.js"

const router = Router()
const storySelect = { id: true, mimeType: true, createdAt: true }
const highlightSelect = {
  id: true,
  title: true,
  stories: { orderBy: { moment: { createdAt: "asc" as const } }, select: { moment: { select: storySelect } } },
}
const input = z.object({
  title: z.string().trim().min(1).max(40),
  storyIds: z.array(z.uuid()).min(1).max(20),
})

router.use(authMiddleware)

router.get("/mine/stories", async (req, res) => {
  const data = await prisma.moment.findMany({
    where: { userId: req.userId!, kind: "story", OR: [{ expiresAt: { gt: new Date() } }, { highlights: { some: {} } }] },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: storySelect,
  })
  res.set("Cache-Control", "private, no-store").json({ data })
})

router.get("/mine/stories/:storyId", async (req, res) => {
  const story = await prisma.moment.findFirst({
    where: { id: req.params.storyId, userId: req.userId!, kind: "story", OR: [{ expiresAt: { gt: new Date() } }, { highlights: { some: {} } }] },
    select: { media: true, mimeType: true },
  })
  if (!story) throw new AppError(404, "Story unavailable")
  res.set("Cache-Control", "private, no-store").type(story.mimeType).send(Buffer.from(story.media))
})

router.get("/:highlightId/stories/:storyId", async (req, res) => {
  const row = await prisma.highlightStory.findFirst({
    where: {
      highlightId: req.params.highlightId,
      momentId: req.params.storyId,
      highlight: { user: unblockedBy(req.userId!) },
    },
    select: { moment: { select: { media: true, mimeType: true } } },
  })
  if (!row) throw new AppError(404, "Story unavailable")
  res.set("Cache-Control", "private, no-store").type(row.moment.mimeType).send(Buffer.from(row.moment.media))
})

router.get("/:username", async (req, res) => {
  const data = await prisma.highlight.findMany({
    where: { user: { username: req.params.username, ...unblockedBy(req.userId!) }, stories: { some: {} } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 30,
    select: highlightSelect,
  })
  res.set("Cache-Control", "private, no-store").json({ data })
})

router.post("/", async (req, res) => {
  if (req.get("origin") !== (process.env.CLIENT_URL || "http://localhost:3000")) throw new AppError(403, "Untrusted request origin")
  const parsed = input.safeParse(req.body)
  if (!parsed.success) throw new AppError(400, "Choose a title and at least one story")
  const storyIds = [...new Set(parsed.data.storyIds)]
  const userId = req.userId!
  const data = await prisma.$transaction(async (transaction) => {
    const available = await transaction.moment.findMany({
      where: { id: { in: storyIds }, userId, kind: "story", OR: [{ expiresAt: { gt: new Date() } }, { highlights: { some: {} } }] },
      select: { id: true },
    })
    if (available.length !== storyIds.length) throw new AppError(400, "One or more stories are unavailable")
    return transaction.highlight.create({
      data: { userId, title: parsed.data.title, stories: { create: available.map((story) => ({ momentId: story.id })) } },
      select: highlightSelect,
    })
  })
  res.status(201).json({ data })
})

export default router
