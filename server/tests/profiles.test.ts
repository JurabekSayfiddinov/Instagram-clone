import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";
import { prisma } from "../src/config/prisma.js";
import { cleanDatabase, createPost, createUser, media, send, stop } from "./helpers.js";

function avatarForm() {
  const file = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0i8AAAAASUVORK5CYII=", "base64");
  const form = new FormData();
  form.set("avatar", new Blob([file], { type: "image/png" }), "avatar.png");
  return form;
}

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

test("[R-012] updates only allowed fields of the authenticated profile", async () => {
  assert.equal((await send("PATCH", "/users/me", undefined, { bio: "guest" })).status, 401);
  assert.equal((await send("PATCH", "/users/me", viewerId, { id: profileId, bio: "other" })).status, 400);
  assert.equal((await send("PATCH", "/users/me", viewerId, { bio: "x".repeat(161) })).status, 400);

  const response = await send("PATCH", "/users/me", viewerId, { fullName: " Алина ", bio: "Путешествия" });
  assert.equal(response.status, 200);
  assert.deepEqual(response.body.data, { id: viewerId, username: "profile_viewer", fullName: "Алина", bio: "Путешествия", avatarUrl: null });
  assert.equal((await send("GET", "/users/profile_viewer", viewerId)).body.data.bio, "Путешествия");
  assert.equal((await send("GET", "/users/profile_owner", viewerId)).body.data.bio, null);
});

test("[R-013] saves an avatar, preserves it on failure, and queues the old file on replacement", async () => {
  const invalid = new FormData();
  invalid.set("avatar", new Blob(["not an image"], { type: "image/png" }), "avatar.png");
  assert.equal((await send("PATCH", "/users/me", viewerId, invalid)).status, 415);
  assert.equal((await send("PATCH", "/users/me", viewerId, avatarForm())).status, 200);
  const original = await prisma.user.findUniqueOrThrow({ where: { id: viewerId } });
  assert.ok(original.avatarPublicId);

  media.failUpload = true;
  const failed = avatarForm();
  failed.set("fullName", "Unsaved");
  assert.equal((await send("PATCH", "/users/me", viewerId, failed)).status, 502);
  assert.deepEqual(await prisma.user.findUniqueOrThrow({ where: { id: viewerId } }), original);
  media.failUpload = false;

  const response = await send("PATCH", "/users/me", viewerId, avatarForm());
  assert.equal(response.status, 200);
  assert.notEqual(response.body.data.avatarUrl, original.avatarUrl);
  assert.equal(response.body.data.avatarPublicId, undefined);
  assert.ok(await prisma.mediaCleanup.findUnique({ where: { publicId: original.avatarPublicId } }));
  assert.equal((await send("GET", "/users/profile_viewer", viewerId)).body.data.avatarUrl, response.body.data.avatarUrl);
});
