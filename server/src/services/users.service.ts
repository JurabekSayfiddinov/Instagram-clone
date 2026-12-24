import { prisma } from "../config/prisma.js"
import { AppError } from "../utils/app-error.js"
import { formatPost, getPostSelect } from "./post.service.js"
import { Prisma } from "../generated/prisma/client.js"

export async function searchUsers(query: string, limit: number) {
  return prisma.user.findMany({
    where: {
      OR: [
        { username: { contains: query, mode: "insensitive" } },
        { fullName: { contains: query, mode: "insensitive" } },
      ],
    },
    select: {
      id: true,
      username: true,
      fullName: true,
      avatarUrl: true,
    },
    take: limit,
    orderBy: { username: "asc" },
  })
}

export async function getUserProfile(username: string, viewerId: string) {
  const user = await prisma.user.findUnique({
    where: { username },
    select: {
      id: true,
      username: true,
      fullName: true,
      bio: true,
      avatarUrl: true,
      followers: { where: { followerId: viewerId }, select: { followerId: true } },
      _count: { select: { posts: true, followers: true, following: true } },
    },
  })

  if (!user) {
    throw new AppError(404, "User not found")
  }

  return {
    id: user.id,
    username: user.username,
    fullName: user.fullName,
    bio: user.bio,
    avatarUrl: user.avatarUrl,
    postsCount: user._count.posts,
    followersCount: user._count.followers,
    followingCount: user._count.following,
    isFollowing: user.followers.length > 0,
  }
}

export async function getProfilePosts(
  username: string,
  viewerId: string,
  page: number,
  limit: number
) {
  const user = await prisma.user.findUnique({
    where: { username },
    select: { id: true, _count: { select: { posts: true } } },
  })

  if (!user) throw new AppError(404, "User not found")

  const total = user._count.posts
  const skip = (page - 1) * limit
  const pagination = { page, limit, total, hasMore: skip + limit < total }

  if (skip >= total) return { data: [], pagination }

  const posts = await prisma.post.findMany({
    where: { userId: user.id },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip,
    take: limit,
    select: getPostSelect(viewerId),
  })

  return { data: posts.map(formatPost), pagination }
}

export async function updateOwnProfile(userId: string, fields: { fullName?: string; bio?: string }) {
  try {
    return await prisma.user.update({
      where: { id: userId },
      data: {
        ...(fields.fullName !== undefined && { fullName: fields.fullName || null }),
        ...(fields.bio !== undefined && { bio: fields.bio || null }),
      },
      select: { id: true, username: true, fullName: true, bio: true, avatarUrl: true },
    })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      throw new AppError(404, "User not found")
    }
    throw error
  }
}

export async function followUser(followerId: string, followingId: string) {
  if (followerId === followingId) {
    throw new AppError(400, "You cannot follow yourself")
  }

  const user = await prisma.user.findUnique({
    where: { id: followingId },
    select: { id: true },
  })

  if (!user) {
    throw new AppError(404, "User not found")
  }

  const result = await prisma.follow.createMany({
    data: [{ followerId, followingId }],
    skipDuplicates: true,
  })

  return result.count === 1
}

export async function unfollowUser(followerId: string, followingId: string) {
  const user = await prisma.user.findUnique({
    where: { id: followingId },
    select: { id: true },
  })

  if (!user) {
    throw new AppError(404, "User not found")
  }

  await prisma.follow.deleteMany({ where: { followerId, followingId } })
}
