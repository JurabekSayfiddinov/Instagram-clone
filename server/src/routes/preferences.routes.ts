import { Router } from "express"
import { z } from "zod"
import { prisma } from "../config/prisma.js"
import { authMiddleware } from "../middlewares/auth.middleware.js"
import { AppError } from "../utils/app-error.js"

const router = Router()
const selection = { locale: true, theme: true } as const
const preferences = z.object({
  locale: z.enum(["tg", "ru", "en"]),
  theme: z.enum(["dark", "light"]),
})

router.use(authMiddleware, (_req, res, next) => {
  res.set("Cache-Control", "private, no-store")
  next()
})

router.get("/", async (req, res) => {
  const data = await prisma.userPreference.findUnique({ where: { userId: req.userId! }, select: selection })
  res.json({ data: data ?? { locale: "ru", theme: "dark" } })
})

router.put("/", async (req, res) => {
  if (req.get("origin") !== (process.env.CLIENT_URL || "http://localhost:3000")) {
    throw new AppError(403, "Untrusted request origin")
  }
  const result = preferences.safeParse(req.body)
  if (!result.success) throw new AppError(400, "Invalid preferences")
  const userId = req.userId!
  const data = await prisma.userPreference.upsert({
    where: { userId },
    create: { userId, ...result.data },
    update: result.data,
    select: selection,
  })
  res.json({ data })
})

export default router
