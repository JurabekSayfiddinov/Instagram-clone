import { prisma } from "../config/prisma.js";
import { requireVisiblePost } from "./post.service.js";

export const likePost = async (postId: string, userId: string) => {
  await requireVisiblePost(postId, userId);

  const created = await prisma.like.createMany({
    data: [{ postId, userId }],
    skipDuplicates: true,
  });
  const likesCount = await prisma.like.count({ where: { postId } });

  return { isNew: created.count === 1, likesCount };
};

export const unlikePost = async (postId: string, userId: string) => {
  await requireVisiblePost(postId, userId);
  await prisma.like.deleteMany({ where: { postId, userId } });
};
