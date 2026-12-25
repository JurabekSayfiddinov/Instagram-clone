import assert from "node:assert/strict"
import { after, beforeEach, test } from "node:test"
import { prisma } from "../src/config/prisma.js"
import { cleanExpiredMoments } from "../src/services/moment.service.js"
import { cleanDatabase, createPost, createUser, send, stop } from "./helpers.js"

beforeEach(cleanDatabase)
after(stop)

test("Only the author can pin a story and expired pinned media stays in the profile", async () => {
  const owner = await createUser("highlight_owner")
  const viewer = await createUser("highlight_viewer")
  const moment = await prisma.moment.create({
    data: { userId: owner.id, kind: "story", mimeType: "image/png", media: new Uint8Array([137, 80, 78, 71]), expiresAt: new Date(Date.now() + 60_000) },
  })
  const input = { title: "Travel", storyIds: [moment.id] }
  assert.equal((await send("POST", "/highlights", viewer.id, input)).status, 400)
  const created = await send("POST", "/highlights", owner.id, input)
  assert.equal(created.status, 201)
  const { id } = created.body.data
  await prisma.moment.update({ where: { id: moment.id }, data: { expiresAt: new Date(0) } })
  await cleanExpiredMoments()
  assert.equal((await send("GET", "/moments", owner.id)).body.data.length, 0)
  const profile = await send("GET", "/highlights/" + owner.username, viewer.id)
  assert.equal(profile.body.data[0].stories[0].moment.id, moment.id)
  assert.equal((await send("GET", "/highlights/mine/stories", owner.id)).body.data.length, 1)
  await prisma.profileBlock.create({ data: { ownerId: owner.id, blockedId: viewer.id } })
  assert.equal((await send("GET", "/highlights/" + owner.username, viewer.id)).body.data.length, 0)
  assert.equal((await send("GET", "/highlights/" + id + "/stories/" + moment.id, viewer.id)).status, 404)
})

test("Sharing requires a connection and only the recipient sees the delivered post", async () => {
  const sender = await createUser("share_sender")
  const recipient = await createUser("share_recipient")
  const stranger = await createUser("share_stranger")
  const post = await createPost(sender.id)
  await prisma.follow.create({ data: { followerId: recipient.id, followingId: sender.id } })
  const list = await send("GET", "/shares/recipients", sender.id)
  assert.deepEqual(list.body.data.map((user: { id: string }) => user.id), [recipient.id])
  assert.equal((await send("POST", "/shares", sender.id, { postId: post.id, recipientIds: [stranger.id, recipient.id] })).status, 400)
  assert.equal((await send("GET", "/shares/inbox", recipient.id)).body.data.length, 0)
  for (let index = 0; index < 2; index++) {
    assert.equal((await send("POST", "/shares", sender.id, { postId: post.id, recipientIds: [recipient.id] })).status, 204)
  }
  const inbox = await send("GET", "/shares/inbox", recipient.id)
  assert.equal(inbox.body.data.length, 1)
  assert.equal(inbox.body.data[0].post.id, post.id)
  assert.equal((await send("GET", "/shares/inbox", stranger.id)).body.data.length, 0)
})
