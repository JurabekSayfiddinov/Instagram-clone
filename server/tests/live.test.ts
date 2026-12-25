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
  assert.equal((await send("POST", session, viewer.id)).body.data.answer, "host answer")

  await send("PUT", "/users/" + other.id + "/block", host.id)
  assert.equal((await send("GET", "/live", other.id)).body.data.length, 0)
  assert.equal((await send("POST", path + "/viewers", other.id, { sdp: "blocked offer" })).status, 404)
  assert.equal((await send("DELETE", path, viewer.id)).status, 403)
  assert.equal((await send("DELETE", path, host.id)).status, 204)
  assert.equal((await send("POST", session, viewer.id)).status, 404)
})
