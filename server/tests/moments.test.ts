import assert from "node:assert/strict"
import { once } from "node:events"
import { after, beforeEach, test } from "node:test"
import { cleanDatabase, createUser, send, stop } from "./helpers.js"
import { prisma } from "../src/config/prisma.js"
import app from "../src/app.js"
import jwt from "jsonwebtoken"

beforeEach(cleanDatabase)
after(stop)

function photo() {
  const form = new FormData()
  form.set("image", new Blob([new Uint8Array([255, 216, 255, 217])], { type: "image/jpeg" }), "photo.jpg")
  return form
}

test("moment uploads, audience rules, media authorization and expiry", async () => {
  const author = await createUser("moment_author")
  const follower = await createUser("moment_follower")
  const friend = await createUser("moment_friend")
  const stranger = await createUser("moment_stranger")
  assert.equal((await send("GET", "/moments")).status, 401)
  await send("POST", "/users/" + author.id + "/follow", follower.id)
  await send("POST", "/users/" + author.id + "/follow", friend.id)
  await send("POST", "/users/" + friend.id + "/follow", author.id)

  const story = await send("POST", "/moments/story/photo", author.id, photo())
  const instant = await send("POST", "/moments/instant/photo", author.id, photo())
  assert.equal(story.status, 201)
  assert.equal(instant.status, 201)
  assert.equal((await send("POST", "/moments/instant/video", author.id, photo())).status, 400)
  assert.equal((await send("GET", "/moments", author.id)).body.data.length, 2)
  assert.deepEqual((await send("GET", "/moments", follower.id)).body.data.map(({ kind }: { kind: string }) => kind), ["story"])
  assert.equal((await send("GET", "/moments", friend.id)).body.data.length, 2)
  assert.deepEqual((await send("GET", "/moments", stranger.id)).body.data, [])
  const profileStories = "/moments?username=" + author.username
  assert.deepEqual((await send("GET", profileStories, friend.id)).body.data.map(({ id }: { id: string }) => id), [story.body.data.id])
  assert.deepEqual((await send("GET", profileStories, stranger.id)).body.data, [])
  assert.equal((await send("GET", "/moments/" + instant.body.data.id + "/media", follower.id)).status, 404)
  assert.equal((await send("DELETE", "/moments/" + story.body.data.id, stranger.id)).status, 404)

  const server = app.listen(0)
  await once(server, "listening")
  try {
    const address = server.address()
    assert.ok(address && typeof address !== "string")
    const token = jwt.sign({ userId: friend.id }, process.env.JWT_SECRET!)
    const media = await fetch("http://127.0.0.1:" + address.port + "/api/moments/" + instant.body.data.id + "/media", { headers: { cookie: "instagram_token=" + token } })
    assert.equal(media.status, 200)
    assert.equal(media.headers.get("content-type"), "image/jpeg")
    assert.equal((await media.arrayBuffer()).byteLength, 4)
  } finally {
    server.close()
  }

  await prisma.moment.update({ where: { id: story.body.data.id }, data: { expiresAt: new Date(0) } })
  assert.deepEqual((await send("GET", profileStories, author.id)).body.data, [])
  assert.equal((await send("GET", "/moments/" + story.body.data.id + "/media", friend.id)).status, 404)
  assert.deepEqual((await send("GET", "/moments", follower.id)).body.data, [])
  await send("PUT", "/users/" + friend.id + "/block", author.id)
  assert.deepEqual((await send("GET", "/moments", friend.id)).body.data, [])
  assert.equal((await send("DELETE", "/moments/" + instant.body.data.id, author.id)).status, 204)
})
