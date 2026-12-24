import { prisma } from "../config/prisma.js"
import { AppError } from "../utils/app-error.js"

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
