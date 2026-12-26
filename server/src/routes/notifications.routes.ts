import { Router } from "express";
import { prisma } from "../config/prisma.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";

/**
 * Activity built from existing data — no extra table:
 *   like     — someone liked my post
 *   comment  — someone commented on my post (approved comments only)
 *   follow   — someone followed me
 *
 * GET /notifications                 → latest 60 items, newest first
 * GET /notifications/count?since=ISO → how many items are newer than `since`
 */
const router = Router();
router.use(authMiddleware);

const actorSelect = { id: true, username: true, fullName: true, avatarUrl: true } as const;
const LIMIT = 60;

function parseSince(value: unknown) {
  const date = typeof value === "string" ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date : new Date(0);
}

router.get("/count", async (req, res, next) => {
  try {
    const me = req.userId!;
    const since = parseSince(req.query.since);
    const [likes, comments, follows] = await prisma.$transaction([
      prisma.like.count({ where: { post: { userId: me }, userId: { not: me }, createdAt: { gt: since } } }),
      prisma.comment.count({ where: { post: { userId: me }, userId: { not: me }, pendingApproval: false, createdAt: { gt: since } } }),
      prisma.follow.count({ where: { followingId: me, createdAt: { gt: since } } }),
    ]);
    res.json({ data: { count: likes + comments + follows } });
  } catch (error) {
    next(error);
  }
});

router.get("/", async (req, res, next) => {
  try {
    const me = req.userId!;
    const [likes, comments, follows] = await Promise.all([
      prisma.like.findMany({
        where: { post: { userId: me }, userId: { not: me } },
        orderBy: { createdAt: "desc" },
        take: LIMIT,
        select: { createdAt: true, user: { select: actorSelect }, post: { select: { id: true, imageUrl: true } } },
      }),
      prisma.comment.findMany({
        where: { post: { userId: me }, userId: { not: me }, pendingApproval: false },
        orderBy: { createdAt: "desc" },
        take: LIMIT,
        select: { id: true, content: true, createdAt: true, user: { select: actorSelect }, post: { select: { id: true, imageUrl: true } } },
      }),
      prisma.follow.findMany({
        where: { followingId: me },
        orderBy: { createdAt: "desc" },
        take: LIMIT,
        select: { createdAt: true, follower: { select: actorSelect } },
      }),
    ]);

    // Do I already follow the people who followed me? (for "Подписаться в ответ")
    const followerIds = follows.map((f) => f.follower.id);
    const back = await prisma.follow.findMany({
      where: { followerId: me, followingId: { in: followerIds } },
      select: { followingId: true },
    });
    const followingBack = new Set(back.map((b) => b.followingId));

    const items = [
      ...likes.map((l) => ({ id: `like:${l.user.id}:${l.post.id}`, type: "like" as const, createdAt: l.createdAt, actor: l.user, post: l.post })),
      ...comments.map((c) => ({ id: `comment:${c.id}`, type: "comment" as const, createdAt: c.createdAt, actor: c.user, post: c.post, text: c.content })),
      ...follows.map((f) => ({ id: `follow:${f.follower.id}`, type: "follow" as const, createdAt: f.createdAt, actor: f.follower, isFollowing: followingBack.has(f.follower.id) })),
    ]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, LIMIT);

    res.json({ data: items });
  } catch (error) {
    next(error);
  }
});

export default router;
