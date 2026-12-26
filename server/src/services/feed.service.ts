import { prisma } from "../config/prisma.js"
import type { Prisma } from "../generated/prisma/client.js"
import { formatPost, getPostSelect } from "./post.service.js"

export async function listFeed(viewerId: string, page: number, limit: number) {
  const where: Prisma.PostWhereInput = {
    OR: [
      { userId: viewerId },
      { user: { followers: { some: { followerId: viewerId } } } },
      // posts reposted by people I follow
      { reposts: { some: { user: { followers: { some: { followerId: viewerId } } } } } },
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

    // "username сделал(-а) репост" label for posts that came from a repost
    const reposts = await transaction.repost.findMany({
      where: {
        postId: { in: posts.map((post) => post.id) },
        user: { followers: { some: { followerId: viewerId } } },
      },
      orderBy: { createdAt: "desc" },
      select: { postId: true, user: { select: { username: true } } },
    })
    const repostedBy = new Map<string, string>()
    for (const repost of reposts) if (!repostedBy.has(repost.postId)) repostedBy.set(repost.postId, repost.user.username)

    return {
      data: posts.map((post) => {
        const formatted = formatPost(post)
        const fromFollowed = post.user.id === viewerId ? undefined : repostedBy.get(post.id)
        return fromFollowed ? { ...formatted, repostedBy: fromFollowed } : formatted
      }),
      pagination,
    }
  }, { isolationLevel: "RepeatableRead" })
}
