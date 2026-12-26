import assert from "node:assert/strict"
import { after, beforeEach, test } from "node:test"
import { cleanDatabase, createUser, send, stop } from "./helpers.js"

beforeEach(cleanDatabase)
after(stop)

test("a signed-in viewer can exchange WebRTC negotiation with the host only", async () => {
  const host = await createUser("live_host")
  const viewer = await createUser("live_viewer")
  const other = await createUser("live_other")

  assert.equal((await send("GET", "/live")).status, 401)
  assert.equal((await send("GET", "/live/ice", viewer.id)).status, 200)
  const created = await send("POST", "/live", host.id)
  assert.equal(created.status, 201)
  const path = "/live/" + created.body.data.id
  assert.equal((await send("POST", "/live", host.id)).status, 409)
  assert.equal((await send("GET", "/live", viewer.id)).body.data[0].host.username, host.username)
  assert.equal((await send("POST", path + "/viewers", viewer.id, { sdp: "" })).status, 400)

  const joined = await send("POST", path + "/viewers", viewer.id, { sdp: "viewer offer" })
  assert.equal(joined.status, 201)
  const session = path + "/viewers/" + joined.body.data.id
  assert.equal((await send("POST", path + "/host", other.id)).status, 403)
  assert.equal((await send("POST", path + "/host", host.id)).body.data[0].offer, "viewer offer")
  assert.equal((await send("POST", session, other.id)).status, 404)
  assert.equal((await send("PUT", session, viewer.id, { sdp: "host answer" })).status, 403)
  assert.equal((await send("PUT", session, host.id, { sdp: "host answer" })).status, 204)
  assert.equal((await send("POST", session, viewer.id, { connected: true })).body.data.answer, "host answer")
  assert.equal((await send("GET", "/live", other.id)).body.data[0].viewersCount, 1)

  const messages = path + "/comments"
  assert.equal((await send("GET", messages, other.id)).status, 404)
  assert.equal((await send("POST", messages, viewer.id, { text: "  " })).status, 400)
  assert.equal((await send("POST", messages, viewer.id, { text: " Hello! " })).status, 201)
  const hostMessages = await send("GET", messages, host.id)
  assert.equal(hostMessages.body.data[0].text, "Hello!")
  assert.equal(hostMessages.body.data[0].author.username, viewer.username)
  assert.equal((await send("POST", messages, host.id, { text: "Welcome!" })).status, 201)
  assert.equal((await send("GET", messages, viewer.id)).body.data.length, 2)

  await send("PUT", "/users/" + other.id + "/block", host.id)
  assert.equal((await send("GET", "/live", other.id)).body.data.length, 0)
  assert.equal((await send("POST", path + "/viewers", other.id, { sdp: "blocked offer" })).status, 404)
  assert.equal((await send("DELETE", path, viewer.id)).status, 403)
  assert.equal((await send("DELETE", session, viewer.id)).status, 204)
  assert.equal((await send("GET", "/live", viewer.id)).body.data[0].viewersCount, 0)
  assert.equal((await send("DELETE", path, host.id)).status, 204)
  assert.equal((await send("GET", messages, host.id)).status, 404)
  assert.equal((await send("POST", session, viewer.id)).status, 404)
})

test("language and appearance are persisted per account", async () => {
  const first = await createUser("preferences_first")
  const second = await createUser("preferences_second")
  assert.equal((await send("GET", "/preferences")).status, 401)
  assert.deepEqual((await send("GET", "/preferences", first.id)).body.data, { locale: "ru", theme: "dark" })
  assert.equal((await send("PUT", "/preferences", first.id, { locale: "invalid", theme: "dark" })).status, 400)
  assert.equal((await send("PUT", "/preferences", first.id, { locale: "tg", theme: "light" })).status, 200)
  assert.deepEqual((await send("GET", "/preferences", first.id)).body.data, { locale: "tg", theme: "light" })
  assert.deepEqual((await send("GET", "/preferences", second.id)).body.data, { locale: "ru", theme: "dark" })
})
