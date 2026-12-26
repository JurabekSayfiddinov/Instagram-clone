import { Router } from "express";
import { prisma } from "../config/prisma.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";

/**
 * POST   /posts/:postId/repost  — repost
 * DELETE /posts/:postId/repost  — undo repost
 * Answer: { data: { repostsCount, repostedByMe } }
 */
const router = Router();

async function result(postId: string, userId: string) {
  const [repostsCount, mine] = await Promise.all([
    prisma.repost.count({ where: { postId } }),
    prisma.repost.findUnique({ where: { userId_postId: { userId, postId } }, select: { userId: true } }),
  ]);
  return { repostsCount, repostedByMe: !!mine };
}

router.post("/:postId/repost", authMiddleware, async (req, res, next) => {
  try {
    const postId = String(req.params.postId);
    const post = await prisma.post.findUnique({ where: { id: postId }, select: { userId: true } });
    if (!post) {
      res.status(404).json({ status: "error", message: "Post not found" });
      return;
    }
    if (post.userId === req.userId) {
      res.status(400).json({ status: "error", message: "You cannot repost your own post" });
      return;
    }
    await prisma.repost.upsert({
      where: { userId_postId: { userId: req.userId!, postId } },
      update: {},
      create: { userId: req.userId!, postId },
    });
    res.status(201).json({ data: await result(postId, req.userId!) });
  } catch (error) {
    next(error);
  }
});

router.delete("/:postId/repost", authMiddleware, async (req, res, next) => {
  try {
    const postId = String(req.params.postId);
    await prisma.repost.deleteMany({ where: { userId: req.userId!, postId } });
    res.json({ data: await result(postId, req.userId!) });
  } catch (error) {
    next(error);
  }
});

export default router;
