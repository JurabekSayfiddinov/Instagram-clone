import assert from "node:assert/strict"
import { after, beforeEach, test } from "node:test"
import { cleanDatabase, createPost, createUser, send, stop } from "./helpers.js"
import { prisma } from "../src/config/prisma.js"

beforeEach(cleanDatabase)
after(stop)

test("blocking removes follows and hides both accounts' posts until unblocked", async () => {
  const owner = await createUser("block_owner")
  const target = await createUser("block_target")
  const targetPost = await createPost(target.id)
  const ownerPost = await createPost(owner.id)

  await send("POST", "/users/" + target.id + "/follow", owner.id)
  await send("POST", "/users/" + owner.id + "/follow", target.id)
  await send("PUT", "/posts/" + targetPost.id + "/saved", owner.id)
  const path = "/users/" + target.id + "/block"
  assert.equal((await send("PUT", path, owner.id)).body.data.blocked, true)
  assert.equal((await send("PUT", path, owner.id)).status, 200)
  assert.equal(await prisma.follow.count(), 0)
  assert.equal((await send("GET", "/users/block_target", owner.id)).body.data.isBlocked, true)
  assert.equal((await send("GET", "/users/block_owner", target.id)).status, 404)
  assert.equal((await send("GET", "/posts/" + ownerPost.id, target.id)).status, 404)
  assert.equal((await send("GET", "/users/block_target/posts", owner.id)).status, 404)
  assert.deepEqual((await send("GET", "/posts/discover", owner.id)).body.data, [])
  assert.deepEqual((await send("GET", "/posts/saved", owner.id)).body.data, [])
  assert.equal((await send("POST", "/users/" + target.id + "/follow", owner.id)).status, 404)
  assert.equal((await send("DELETE", path, owner.id)).body.data.blocked, false)
  assert.equal((await send("GET", "/posts/" + targetPost.id, owner.id)).status, 200)
})

test("reports persist a valid reason privately and avoid duplicate records", async () => {
  const reporter = await createUser("report_author")
  const target = await createUser("report_target")
  const path = "/users/" + target.id + "/reports"
  assert.equal((await send("POST", path, reporter.id, { reason: "" })).status, 400)
  assert.equal((await send("POST", path, reporter.id, { reason: "Спам" })).status, 204)
  assert.equal((await send("POST", path, reporter.id, { reason: "Спам" })).status, 204)
  assert.equal(await prisma.profileReport.count(), 1)
  assert.equal((await prisma.profileReport.findFirst())?.reason, "Спам")
  assert.equal((await send("GET", "/users/report_target", reporter.id)).body.data.reportedBy, undefined)
})

test("reposts and owner-managed tags populate their own profile tabs", async () => {
  const author = await createUser("tag_author")
  const viewer = await createUser("tag_viewer")
  const post = await createPost(author.id)
  const path = "/posts/" + post.id
  assert.equal((await send("PUT", path + "/repost", viewer.id)).body.data.repostedByMe, true)
  assert.equal((await send("PUT", path + "/repost", viewer.id)).body.data.repostsCount, 1)
  assert.equal((await send("GET", "/users/tag_viewer/posts?media=reposts", author.id)).body.data[0].id, post.id)
  assert.equal((await send("PUT", path + "/tags", viewer.id, { usernames: ["tag_author"] })).status, 403)
  assert.deepEqual((await send("PUT", path + "/tags", author.id, { usernames: ["tag_viewer", "tag_viewer"] })).body.data.taggedUsernames, ["tag_viewer"])
  assert.equal((await send("GET", "/users/tag_viewer/posts?media=tagged", viewer.id)).body.data[0].id, post.id)
  assert.equal((await send("PUT", path + "/tags", author.id, { usernames: ["missing"] })).status, 400)
  assert.deepEqual((await send("PUT", path + "/tags", author.id, { usernames: [] })).body.data.taggedUsernames, [])
  assert.equal((await send("DELETE", path + "/repost", viewer.id)).body.data.repostedByMe, false)
})
