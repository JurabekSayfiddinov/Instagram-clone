import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";
import { prisma } from "../src/config/prisma.js";
import { cleanDatabase, createPost, createUser, send, stop } from "./helpers.js";

let viewerId: string;
let profileId: string;

beforeEach(async () => {
  await cleanDatabase();
  viewerId = (await createUser("profile_viewer")).id;
  profileId = (await createUser("profile_owner")).id;
});

after(stop);

test("[R-011][R-017] returns public profile counts and follow state", async () => {
  await createPost(profileId);
  await prisma.follow.create({ data: { followerId: viewerId, followingId: profileId } });

  const response = await send("GET", "/users/profile_owner", viewerId);
  assert.equal(response.status, 200);
  assert.deepEqual(response.body.data, {
    id: profileId,
    username: "profile_owner",
    fullName: null,
    bio: null,
    avatarUrl: null,
    postsCount: 1,
    followersCount: 1,
    followingCount: 0,
    isFollowing: true,
  });

  const own = await send("GET", "/users/profile_owner", profileId);
  assert.equal(own.body.data.isFollowing, false);
});

test("[R-011] rejects guests and returns 404 for an unknown profile", async () => {
  assert.equal((await send("GET", "/users/profile_owner")).status, 401);
  assert.equal((await send("GET", "/users/no_such_profile", viewerId)).status, 404);
});

test("[R-011] paginates only posts owned by the requested profile", async () => {
  const first = await createPost(profileId);
  const second = await createPost(profileId);
  await createPost(viewerId);
  await prisma.post.update({ where: { id: first.id }, data: { createdAt: new Date(0) } });

  const path = "/users/profile_owner/posts";
  const firstPage = await send("GET", `${path}?limit=1`, viewerId);
  assert.equal(firstPage.status, 200);
  assert.deepEqual(firstPage.body.data.map((post: { id: string }) => post.id), [second.id]);
  assert.deepEqual(firstPage.body.pagination, { page: 1, limit: 1, total: 2, hasMore: true });

  const secondPage = await send("GET", `${path}?page=2&limit=1`, viewerId);
  assert.equal(secondPage.status, 200);
  assert.deepEqual(secondPage.body.data.map((post: { id: string }) => post.id), [first.id]);
  assert.deepEqual(secondPage.body.pagination, { page: 2, limit: 1, total: 2, hasMore: false });
});
