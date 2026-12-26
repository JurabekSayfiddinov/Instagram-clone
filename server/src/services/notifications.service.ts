import { prisma } from "../config/prisma.js"
import { unblockedBy } from "./profile-social.service.js"

const limit = 50
const actor = { id: true, username: true, fullName: true, avatarUrl: true }

export async function getNotifications(userId: string) {
  const otherUser = { id: { not: userId }, ...unblockedBy(userId) }
  const [likes, comments, follows] = await prisma.$transaction([
    prisma.like.findMany({
      where: { post: { userId }, user: otherUser },
      select: { user: { select: actor }, postId: true, createdAt: true },
      orderBy: [{ createdAt: "desc" }, { postId: "desc" }, { userId: "desc" }],
      take: limit,
    }),
    prisma.comment.findMany({
      where: { post: { userId }, user: otherUser },
      select: { id: true, user: { select: actor }, postId: true, createdAt: true },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit,
    }),
    prisma.follow.findMany({
      where: { followingId: userId, follower: otherUser },
      select: { follower: { select: actor }, createdAt: true },
      orderBy: [{ createdAt: "desc" }, { followerId: "desc" }],
      take: limit,
    }),
  ], { isolationLevel: "RepeatableRead" })

  const notifications = [
    ...likes.map(({ user, postId, createdAt }) => ({ id: `like:${postId}:${user.id}`, type: "like", actor: user, postId, createdAt })),
    ...comments.map(({ id, user, postId, createdAt }) => ({ id: `comment:${id}`, type: "comment", actor: user, postId, createdAt })),
    ...follows.map(({ follower, createdAt }) => ({ id: `follow:${follower.id}`, type: "follow", actor: follower, createdAt })),
  ]

  return notifications.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, limit)
}
