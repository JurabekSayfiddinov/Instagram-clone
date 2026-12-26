import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is missing");
}

const database = new URL(connectionString);
if (/[.-]postgres\.render\.com$/.test(database.hostname) && !database.searchParams.has("sslmode")) {
  database.searchParams.set("sslmode", "verify-full");
}

const adapter = new PrismaPg({
  connectionString: database.href,
  connectionTimeoutMillis: 20000,
  // Keep connections open: each new SSL connection to Render (USA) costs ~1 s
  idleTimeoutMillis: 0,
  keepAlive: true,
  max: 10,
});

// Open a connection at startup so the first request doesn't wait
void prisma_warmup();
async function prisma_warmup() {
  try { await prisma.$queryRawUnsafe("SELECT 1"); } catch { /* ignore */ }
}

export const prisma = new PrismaClient({
  adapter,
});
