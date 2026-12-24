import { prisma } from "../config/prisma.js"
import type { Prisma } from "../generated/prisma/client.js"
import { formatPost, getPostSelect } from "./post.service.js"

export async function listFeed(viewerId: string, page: number, limit: number) {
  const where: Prisma.PostWhereInput = {
    OR: [
      { userId: viewerId },
      { user: { followers: { some: { followerId: viewerId } } } },
    ],
  }
  const skip = (page - 1) * limit

  return prisma.$transaction(async (transaction) => {
    const total = await transaction.post.count({ where })
    const pagination = { page, limit, total, hasMore: skip + limit < total }
    if (skip >= total) return { data: [], pagination }

    const posts = await transaction.post.findMany({
      where,
      select: getPostSelect(viewerId),
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip,
      take: limit,
    })

    return { data: posts.map(formatPost), pagination }
  }, { isolationLevel: "RepeatableRead" })
}
