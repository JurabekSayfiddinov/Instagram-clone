import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";
import { prisma } from "../src/config/prisma.js";
import {
  cleanDatabase,
  createUser,
  send,
  stop,
  unknownId,
} from "./helpers.js";

let userId: string;
let otherId: string;
let thirdId: string;

beforeEach(async () => {
  await cleanDatabase();
  userId = (await createUser("follow_first")).id;
  otherId = (await createUser("follow_second")).id;
  thirdId = (await createUser("follow_third")).id;
});

after(stop);

test("[R-015][R-017] repeated and concurrent follows create one relation", async () => {
  const path = `/users/${otherId}/follow`;
  const responses = await Promise.all([
    send("POST", path, userId),
    send("POST", path, userId),
    send("POST", path, userId),
  ]);

  assert.equal(responses.filter((response) => response.status === 201).length, 1);
  assert.equal(responses.filter((response) => response.status === 200).length, 2);
  assert.equal(await prisma.follow.count({ where: { followerId: userId, followingId: otherId } }), 1);
});

test("[R-016] unfollow is repeatable and affects only the initiating user", async () => {
  const path = `/users/${otherId}/follow`;
  assert.equal((await send("POST", path, userId)).status, 201);
  assert.equal((await send("POST", path, thirdId)).status, 201);
  assert.equal((await send("DELETE", path, userId)).status, 204);
  assert.equal((await send("DELETE", path, userId)).status, 204);
  assert.equal(await prisma.follow.count({ where: { followingId: otherId } }), 1);
  assert.equal(await prisma.follow.count({ where: { followerId: thirdId, followingId: otherId } }), 1);
});

test("[R-015][R-017] rejects guests, invalid IDs, missing users and self-follow", async () => {
  for (const method of ["POST", "DELETE"]) {
    assert.equal((await send(method, `/users/${otherId}/follow`)).status, 401);
    assert.equal((await send(method, "/users/invalid/follow", userId)).status, 400);
    assert.equal((await send(method, `/users/${unknownId}/follow`, userId)).status, 404);
  }

  assert.equal((await send("POST", `/users/${userId}/follow`, userId)).status, 400);
  assert.equal(await prisma.follow.count(), 0);
});
