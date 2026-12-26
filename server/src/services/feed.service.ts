import { prisma } from "../config/prisma.js"
import type { Prisma } from "../generated/prisma/client.js"
import { unblockedBy } from "./profile-social.service.js"
import { formatPost, getPostSelect } from "./post.service.js"

export async function listFeed(viewerId: string, page: number, limit: number, scope = "following") {
  const following: Prisma.PostWhereInput = {
    OR: [
      { userId: viewerId },
      { user: { followers: { some: { followerId: viewerId } } } },
    ],
  }
  let where = following
  if (scope === "discover") where = { NOT: following }
  if (scope === "reels") where = { isReel: true, videoUrl: { not: null } }
  if (scope === "popular-videos") where = { videoUrl: { not: null } }
  if (scope === "friends-reels") where = { ...following, isReel: true, videoUrl: { not: null } }
  where.user = unblockedBy(viewerId)
  const skip = (page - 1) * limit

  // Parallel queries instead of a RepeatableRead transaction: saves several round trips to the remote DB
  const [total, posts] = await Promise.all([
    prisma.post.count({ where }),
    prisma.post.findMany({
      where,
      select: getPostSelect(viewerId),
      orderBy: [
        ...(scope === "popular-videos" ? [{ likes: { _count: "desc" as const } }] : []),
        { createdAt: "desc" },
        { id: "desc" },
      ],
      skip,
      take: limit,
    }),
  ])
  return { data: posts.map(formatPost), pagination: { page, limit, total, hasMore: skip + limit < total } }
}
