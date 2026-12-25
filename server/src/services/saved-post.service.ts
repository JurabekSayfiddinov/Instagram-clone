import { prisma } from "../config/prisma.js"
import { Prisma } from "../generated/prisma/client.js"
import { AppError } from "../utils/app-error.js"
import { unblockedBy } from "./profile-social.service.js"
import { formatPost, getPostSelect, getPost } from "./post.service.js"

export async function listSavedPosts(userId: string, page: number, limit: number) {
  const skip = (page - 1) * limit
  const where = { userId, post: { user: unblockedBy(userId) } }
  const [total, rows] = await prisma.$transaction([
    prisma.savedPost.count({ where }),
    prisma.savedPost.findMany({
      where,
      select: { post: { select: getPostSelect(userId) } },
      orderBy: [{ createdAt: "desc" }, { postId: "desc" }],
      skip,
      take: limit,
    }),
  ], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead })

  return {
    data: rows.map(({ post }) => formatPost(post)),
    pagination: { page, limit, total, hasMore: skip + limit < total },
  }
}

export async function savePost(userId: string, postId: string) {
  await getPost(postId, userId)
  try {
    await prisma.savedPost.createMany({ data: { userId, postId }, skipDuplicates: true })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      throw new AppError(404, "Post not found")
    }
    throw error
  }
}

export async function unsavePost(userId: string, postId: string) {
  await prisma.savedPost.deleteMany({ where: { userId, postId } })
}
