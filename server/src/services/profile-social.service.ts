import { prisma } from "../config/prisma.js"
import type { Prisma } from "../generated/prisma/client.js"
import { AppError } from "../utils/app-error.js"

export function unblockedBy(viewerId: string) {
  return {
    blocks: { none: { blockedId: viewerId } },
    blockedBy: { none: { ownerId: viewerId } },
  } satisfies Prisma.UserWhereInput
}

async function requireOtherAccount(viewerId: string, userId: string) {
  if (viewerId === userId) throw new AppError(400, "Choose another account")
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } })
  if (!user) throw new AppError(404, "User not found")
}

export async function setBlocked(ownerId: string, blockedId: string, blocked: boolean) {
  await requireOtherAccount(ownerId, blockedId)
  if (!blocked) {
    await prisma.profileBlock.deleteMany({ where: { ownerId, blockedId } })
    return
  }
  await prisma.$transaction([
    prisma.profileBlock.createMany({ data: [{ ownerId, blockedId }], skipDuplicates: true }),
    prisma.follow.deleteMany({
      where: { OR: [{ followerId: ownerId, followingId: blockedId }, { followerId: blockedId, followingId: ownerId }] },
    }),
  ])
}

export async function reportProfile(reporterId: string, reportedId: string, reason: string) {
  await requireOtherAccount(reporterId, reportedId)
  await prisma.profileReport.createMany({ data: [{ reporterId, reportedId, reason }], skipDuplicates: true })
}
