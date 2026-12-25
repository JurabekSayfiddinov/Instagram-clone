import "dotenv/config";
import app from "./app.js";
import { prisma } from "./config/prisma.js";

const PORT = Number(process.env.PORT) || 4000;

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

const cleanExpiredMoments = async () => {
  try {
    await prisma.moment.deleteMany({ where: { expiresAt: { lte: new Date() } } });
  } catch (error) {
    console.error("Failed to clean expired moments", error);
  }
};

setInterval(() => void cleanExpiredMoments(), 60 * 60 * 1_000).unref();
