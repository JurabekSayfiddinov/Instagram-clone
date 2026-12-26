import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is missing");
}

const database = new URL(connectionString);
const renderExternal = /[.-]postgres\.render\.com$/.test(database.hostname);
if (renderExternal && !database.searchParams.has("sslmode")) {
  database.searchParams.set("sslmode", "verify-full");
}

const localRender = renderExternal && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/?$/.test(process.env.CLIENT_URL ?? "http://localhost:3000");
const adapter = new PrismaPg({
  connectionString: database.href,
  connectionTimeoutMillis: localRender ? 12000 : 8000,
  ...(localRender ? { max: 2, min: 1 } : {}),
  idleTimeoutMillis: 60000,
  keepAlive: true,
});

export const prisma = new PrismaClient({
  adapter,
  transactionOptions: { maxWait: localRender ? 13000 : 9000, timeout: 12000 },
});
