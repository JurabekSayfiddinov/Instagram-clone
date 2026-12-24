import { prisma } from "../config/prisma.js";
import type { Prisma } from "../generated/prisma/client.js";
import { AppError } from "../utils/app-error.js";
import { getPost } from "./post.service.js";

const commentSelect = {
  id: true,
  content: true,
  createdAt: true,
  user: {
    select: { id: true, username: true, fullName: true, avatarUrl: true },
  },
} satisfies Prisma.CommentSelect;

type CommentData = Prisma.CommentGetPayload<{ select: typeof commentSelect }>;

const formatComment = (comment: CommentData) => {
  return {
    id: comment.id,
    content: comment.content,
    createdAt: comment.createdAt,
    author: comment.user,
  };
};

export const getComments = async (
  postId: string,
  userId: string,
  page: number,
  limit: number
) => {
  await getPost(postId, userId);

  const comments = await prisma.comment.findMany({
    where: { postId },
    select: commentSelect,
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    skip: (page - 1) * limit,
    take: limit,
  });
  const total = await prisma.comment.count({ where: { postId } });

  return {
    data: comments.map(formatComment),
    pagination: { page, limit, total, hasMore: page * limit < total },
  };
};

export const createComment = async (
  postId: string,
  userId: string,
  content: string
) => {
  await getPost(postId, userId);

  const comment = await prisma.comment.create({
    data: { postId, userId, content },
    select: commentSelect,
  });

  return formatComment(comment);
};

export const deleteComment = async (commentId: string, userId: string) => {
  const comment = await prisma.comment.findUnique({
    where: { id: commentId },
  });

  if (!comment) {
    throw new AppError(404, "Comment not found");
  }

  if (comment.userId !== userId) {
    throw new AppError(403, "You can only delete your own comment");
  }

  await prisma.comment.delete({ where: { id: commentId } });
};