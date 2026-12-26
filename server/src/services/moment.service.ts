import { prisma } from "../config/prisma.js"
import { Prisma } from "../generated/prisma/client.js"

export async function cleanExpiredMoments() {
  const expiresAt = { lte: new Date() }
  try {
    return await prisma.moment.deleteMany({ where: { expiresAt, highlights: { none: {} } } })
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2021") throw error
    return prisma.moment.deleteMany({ where: { expiresAt } })
  }
}
