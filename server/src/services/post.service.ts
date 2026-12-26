import { prisma } from "../config/prisma.js";
import type { Prisma } from "../generated/prisma/client.js";
import { AppError } from "../utils/app-error.js";
import { unblockedBy } from "./profile-social.service.js";
import { removeMedia, uploadMedia } from "./media.service.js";

export const visibleCommentWhere = (viewerId: string): Prisma.CommentWhereInput => ({
  user: unblockedBy(viewerId),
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
    isReel: true,
    caption: true,
    createdAt: true,
    updatedAt: true,
    user: {
      select: { id: true, username: true, fullName: true, avatarUrl: true, followers: { where: { followerId: userId }, select: { followerId: true } } },
    },
    likes: { where: { userId }, select: { userId: true } },
    reposts: { where: { userId }, select: { userId: true } },
    tags: { where: { user: unblockedBy(userId) }, select: { user: { select: { username: true } } }, orderBy: { user: { username: "asc" } } },
    savedBy: { where: { userId }, select: { userId: true } },
    _count: {
      select: { likes: true, reposts: { where: { user: unblockedBy(userId) } }, comments: { where: visibleCommentWhere(userId) } },
    },
  } satisfies Prisma.PostSelect;
};

type PostData = Prisma.PostGetPayload<{
  select: ReturnType<typeof getPostSelect>;
}>;

function legacyVideoUrl(imageUrl: string) {
  if (!/^https:\/\/res\.cloudinary\.com\/[^/]+\/video\/upload\/v\d+\/.+\.jpg(?:\?[^#]*)?$/i.test(imageUrl)) return null;
  return imageUrl.replace(/\.jpg(?=\?|$)/i, ".mp4");
}

export const formatPost = (post: PostData) => {
  const { followers, ...author } = post.user;
  const legacyVideo = post.videoUrl ? null : legacyVideoUrl(post.imageUrl);
  return {
    id: post.id,
    imageUrl: legacyVideo ? post.imageUrl.replace("/video/upload/", "/video/upload/so_0/") : post.imageUrl,
    videoUrl: post.videoUrl ?? legacyVideo,
    isReel: post.isReel,
    caption: post.caption,
    createdAt: post.createdAt,
    updatedAt: post.updatedAt,
    author,
    followingAuthor: followers.length > 0,
    likesCount: post._count.likes,
    commentsCount: post._count.comments,
    likedByMe: post.likes.length > 0,
    repostedByMe: post.reposts.length > 0,
    repostsCount: post._count.reposts,
    taggedUsernames: post.tags.map(({ user }) => user.username),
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
  isVideo = false,
  isReel = isVideo,
) => {
  const media = await uploadMedia(image, isReel ? "instagram-clone/reels" : undefined, isVideo);

  try {
    const post = await prisma.post.create({
      data: { ...media, isReel, caption: caption || null, userId },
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
    where: { id: postId, user: unblockedBy(userId) },
    select: getPostSelect(userId),
  });

  if (!post) {
    throw new AppError(404, "Post not found");
  }

  return formatPost(post);
};

export async function requireVisiblePost(postId: string, userId: string) {
  const post = await prisma.post.findUnique({
    where: { id: postId, user: unblockedBy(userId) },
    select: { id: true },
  });
  if (!post) throw new AppError(404, "Post not found");
}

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
  const isVideo = Boolean(post.videoUrl || legacyVideoUrl(post.imageUrl));

  await prisma.$transaction([
    prisma.mediaCleanup.create({ data: { publicId, isVideo } }),
    prisma.post.delete({ where: { id: postId } }),
  ]);

  const isRemoved = await removeMedia(publicId, isVideo);

  if (isRemoved) {
    await prisma.mediaCleanup.delete({ where: { publicId } });
  }
};

export async function setRepost(postId: string, userId: string, reposted: boolean) {
  await requireVisiblePost(postId, userId);
  if (reposted) {
    await prisma.repost.createMany({ data: [{ userId, postId }], skipDuplicates: true });
  } else {
    await prisma.repost.deleteMany({ where: { userId, postId } });
  }
  return getPost(postId, userId);
}

export async function replaceTags(postId: string, userId: string, usernames: string[]) {
  await getOwnPost(postId, userId);
  const users = await prisma.user.findMany({
    where: { username: { in: usernames }, ...unblockedBy(userId) },
    select: { id: true },
  });
  if (users.length !== usernames.length) throw new AppError(400, "One or more accounts are unavailable");

  return prisma.$transaction(async (transaction) => {
    const where = { id: postId, userId };
    await transaction.post.update({ where, data: { updatedAt: new Date() }, select: { id: true } });
    await transaction.postTag.deleteMany({ where: { postId } });
    await transaction.postTag.createMany({ data: users.map((user) => ({ postId, userId: user.id })) });
    const post = await transaction.post.findUniqueOrThrow({ where, select: getPostSelect(userId) });
    return formatPost(post);
  });
}
