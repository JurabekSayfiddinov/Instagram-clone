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
  await prisma.user.update({
    where: { id: profileId },
    data: { createdAt: new Date("2024-02-01T00:15:00.000Z") },
  });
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
    joinedMonth: "2024-02",
    postsCount: 1,
    followersCount: 1,
    followingCount: 0,
    isFollowing: true,
    isRestricted: false,
    mutualFollowersCount: 0,
    mutualFollowers: [],
  });

  const own = await send("GET", "/users/profile_owner", profileId);
  assert.equal(own.body.data.isFollowing, false);
  assert.equal(own.body.data.joinedMonth, null);
});

test("returns and paginates only followers of the profile whom the viewer follows", async () => {
  const anna = await createUser("mutual_anna");
  const boris = await createUser("mutual_boris");
  const carla = await createUser("mutual_carla");
  const followerOnly = await createUser("follower_only");
  const followedOnly = await createUser("followed_only");
  const reverse = await createUser("reverse_direction");

  await prisma.follow.createMany({
    data: [
      ...[anna, boris, carla, followedOnly].map(({ id }) => ({ followerId: viewerId, followingId: id })),
      ...[anna, boris, carla, followerOnly, reverse].map(({ id }) => ({ followerId: id, followingId: profileId })),
      { followerId: viewerId, followingId: profileId },
      { followerId: reverse.id, followingId: viewerId },
    ],
  });

  const profile = await send("GET", "/users/profile_owner", viewerId);
  assert.equal(profile.status, 200);
  assert.equal(profile.body.data.mutualFollowersCount, 3);
  assert.deepEqual(profile.body.data.mutualFollowers.map((author: { username: string }) => author.username), ["mutual_anna", "mutual_boris"]);
  const summary = await send("GET", "/users/profile_owner?view=summary", viewerId);
  assert.equal(summary.status, 200);
  assert.equal(summary.body.data.followersCount, profile.body.data.followersCount);
  assert.deepEqual(summary.body.data.mutualFollowers, []);
  const path = "/users/profile_owner/mutual-followers";
  const nextPage = await send("GET", `${path}?page=2&limit=2`, viewerId);
  assert.equal(nextPage.status, 200);
  assert.deepEqual(nextPage.body.data, [{ id: carla.id, username: "mutual_carla", fullName: null, avatarUrl: null }]);
  assert.deepEqual(nextPage.body.pagination, { page: 2, limit: 2, total: 3, hasMore: false });
  assert.deepEqual((await send("GET", path, profileId)).body.data, []);
  assert.deepEqual((await send("GET", path, followedOnly.id)).body.data, []);
  assert.equal((await send("GET", path)).status, 401);
  assert.equal((await send("GET", `${path}?page=0`, viewerId)).status, 400);
  assert.equal((await send("GET", "/users/no_such_profile/mutual-followers", viewerId)).status, 404);

  assert.equal((await send("DELETE", `/users/${anna.id}/follow`, viewerId)).status, 204);
  assert.equal((await send("GET", path, viewerId)).body.pagination.total, 2);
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
