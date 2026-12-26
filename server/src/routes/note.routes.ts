import { Router } from "express";
import { z } from "zod";
import { prisma } from "../config/prisma.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";

const router = Router();
router.use(authMiddleware);

const NOTE_HOURS = 24;
const authorSelect = { id: true, username: true, fullName: true, avatarUrl: true } as const;
const noteSchema = z.object({ text: z.string().trim().min(1, "Note is required").max(60, "Max 60 characters") });

// Own note + notes of people I follow (not expired)
router.get("/", async (req, res, next) => {
  try {
    const me = req.userId!;
    const following = await prisma.follow.findMany({ where: { followerId: me }, select: { followingId: true } });
    const notes = await prisma.note.findMany({
      where: { userId: { in: [me, ...following.map((f) => f.followingId)] }, expiresAt: { gt: new Date() } },
      select: { id: true, text: true, createdAt: true, user: { select: authorSelect } },
      orderBy: { createdAt: "desc" },
    });
    res.json({ data: notes });
  } catch (error) {
    next(error);
  }
});

// Create or replace my note
router.put("/", async (req, res, next) => {
  try {
    const parsed = noteSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ status: "error", message: parsed.error.issues[0]?.message ?? "Invalid note" });
      return;
    }
    const expiresAt = new Date(Date.now() + NOTE_HOURS * 60 * 60 * 1000);
    const note = await prisma.note.upsert({
      where: { userId: req.userId! },
      create: { userId: req.userId!, text: parsed.data.text, expiresAt },
      update: { text: parsed.data.text, expiresAt, createdAt: new Date() },
      select: { id: true, text: true, createdAt: true, user: { select: authorSelect } },
    });
    res.json({ data: note });
  } catch (error) {
    next(error);
  }
});

router.delete("/", async (req, res, next) => {
  try {
    await prisma.note.deleteMany({ where: { userId: req.userId! } });
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

export default router;
