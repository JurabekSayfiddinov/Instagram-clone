import { prisma } from "../config/prisma.js";
import type { Prisma } from "../generated/prisma/client.js";
import { AppError } from "../utils/app-error.js";
import { getPost, visibleCommentWhere } from "./post.service.js";

const commentSelect = {
  id: true,
  content: true,
  createdAt: true,
  pendingApproval: true,
  user: {
    select: { id: true, username: true, fullName: true, avatarUrl: true },
  },
} satisfies Prisma.CommentSelect;

type CommentData = Prisma.CommentGetPayload<{ select: typeof commentSelect }>;

const formatComment = (comment: CommentData, isPostOwner: boolean) => {
  return {
    id: comment.id,
    content: comment.content,
    createdAt: comment.createdAt,
    author: comment.user,
    ...(isPostOwner && comment.pendingApproval ? { pendingApproval: true } : {}),
  };
};

export const getComments = async (
  postId: string,
  userId: string,
  page: number,
  limit: number
) => {
  const post = await getPost(postId, userId);
  const where = { postId, ...visibleCommentWhere(userId) };

  const [comments, total] = await prisma.$transaction([
    prisma.comment.findMany({
      where,
      select: commentSelect,
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.comment.count({ where }),
  ], { isolationLevel: "RepeatableRead" });

  return {
    data: comments.map((comment) => formatComment(comment, post.author.id === userId)),
    pagination: { page, limit, total, hasMore: page * limit < total },
  };
};

export const createComment = async (
  postId: string,
  userId: string,
  content: string
) => {
  const post = await getPost(postId, userId);
  const comment = await prisma.$transaction(async (transaction) => {
    const restriction = await transaction.profileRestriction.findUnique({
      where: { ownerId_restrictedId: { ownerId: post.author.id, restrictedId: userId } },
      select: { ownerId: true },
    });
    return transaction.comment.create({
      data: { postId, userId, content, pendingApproval: restriction !== null },
      select: commentSelect,
    });
  });

  return formatComment(comment, post.author.id === userId);
};

export const approveComment = async (commentId: string, userId: string) => {
  const comment = await prisma.comment.findUnique({
    where: { id: commentId },
    select: { post: { select: { userId: true } } },
  });
  if (!comment) throw new AppError(404, "Comment not found");
  if (comment.post.userId !== userId) {
    throw new AppError(403, "Only the post owner can approve comments");
  }
  await prisma.comment.updateMany({
    where: { id: commentId, pendingApproval: true, post: { userId } },
    data: { pendingApproval: false },
  });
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
