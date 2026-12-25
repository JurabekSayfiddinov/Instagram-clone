import { prisma } from "../config/prisma.js";
import type { Prisma } from "../generated/prisma/client.js";
import { AppError } from "../utils/app-error.js";
import { removeMedia, uploadMedia } from "./media.service.js";

export const visibleCommentWhere = (viewerId: string): Prisma.CommentWhereInput => ({
  OR: [
    { pendingApproval: false },
    { userId: viewerId },
    { post: { userId: viewerId } },
  ],
});

export const getPostSelect = (userId: string) => {
  return {
    id: true,
    imageUrl: true,
    videoUrl: true,
    caption: true,
    createdAt: true,
    updatedAt: true,
    user: {
      select: { id: true, username: true, fullName: true, avatarUrl: true, followers: { where: { followerId: userId }, select: { followerId: true } } },
    },
    likes: { where: { userId }, select: { userId: true } },
    savedBy: { where: { userId }, select: { userId: true } },
    _count: {
      select: { likes: true, comments: { where: visibleCommentWhere(userId) } },
    },
  } satisfies Prisma.PostSelect;
};

type PostData = Prisma.PostGetPayload<{
  select: ReturnType<typeof getPostSelect>;
}>;

export const formatPost = (post: PostData) => {
  const { followers, ...author } = post.user;
  return {
    id: post.id,
    imageUrl: post.imageUrl,
    videoUrl: post.videoUrl,
    caption: post.caption,
    createdAt: post.createdAt,
    updatedAt: post.updatedAt,
    author,
    followingAuthor: followers.length > 0,
    likesCount: post._count.likes,
    commentsCount: post._count.comments,
    likedByMe: post.likes.length > 0,
    savedByMe: post.savedBy.length > 0,
  };
};

const getOwnPost = async (postId: string, userId: string) => {
  const post = await prisma.post.findUnique({ where: { id: postId } });

  if (!post) {
    throw new AppError(404, "Post not found");
  }

  if (post.userId !== userId) {
    throw new AppError(403, "You can only change your own post");
  }

  return post;
};

export const createPost = async (
  userId: string,
  image: Buffer,
  caption?: string,
  isVideo = false
) => {
  const media = await uploadMedia(image, isVideo ? "instagram-clone/reels" : undefined, isVideo);

  try {
    const post = await prisma.post.create({
      data: { ...media, caption: caption || null, userId },
      select: getPostSelect(userId),
    });

    return formatPost(post);
  } catch (error) {
    const isRemoved = await removeMedia(media.imagePublicId, isVideo);

    if (!isRemoved) {
      await prisma.mediaCleanup.create({
        data: { publicId: media.imagePublicId, isVideo },
      });
    }

    throw error;
  }
};

export const getPost = async (postId: string, userId: string) => {
  const post = await prisma.post.findUnique({
    where: { id: postId },
    select: getPostSelect(userId),
  });

  if (!post) {
    throw new AppError(404, "Post not found");
  }

  return formatPost(post);
};

export const updatePost = async (
  postId: string,
  userId: string,
  caption: string
) => {
  await getOwnPost(postId, userId);

  const post = await prisma.post.update({
    where: { id: postId },
    data: { caption: caption || null },
    select: getPostSelect(userId),
  });

  return formatPost(post);
};

export const deletePost = async (postId: string, userId: string) => {
  const post = await getOwnPost(postId, userId);
  const publicId = post.imagePublicId;
  const isVideo = Boolean(post.videoUrl);

  await prisma.$transaction([
    prisma.mediaCleanup.create({ data: { publicId, isVideo } }),
    prisma.post.delete({ where: { id: postId } }),
  ]);

  const isRemoved = await removeMedia(publicId, isVideo);

  if (isRemoved) {
    await prisma.mediaCleanup.delete({ where: { publicId } });
  }
};
