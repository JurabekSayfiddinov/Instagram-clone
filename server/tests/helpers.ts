import type { AddressInfo } from "node:net";
import jwt from "jsonwebtoken";
import app from "../src/app.js";
import { cloudinary } from "../src/config/cloudinary.js";
import { prisma } from "../src/config/prisma.js";

if (!process.env.DATABASE_URL?.endsWith("_test")) {
  throw new Error("Tests must use a database that ends with _test");
}

export const unknownId = "22222222-2222-4222-8222-222222222222";
export const media = { failUpload: false, failRemove: false };

const uploadStream = (
  _options: unknown,
  callback: (error?: Error, result?: object) => void
) => {
  return {
    end: () => {
      if (media.failUpload) {
        callback(new Error("Upload failed"));
        return;
      }

      const id = crypto.randomUUID();
      callback(undefined, { secure_url: `https://test/${id}`, public_id: id });
    },
  };
};

const destroy = async () => {
  if (media.failRemove) {
    throw new Error("Remove failed");
  }

  return { result: "ok" };
};

Object.assign(cloudinary.uploader, { upload_stream: uploadStream, destroy });

const server = app.listen(0);
const { port } = server.address() as AddressInfo;

export const send = async (
  method: string,
  path: string,
  userId?: string,
  body?: object
) => {
  const headers: Record<string, string> = {};
  headers.origin = process.env.CLIENT_URL || "http://localhost:3000";
  const isForm = body instanceof FormData;

  if (userId) {
    const token = jwt.sign({ userId }, process.env.JWT_SECRET!);
    headers.cookie = `instagram_token=${token}`;
  }

  if (body && !isForm) {
    headers["content-type"] = "application/json";
  }

  const response = await fetch(`http://localhost:${port}/api${path}`, {
    method,
    headers,
    body: isForm ? body : JSON.stringify(body),
  });
  const text = await response.text();

  return { status: response.status, body: text ? JSON.parse(text) : null };
};

export const createUser = (username: string) => {
  return prisma.user.create({
    data: { username, email: `${username}@test.com`, passwordHash: "test" },
  });
};

export const createPost = (userId: string) => {
  return prisma.post.create({
    data: {
      userId,
      imageUrl: "https://test/image",
      imagePublicId: crypto.randomUUID(),
    },
  });
};

export const cleanDatabase = async () => {
  media.failUpload = false;
  media.failRemove = false;
  await prisma.user.deleteMany();
  await prisma.mediaCleanup.deleteMany();
};

export const stop = async () => {
  server.close();
  await prisma.$disconnect();
};
