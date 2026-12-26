import assert from "node:assert/strict"
import { after, beforeEach, test } from "node:test"
import { cleanDatabase, createPost, createUser, send, stop } from "./helpers.js"

beforeEach(cleanDatabase)
after(stop)

test("notifications show only the signed-in account's activity from other unblocked users", async () => {
  const owner = await createUser("notice_owner")
  const actor = await createUser("notice_actor")
  const stranger = await createUser("notice_stranger")
  const post = await createPost(owner.id)
  const privatePost = await createPost(stranger.id)

  assert.equal((await send("GET", "/notifications")).status, 401)
  assert.equal((await send("POST", "/users/" + owner.id + "/follow", actor.id)).status, 201)
  assert.equal((await send("POST", "/posts/" + post.id + "/likes", actor.id)).status, 201)
  assert.equal((await send("POST", "/posts/" + post.id + "/comments", actor.id, { content: "Hello" })).status, 201)
  await send("POST", "/posts/" + post.id + "/likes", owner.id)
  await send("POST", "/posts/" + privatePost.id + "/likes", actor.id)

  const response = await send("GET", "/notifications?userId=" + stranger.id, owner.id)
  assert.equal(response.status, 200)
  assert.deepEqual(response.body.data.map((item: { type: string }) => item.type).sort(), ["comment", "follow", "like"])
  assert.ok(response.body.data.every((item: { actor: { id: string } }) => item.actor.id === actor.id))
  assert.equal((await send("GET", "/notifications", stranger.id)).body.data.length, 1)

  await send("PUT", "/users/" + actor.id + "/block", owner.id)
  assert.deepEqual((await send("GET", "/notifications", owner.id)).body.data, [])
})
