import { Router } from "express";
import { prisma } from "../config/prisma.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";

/**
 * GET /users/:username/followers  — who follows this user
 * GET /users/:username/following  — who this user follows
 * Query: page (1..), limit (1..50), q (filter by username / name)
 */
const router = Router();

const userSelect = { id: true, username: true, fullName: true, avatarUrl: true } as const;

for (const kind of ["followers", "following"] as const) {
  router.get(`/:username/${kind}`, authMiddleware, async (req, res, next) => {
    try {
      const viewerId = req.userId!;
      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 30));
      const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 100) : "";

      const profile = await prisma.user.findUnique({ where: { username: String(req.params.username) }, select: { id: true } });
      if (!profile) {
        res.status(404).json({ status: "error", message: "User not found" });
        return;
      }

      // followers: rows where followingId = profile → show follower; following: rows where followerId = profile → show following
      const side = kind === "followers" ? "follower" : "following";
      const match = q ? { [side]: { OR: [{ username: { contains: q, mode: "insensitive" as const } }, { fullName: { contains: q, mode: "insensitive" as const } }] } } : {};
      const where = kind === "followers" ? { followingId: profile.id, ...match } : { followerId: profile.id, ...match };

      const [total, rows] = await prisma.$transaction([
        prisma.follow.count({ where }),
        prisma.follow.findMany({
          where,
          orderBy: { createdAt: "desc" },
          skip: (page - 1) * limit,
          take: limit,
          select: { follower: { select: userSelect }, following: { select: userSelect } },
        }),
      ]);

      const users = rows.map((row) => (kind === "followers" ? row.follower : row.following));
      const iFollow = await prisma.follow.findMany({
        where: { followerId: viewerId, followingId: { in: users.map((u) => u.id) } },
        select: { followingId: true },
      });
      const followed = new Set(iFollow.map((f) => f.followingId));

      res.json({
        data: users.map((u) => ({ ...u, isFollowing: followed.has(u.id), isMe: u.id === viewerId })),
        pagination: { page, limit, total, hasMore: page * limit < total },
      });
    } catch (error) {
      next(error);
    }
  });
}

export default router;
