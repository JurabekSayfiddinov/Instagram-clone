import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import test from "node:test";
import jwt from "jsonwebtoken";

test("[R-013] Cloudinary SDK sends the avatar over HTTP and PostgreSQL retains the result", async () => {
  if (!process.env.DATABASE_URL?.endsWith("_test")) {
    throw new Error("Tests must use a database that ends with _test");
  }

  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0i8AAAAASUVORK5CYII=",
    "base64",
  );
  const uploads: { route?: string; folder: FormDataEntryValue | null; image: Buffer }[] = [];
  let failUpload = false;
  const provider = createServer(async (req, res) => {
    try {
      const chunks: Buffer[] = [];
      for await (const chunk of req) chunks.push(chunk);
      const form = await new Response(Buffer.concat(chunks), {
        headers: { "content-type": req.headers["content-type"] ?? "" },
      }).formData();
      const file = form.get("file");
      assert.ok(file instanceof File);
      assert.equal(form.get("api_key"), "fixture");
      assert.ok(form.get("signature"));
      uploads.push({ route: req.url, folder: form.get("folder"), image: Buffer.from(await file.arrayBuffer()) });

      res.setHeader("Content-Type", "application/json");
      if (failUpload) {
        res.writeHead(503).end(JSON.stringify({ error: { message: "Provider unavailable" } }));
        return;
      }
      res.end(JSON.stringify({
        public_id: `fixtures/avatar-${uploads.length}`,
        secure_url: `https://media.example.test/avatar-${uploads.length}.png`,
      }));
    } catch (error) {
      res.writeHead(500).end(JSON.stringify({ error: { message: String(error) } }));
    }
  });
  await new Promise<void>((resolve) => provider.listen(0, "127.0.0.1", resolve));
  const { port: providerPort } = provider.address() as AddressInfo;
  process.env.CLOUDINARY_CLOUD_NAME = "fixture";
  process.env.CLOUDINARY_API_KEY = "fixture";
  process.env.CLOUDINARY_API_SECRET = "fixture";
  process.env.CLOUDINARY_URL = `cloudinary://fixture:fixture@fixture?upload_prefix=http%3A%2F%2F127.0.0.1%3A${providerPort}`;

  try {
    const { default: app } = await import("../src/app.js");
    const { prisma } = await import("../src/config/prisma.js");
    const server = app.listen(0);
    try {
      const { port } = server.address() as AddressInfo;
      const username = `avatar_${crypto.randomUUID().slice(0, 10)}`;
      const user = await prisma.user.create({
        data: { username, email: `${username}@test.example`, passwordHash: "fixture" },
      });
      const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET!);
      const headers = {
        cookie: `instagram_token=${token}`,
        origin: process.env.CLIENT_URL || "http://localhost:3000",
      };
      const sendAvatar = () => {
        const form = new FormData();
        form.set("avatar", new Blob([png], { type: "image/png" }), "avatar.png");
        form.set("bio", "Test avatar");
        return fetch(`http://localhost:${port}/api/users/me`, { method: "PATCH", headers, body: form });
      };

      const success = await sendAvatar();
      assert.equal(success.status, 200);
      assert.deepEqual(uploads[0], { route: "/v1_1/fixture/image/upload", folder: "instagram-clone/avatars", image: png });
      const saved = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
      assert.equal(saved.avatarPublicId, "fixtures/avatar-1");
      assert.equal(saved.avatarUrl, "https://media.example.test/avatar-1.png");
      assert.equal(saved.bio, "Test avatar");

      failUpload = true;
      assert.equal((await sendAvatar()).status, 502);
      assert.deepEqual(await prisma.user.findUniqueOrThrow({ where: { id: user.id } }), saved);
      assert.equal(uploads.length, 2);
    } finally {
      server.close();
      await prisma.$disconnect();
    }
  } finally {
    provider.close();
  }
});
