import assert from "node:assert/strict"
import { after, beforeEach, test } from "node:test"
import { prisma } from "../src/config/prisma.js"
import { cleanDatabase, createPost, createUser, send, stop, unknownId } from "./helpers.js"

beforeEach(cleanDatabase)
after(stop)

test("saved posts and their flags belong to the authenticated viewer", async () => {
  const viewer = await createUser("viewer")
  const author = await createUser("author")
  const post = await createPost(author.id)
  const item = `/posts/${post.id}/saved`

  assert.equal((await send("GET", "/posts/saved")).status, 401)
  assert.equal((await send("PUT", item)).status, 401)
  assert.equal((await send("DELETE", item)).status, 401)
  await send("POST", `/users/${author.id}/follow`, viewer.id)

  const saves = await Promise.all([send("PUT", item, viewer.id), send("PUT", item, viewer.id)])
  assert.deepEqual(saves.map(({ status }) => status), [204, 204])
  assert.equal(await prisma.savedPost.count(), 1)

  const list = await send("GET", "/posts/saved", viewer.id)
  assert.equal(list.status, 200)
  assert.equal(list.body.pagination.total, 1)
  assert.equal(list.body.data[0].id, post.id)
  assert.equal(list.body.data[0].savedByMe, true)
  assert.equal((await send("GET", "/posts", viewer.id)).body.data[0].savedByMe, true)
  assert.equal((await send("GET", `/posts/${post.id}`, author.id)).body.data.savedByMe, false)
  assert.deepEqual((await send("GET", `/posts/saved?userId=${viewer.id}`, author.id)).body.data, [])

  assert.equal((await send("DELETE", item, author.id)).status, 204)
  assert.equal(await prisma.savedPost.count(), 1)
  assert.equal((await send("DELETE", item, viewer.id)).status, 204)
  assert.equal((await send("DELETE", item, viewer.id)).status, 204)
  assert.equal((await send("GET", `/posts/${post.id}`, viewer.id)).body.data.savedByMe, false)
})

test("saved posts paginate by save time and disappear if the original post is deleted", async () => {
  const viewer = await createUser("reader")
  const author = await createUser("publisher")
  const first = await createPost(author.id)
  const latest = await createPost(author.id)

  await prisma.savedPost.createMany({
    data: [
      { userId: viewer.id, postId: first.id, createdAt: new Date("2026-12-24T12:00:00Z") },
      { userId: viewer.id, postId: latest.id, createdAt: new Date("2026-12-25T12:00:00Z") },
    ],
  })

  const firstPage = (await send("GET", "/posts/saved?page=1&limit=1", viewer.id)).body
  const secondPage = (await send("GET", "/posts/saved?page=2&limit=1", viewer.id)).body
  assert.equal(firstPage.data[0].id, latest.id)
  assert.equal(firstPage.pagination.hasMore, true)
  assert.equal(secondPage.data[0].id, first.id)
  assert.equal(secondPage.pagination.hasMore, false)
  assert.equal((await send("PUT", `/posts/${unknownId}/saved`, viewer.id)).status, 404)
  assert.equal((await send("PUT", "/posts/not-an-id/saved", viewer.id)).status, 400)

  assert.equal((await send("DELETE", `/posts/${latest.id}`, author.id)).status, 204)
  assert.equal((await send("GET", "/posts/saved", viewer.id)).body.pagination.total, 1)
})
