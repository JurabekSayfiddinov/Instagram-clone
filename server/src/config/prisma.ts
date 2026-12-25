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
  connectionTimeoutMillis: 4000,
  idleTimeoutMillis: 60000,
});

export const prisma = new PrismaClient({
  adapter,
});
