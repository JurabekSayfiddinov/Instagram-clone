import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";
import { prisma } from "../src/config/prisma.js";
import {
  cleanDatabase,
  createPost,
  createUser,
  send,
  stop,
  unknownId,
} from "./helpers.js";

let userId: string;
let otherId: string;
let postId: string;
let path: string;

beforeEach(async () => {
  await cleanDatabase();
  userId = (await createUser("first")).id;
  otherId = (await createUser("second")).id;
  postId = (await createPost(userId)).id;
  path = `/posts/${postId}/comments`;
});

after(stop);

test("[007-AC1][007-AC2] returns sorted comments by pages", async () => {
  const early = new Date("2026-01-01");
  const late = new Date("2026-01-02");
  const ids = [
    "00000000-0000-4000-8000-000000000003",
    "00000000-0000-4000-8000-000000000001",
    "00000000-0000-4000-8000-000000000002",
  ];
  const dates = [early, late, late];

  for (let i = ids.length - 1; i >= 0; i--) {
    await prisma.comment.create({
      data: { id: ids[i], createdAt: dates[i], content: "Hi", userId, postId },
    });
  }

  const first = await send("GET", `${path}?page=1&limit=2`, userId);
  const second = await send("GET", `${path}?page=2&limit=2`, userId);

  assert.equal(first.status, 200);
  assert.equal(first.body.data[0].id, ids[0]);
  assert.equal(first.body.data[1].id, ids[1]);
  assert.equal(second.body.data[0].id, ids[2]);
  assert.equal(first.body.pagination.total, 3);
  assert.equal(first.body.pagination.hasMore, true);
  assert.equal(second.body.pagination.hasMore, false);
});

test("[007-AC3][007-AC5] returns an empty list with defaults", async () => {
  const { status, body } = await send("GET", path, userId);

  assert.equal(status, 200);
  assert.deepEqual(body, {
    data: [],
    pagination: { page: 1, limit: 20, total: 0, hasMore: false },
  });
});

test("[007-AC4] rejects invalid page and limit", async () => {
  for (const query of ["page=0", "page=1.5", "limit=0", "limit=51", "limit=a"]) {
    assert.equal((await send("GET", `${path}?${query}`, userId)).status, 400);
  }
});

test("[007-AC6][007-AC8] creates a comment for the session user", async () => {
  const short = await send("POST", path, userId, {
    content: " a ",
    userId: otherId,
  });
  const long = await send("POST", path, userId, { content: "a".repeat(500) });

  assert.equal(short.status, 201);
  assert.equal(short.body.data.content, "a");
  assert.equal(short.body.data.author.id, userId);
  assert.equal(long.status, 201);
});

test("[007-AC7] rejects invalid content", async () => {
  for (const body of [{}, { content: "  " }, { content: "a".repeat(501) }]) {
    assert.equal((await send("POST", path, userId, body)).status, 400);
  }
});

test("[007-AC9][007-AC10][007-AC11] deletes only the own comment", async () => {
  const comment = await prisma.comment.create({
    data: { content: "Hi", userId, postId },
  });
  const commentPath = `/comments/${comment.id}`;

  assert.equal((await send("DELETE", commentPath, otherId)).status, 403);
  assert.equal(await prisma.comment.count(), 1);
  assert.equal((await send("DELETE", commentPath, userId)).status, 204);
  assert.equal(await prisma.comment.count(), 0);
  assert.equal((await send("DELETE", commentPath, userId)).status, 404);
});

test("[007-AC12][007-AC13][007-AC14] returns 404, 400 and 401", async () => {
  const body = { content: "Hi" };
  const unknownPath = `/posts/${unknownId}/comments`;
  const invalidPath = "/posts/abc/comments";

  assert.equal((await send("GET", unknownPath, userId)).status, 404);
  assert.equal((await send("POST", unknownPath, userId, body)).status, 404);
  assert.equal((await send("GET", invalidPath, userId)).status, 400);
  assert.equal((await send("POST", invalidPath, userId, body)).status, 400);
  assert.equal((await send("DELETE", "/comments/abc", userId)).status, 400);
  assert.equal((await send("GET", path)).status, 401);
  assert.equal((await send("POST", path, undefined, body)).status, 401);
  assert.equal((await send("DELETE", `/comments/${unknownId}`)).status, 401);
});