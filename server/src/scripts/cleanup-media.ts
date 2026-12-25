import { prisma } from "../config/prisma.js";
import { removeMedia } from "../services/media.service.js";

const items = await prisma.mediaCleanup.findMany();

for (const item of items) {
  const isRemoved = await removeMedia(item.publicId, item.isVideo);

  if (isRemoved) {
    await prisma.mediaCleanup.delete({ where: { publicId: item.publicId } });
  }
}

const left = await prisma.mediaCleanup.count();
const expired = await prisma.moment.deleteMany({ where: { expiresAt: { lte: new Date() } } });

console.log(`Files left to clean: ${left}`);
console.log(`Expired moments removed: ${expired.count}`);
await prisma.$disconnect();
