import assert from "node:assert/strict"
import { after, beforeEach, test } from "node:test"
import { cleanDatabase, createPost, createUser, send, stop } from "./helpers.js"
import { prisma } from "../src/config/prisma.js"

beforeEach(cleanDatabase)
after(stop)

test("older Cloudinary video posts play when only their poster was stored", async () => {
  const author = await createUser("legacy_video_author")
  const viewer = await createUser("legacy_video_viewer")
  const imageUrl = "https://res.cloudinary.com/demo/video/upload/v123/posts/clip.jpg?_a=demo"
  const legacy = await prisma.post.create({
    data: { userId: author.id, imageUrl, imagePublicId: "posts/clip" },
  })
  const response = await send("GET", "/posts/" + legacy.id, viewer.id)
  assert.equal(response.status, 200)
  assert.equal(response.body.data.videoUrl, "https://res.cloudinary.com/demo/video/upload/v123/posts/clip.mp4?_a=demo")
  assert.equal(response.body.data.imageUrl, "https://res.cloudinary.com/demo/video/upload/so_0/v123/posts/clip.jpg?_a=demo")
  assert.equal(response.body.data.isReel, false)
  assert.deepEqual((await send("GET", "/posts/reels", viewer.id)).body.data, [])
})

test("reels use post interactions and regular video posts stay out of the Reels feed", async () => {
  const author = await createUser("reel_author")
  const viewer = await createUser("reel_viewer")
  await createPost(author.id)
  const video = new FormData()
  video.append("video", new File([new Uint8Array([0, 0, 0, 12, 102, 116, 121, 112, 105, 115, 111, 109])], "reel.mp4", { type: "video/mp4" }))
  const created = await send("POST", "/posts/reels", author.id, video)
  assert.equal(created.status, 201)
  assert.ok(created.body.data.videoUrl)
  assert.equal(created.body.data.isReel, true)
  const id = created.body.data.id
  const regular = await send("POST", "/posts/videos", author.id, video)
  assert.equal(regular.status, 201)
  assert.ok(regular.body.data.videoUrl)
  assert.equal(regular.body.data.isReel, false)

  assert.equal((await send("GET", "/posts", viewer.id)).body.data.length, 0)
  const discovered = (await send("GET", "/posts/discover", viewer.id)).body.data
  assert.equal(discovered.length, 3)
  assert.ok(discovered.some((post: { id: string }) => post.id === regular.body.data.id))
  assert.deepEqual((await send("GET", "/posts/reels", viewer.id)).body.data.map((post: { id: string }) => post.id), [id])
  assert.equal((await send("GET", "/posts/reels?tab=friends", viewer.id)).body.data.length, 0)
  assert.equal((await send("GET", "/users/reel_author/posts?media=reels", viewer.id)).body.data.length, 1)
  assert.equal((await send("GET", "/users/reel_author/posts", viewer.id)).body.data.length, 3)
  await send("POST", `/users/${author.id}/follow`, viewer.id)
  assert.equal((await send("GET", "/posts/reels?tab=friends", viewer.id)).body.data[0].followingAuthor, true)
  assert.equal((await send("PUT", `/posts/${id}/saved`, viewer.id)).status, 204)
  assert.equal((await send("GET", "/posts/saved", viewer.id)).body.data[0].videoUrl, created.body.data.videoUrl)
  assert.equal((await send("DELETE", `/posts/${id}`, author.id)).status, 204)
})

test("reels reject disguised videos and followers and recommendations use real accounts", async () => {
  const author = await createUser("reel_author")
  const viewer = await createUser("reel_viewer")
  const video = new FormData()
  video.append("video", new File(["not a video"], "fake.mp4", { type: "video/mp4" }))
  assert.equal((await send("POST", "/posts/reels", author.id, video)).status, 415)
  assert.deepEqual((await send("GET", "/users/recommendations", viewer.id)).body.data.map((user: { id: string }) => user.id), [author.id])
  await send("POST", `/users/${author.id}/follow`, viewer.id)
  assert.deepEqual((await send("GET", "/users/recommendations", viewer.id)).body.data, [])
  assert.equal((await send("GET", "/users/reel_author/followers", viewer.id)).body.data[0].id, viewer.id)
  assert.equal((await send("GET", "/users/reel_viewer/following", viewer.id)).body.data[0].id, author.id)
})
