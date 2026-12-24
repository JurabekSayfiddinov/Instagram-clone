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
  path = `/posts/${postId}/likes`;
});

after(stop);

test("[006-AC1][006-AC2] saves a repeated like only once", async () => {
  const first = await send("POST", path, userId);
  const second = await send("POST", path, userId);

  assert.equal(first.status, 201);
  assert.deepEqual(first.body.data, { likesCount: 1, likedByMe: true });
  assert.equal(second.status, 200);
  assert.equal(second.body.data.likesCount, 1);
});

test("[006-AC3] saves one like for parallel requests", async () => {
  const requests = [];

  for (let i = 0; i < 10; i++) {
    requests.push(send("POST", path, userId));
  }

  for (const { status } of await Promise.all(requests)) {
    assert.ok(status === 200 || status === 201);
  }

  assert.equal(await prisma.like.count(), 1);
});

test("[006-AC4][006-AC5] removes only the own like", async () => {
  await send("POST", path, userId);
  await send("POST", path, otherId);

  assert.equal((await send("DELETE", path, userId)).status, 204);
  assert.equal((await send("DELETE", path, userId)).status, 204);

  const likes = await prisma.like.findMany();
  assert.equal(likes.length, 1);
  assert.equal(likes[0].userId, otherId);
});

test("[006-AC6] returns the current like state", async () => {
  await send("POST", path, userId);

  const own = await send("GET", `/posts/${postId}`, userId);
  const other = await send("GET", `/posts/${postId}`, otherId);

  assert.equal(own.body.data.likesCount, 1);
  assert.equal(own.body.data.likedByMe, true);
  assert.equal(other.body.data.likedByMe, false);
});

test("[006-AC7][006-AC8][006-AC9] returns 404, 400 and 401", async () => {
  for (const method of ["POST", "DELETE"]) {
    const unknown = await send(method, `/posts/${unknownId}/likes`, userId);
    const invalid = await send(method, "/posts/abc/likes", userId);
    const guest = await send(method, path);

    assert.equal(unknown.status, 404);
    assert.equal(invalid.status, 400);
    assert.equal(guest.status, 401);
  }
});