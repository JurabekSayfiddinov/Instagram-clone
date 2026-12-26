import { prisma } from "../config/prisma.js"
import { AppError } from "../utils/app-error.js"
import { formatPost, getPostSelect } from "./post.service.js"
import { Prisma } from "../generated/prisma/client.js"
import { unblockedBy } from "./profile-social.service.js"
import { uploadMedia } from "./media.service.js"

export async function searchUsers(query: string, limit: number, viewerId: string) {
  return prisma.user.findMany({
    where: {
      ...unblockedBy(viewerId),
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

export async function getUserProfile(username: string, viewerId: string, includeMutualFollowers = true) {
  const user = await prisma.user.findUnique({
    relationLoadStrategy: "join",
    where: { username },
    select: {
      id: true,
      username: true,
      fullName: true,
      bio: true,
      avatarUrl: true,
      createdAt: true,
      followers: { where: { followerId: viewerId }, select: { followerId: true } },
      blocks: { where: { blockedId: viewerId }, select: { blockedId: true } },
      blockedBy: { where: { ownerId: viewerId }, select: { ownerId: true } },
      restrictedBy: { where: { ownerId: viewerId }, select: { ownerId: true } },
      _count: { select: { posts: true, followers: true, following: true } },
    },
  })

  if (!user || user.blocks.length) throw new AppError(404, "User not found")
  if (user.blockedBy.length) {
    return { id: user.id, username: user.username, fullName: null, avatarUrl: null, bio: null, postsCount: 0, followersCount: 0, followingCount: 0, isFollowing: false, isBlocked: true }
  }

  const mutualFollowers = includeMutualFollowers && user._count.followers > 0
    ? await listMutualFollowersByProfile(user.id, viewerId, 1, 2)
    : null

  return {
    id: user.id,
    username: user.username,
    fullName: user.fullName,
    bio: user.bio,
    avatarUrl: user.avatarUrl,
    joinedMonth: user.id === viewerId ? null : user.createdAt.toISOString().slice(0, 7),
    postsCount: user._count.posts,
    followersCount: user._count.followers,
    followingCount: user._count.following,
    isFollowing: user.followers.length > 0,
    isRestricted: user.restrictedBy.length > 0,
    mutualFollowersCount: mutualFollowers?.pagination.total ?? 0,
    mutualFollowers: mutualFollowers?.data ?? [],
  }
}

export async function getMutualFollowers(username: string, viewerId: string, page: number, limit: number) {
  const profile = await prisma.user.findUnique({ where: { username, ...unblockedBy(viewerId) }, select: { id: true } })
  if (!profile) throw new AppError(404, "User not found")

  return listMutualFollowersByProfile(profile.id, viewerId, page, limit)
}

export async function listRecommendations(viewerId: string, limit: number) {
  return prisma.user.findMany({
    where: { ...unblockedBy(viewerId), id: { not: viewerId }, followers: { none: { followerId: viewerId } } },
    select: { id: true, username: true, fullName: true, avatarUrl: true },
    orderBy: [{ posts: { _count: "desc" } }, { username: "asc" }],
    take: limit,
  })
}

export async function getConnections(username: string, direction: "followers" | "following", viewerId: string, page: number, limit: number) {
  const owner = await prisma.user.findUnique({ where: { username, ...unblockedBy(viewerId) }, select: { id: true } })
  if (!owner) throw new AppError(404, "User not found")

  const where: Prisma.UserWhereInput = direction === "followers"
    ? { ...unblockedBy(viewerId), following: { some: { followingId: owner.id } } }
    : { ...unblockedBy(viewerId), followers: { some: { followerId: owner.id } } }
  const skip = (page - 1) * limit
  const [total, data] = await prisma.$transaction([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: { username: "asc" },
      skip,
      take: limit,
      select: { id: true, username: true, fullName: true, avatarUrl: true },
    }),
  ], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead })
  return { data, pagination: { page, limit, total, hasMore: skip + limit < total } }
}

async function listMutualFollowersByProfile(profileId: string, viewerId: string, page: number, limit: number) {
  const skip = (page - 1) * limit
  if (profileId === viewerId) {
    return { data: [], pagination: { page, limit, total: 0, hasMore: false } }
  }

  const where = {
    followingId: profileId,
    follower: { ...unblockedBy(viewerId), followers: { some: { followerId: viewerId } } },
  }
  const [total, rows] = await prisma.$transaction([
    prisma.follow.count({ where }),
    prisma.follow.findMany({
      where,
      orderBy: { follower: { username: "asc" } },
      skip,
      take: limit,
      select: {
        follower: { select: { id: true, username: true, fullName: true, avatarUrl: true } },
      },
    }),
  ], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead })

  return {
    data: rows.map(({ follower }) => follower),
    pagination: { page, limit, total, hasMore: skip + limit < total },
  }
}

export async function getProfilePosts(
  username: string,
  viewerId: string,
  page: number,
  limit: number,
  media?: string
) {
  const user = await prisma.user.findUnique({
    where: { username, ...unblockedBy(viewerId) },
    select: { id: true },
  })

  if (!user) throw new AppError(404, "User not found")

  const skip = (page - 1) * limit
  const where: Prisma.PostWhereInput = { user: unblockedBy(viewerId) }
  if (media === "reposts") where.reposts = { some: { userId: user.id } }
  else if (media === "tagged") where.tags = { some: { userId: user.id } }
  else {
    where.userId = user.id
    if (media === "reels") {
      where.isReel = true
      where.videoUrl = { not: null }
    }
  }
  const [total, posts] = await prisma.$transaction([
    prisma.post.count({ where }),
    prisma.post.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip,
    take: limit,
    select: getPostSelect(viewerId),
  }),
  ], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead })

  return { data: posts.map(formatPost), pagination: { page, limit, total, hasMore: skip + limit < total } }
}

const profileEditSelect = { id: true, username: true, fullName: true, bio: true, avatarUrl: true }

export async function updateOwnProfile(userId: string, fields: { username?: string; fullName?: string; bio?: string }, avatar?: Buffer) {
  const data = {
    ...(fields.username !== undefined && { username: fields.username }),
    ...(fields.fullName !== undefined && { fullName: fields.fullName || null }),
    ...(fields.bio !== undefined && { bio: fields.bio || null }),
  }

  if (avatar) return replaceProfileAvatar(userId, data, avatar)

  try {
    return await prisma.user.update({ where: { id: userId }, data, select: profileEditSelect })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new AppError(409, "Username is already taken")
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      throw new AppError(404, "User not found")
    }
    throw error
  }
}

async function replaceProfileAvatar(userId: string, fields: { username?: string; fullName?: string | null; bio?: string | null }, avatar: Buffer) {
  const previous = await prisma.user.findUnique({
    where: { id: userId },
    select: { avatarPublicId: true },
  })
  if (!previous) throw new AppError(404, "User not found")

  const media = await uploadMedia(avatar, "instagram-clone/avatars")
  try {
    return await prisma.$transaction(async (transaction) => {
      const profile = await transaction.user.update({
        where: { id: userId, avatarPublicId: previous.avatarPublicId },
        data: { ...fields, avatarUrl: media.imageUrl, avatarPublicId: media.imagePublicId },
        select: profileEditSelect,
      })
      if (previous.avatarPublicId) {
        await transaction.mediaCleanup.create({ data: { publicId: previous.avatarPublicId } })
      }
      return profile
    })
  } catch (error) {
    await prisma.mediaCleanup.upsert({
      where: { publicId: media.imagePublicId },
      update: {},
      create: { publicId: media.imagePublicId },
    })
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new AppError(409, "Username is already taken")
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      throw new AppError(409, "Avatar changed. Try again")
    }
    throw error
  }
}

export async function followUser(followerId: string, followingId: string) {
  if (followerId === followingId) {
    throw new AppError(400, "You cannot follow yourself")
  }

  const user = await prisma.user.findUnique({
    where: { id: followingId, ...unblockedBy(followerId) },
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

export async function setRestriction(ownerId: string, restrictedId: string, restricted: boolean) {
  if (ownerId === restrictedId) {
    throw new AppError(400, "You cannot restrict yourself")
  }

  const target = await prisma.user.findUnique({ where: { id: restrictedId }, select: { id: true } })
  if (!target) throw new AppError(404, "User not found")

  if (restricted) {
    await prisma.profileRestriction.createMany({ data: [{ ownerId, restrictedId }], skipDuplicates: true })
  } else {
    await prisma.profileRestriction.deleteMany({ where: { ownerId, restrictedId } })
  }

  return { restricted }
}
