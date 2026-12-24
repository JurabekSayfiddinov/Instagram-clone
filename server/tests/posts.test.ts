import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";
import { prisma } from "../src/config/prisma.js";
import {
  cleanDatabase,
  createPost,
  createUser,
  media,
  send,
  stop,
  unknownId,
} from "./helpers.js";

const maxSize = 5 * 1024 * 1024;
let userId: string;
let otherId: string;

const createImage = (size = 100) => {
  const image = new Uint8Array(size);
  image.set([0xff, 0xd8, 0xff]);
  return image;
};

const createForm = (
  images: Uint8Array<ArrayBuffer>[],
  fields: Record<string, string> = {}
) => {
  const form = new FormData();

  for (const image of images) {
    form.append("image", new Blob([image], { type: "image/jpeg" }), "photo.jpg");
  }

  for (const name in fields) {
    form.append(name, fields[name]);
  }

  return form;
};

beforeEach(async () => {
  await cleanDatabase();
  userId = (await createUser("first")).id;
  otherId = (await createUser("second")).id;
});

after(stop);

test("[005-AC1][005-AC3] creates a post for the session user", async () => {
  const form = createForm([createImage()], { caption: " Hi ", userId: otherId });
  const { status, body } = await send("POST", "/posts", userId, form);

  assert.equal(status, 201);
  assert.equal(body.data.caption, "Hi");
  assert.equal(body.data.author.id, userId);
  assert.equal(body.data.imagePublicId, undefined);
  assert.equal(body.data.author.email, undefined);
  assert.equal(await prisma.post.count(), 1);
});

test("[005-AC2] saves an empty caption as null", async () => {
  const empty = await send("POST", "/posts", userId, createForm([createImage()]));
  const spaces = await send(
    "POST",
    "/posts",
    userId,
    createForm([createImage()], { caption: "   " })
  );

  assert.equal(empty.body.data.caption, null);
  assert.equal(spaces.body.data.caption, null);
});

test("[005-AC4] does not create a post when upload fails", async () => {
  media.failUpload = true;
  const { status } = await send(
    "POST",
    "/posts",
    userId,
    createForm([createImage()])
  );

  assert.equal(status, 502);
  assert.equal(await prisma.post.count(), 0);
});

test("[005-AC5] keeps the file for cleanup when the database fails", async () => {
  media.failRemove = true;
  const { status } = await send(
    "POST",
    "/posts",
    unknownId,
    createForm([createImage()])
  );

  assert.equal(status, 500);
  assert.equal(await prisma.mediaCleanup.count(), 1);
});

test("[005-AC6] limits the caption to 1000 characters", async () => {
  const valid = createForm([createImage()], { caption: "a".repeat(1000) });
  const long = createForm([createImage()], { caption: "a".repeat(1001) });

  assert.equal((await send("POST", "/posts", userId, valid)).status, 201);
  assert.equal((await send("POST", "/posts", userId, long)).status, 400);
});

test("[005-AC7] accepts JPEG, PNG, WEBP and exactly 5 MiB", async () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const webp = new TextEncoder().encode("RIFF0000WEBP");

  for (const image of [createImage(maxSize), png, webp]) {
    const { status } = await send("POST", "/posts", userId, createForm([image]));
    assert.equal(status, 201);
  }
});

test("[005-AC8] rejects an image larger than 5 MiB", async () => {
  const form = createForm([createImage(maxSize + 1)]);

  assert.equal((await send("POST", "/posts", userId, form)).status, 413);
});

test("[005-AC9] rejects a text file named photo.jpg", async () => {
  const form = createForm([new TextEncoder().encode("just text")]);

  assert.equal((await send("POST", "/posts", userId, form)).status, 415);
});

test("[005-AC10] requires exactly one image", async () => {
  const none = createForm([], { caption: "Hi" });
  const two = createForm([createImage(), createImage()]);

  assert.equal((await send("POST", "/posts", userId, none)).status, 400);
  assert.equal((await send("POST", "/posts", userId, two)).status, 400);
});

test("[005-AC11] returns an existing post", async () => {
  const post = await createPost(userId);
  const { status, body } = await send("GET", `/posts/${post.id}`, otherId);

  assert.equal(status, 200);
  assert.equal(body.data.id, post.id);
  assert.equal(body.data.author.username, "first");
  assert.equal(body.data.likesCount, 0);
  assert.equal(body.data.commentsCount, 0);
  assert.equal(body.data.likedByMe, false);
});

test("[005-AC12][005-AC15][005-AC18] returns 404 for an unknown post", async () => {
  const path = `/posts/${unknownId}`;

  assert.equal((await send("GET", path, userId)).status, 404);
  assert.equal(
    (await send("PATCH", path, userId, { caption: "Hi" })).status,
    404
  );
  assert.equal((await send("DELETE", path, userId)).status, 404);
});

test("[005-AC13] changes only the caption", async () => {
  const post = await createPost(userId);
  const { status, body } = await send("PATCH", `/posts/${post.id}`, userId, {
    caption: "New",
    imageUrl: "https://other",
  });

  assert.equal(status, 200);
  assert.equal(body.data.caption, "New");
  assert.equal(body.data.imageUrl, post.imageUrl);
});

test("[005-AC14][005-AC17] protects a post of another user", async () => {
  const post = await createPost(userId);
  const path = `/posts/${post.id}`;

  assert.equal(
    (await send("PATCH", path, otherId, { caption: "Hi" })).status,
    403
  );
  assert.equal((await send("DELETE", path, otherId)).status, 403);

  const saved = await prisma.post.findUnique({ where: { id: post.id } });
  assert.equal(saved?.caption, null);
});

test("[005-AC16] deletes a post with likes and comments", async () => {
  const post = await createPost(userId);
  await prisma.like.create({ data: { userId, postId: post.id } });
  await prisma.comment.create({
    data: { userId, postId: post.id, content: "Hi" },
  });

  assert.equal((await send("DELETE", `/posts/${post.id}`, userId)).status, 204);
  assert.equal(await prisma.post.count(), 0);
  assert.equal(await prisma.like.count(), 0);
  assert.equal(await prisma.comment.count(), 0);
  assert.equal(await prisma.mediaCleanup.count(), 0);
});

test("[005-AC19][005-AC20] cleans a file again after a failure", async () => {
  const post = await createPost(userId);
  media.failRemove = true;

  assert.equal((await send("DELETE", `/posts/${post.id}`, userId)).status, 204);
  assert.equal(await prisma.mediaCleanup.count(), 1);

  media.failRemove = false;
  await import("../src/scripts/cleanup-media.js");
  assert.equal(await prisma.mediaCleanup.count(), 0);
});

test("[005-AC21] requires a session", async () => {
  const post = await createPost(userId);
  const path = `/posts/${post.id}`;

  assert.equal((await send("POST", "/posts")).status, 401);
  assert.equal((await send("GET", path)).status, 401);
  assert.equal((await send("PATCH", path)).status, 401);
  assert.equal((await send("DELETE", path)).status, 401);
});

test("[005-AC22] rejects an invalid post ID", async () => {
  assert.equal((await send("GET", "/posts/abc", userId)).status, 400);
  assert.equal(
    (await send("PATCH", "/posts/abc", userId, { caption: "Hi" })).status,
    400
  );
  assert.equal((await send("DELETE", "/posts/abc", userId)).status, 400);
});