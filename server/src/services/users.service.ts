import { prisma } from "../config/prisma.js"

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
