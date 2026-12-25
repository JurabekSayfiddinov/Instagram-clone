import assert from "node:assert/strict"
import { after, beforeEach, test } from "node:test"
import { prisma } from "../src/config/prisma.js"
import { cleanDatabase, createPost, createUser, send, stop } from "./helpers.js"

beforeEach(cleanDatabase)
after(stop)

test("[R-028] includes only the session user's posts and posts of accounts they follow", async () => {
  const viewer = await createUser("feed_viewer")
  const first = await createUser("feed_first")
  const second = await createUser("feed_second")
  const follower = await createUser("feed_follower")
  const stranger = await createUser("feed_stranger")
  await prisma.follow.createMany({
    data: [
      { followerId: viewer.id, followingId: first.id },
      { followerId: viewer.id, followingId: second.id },
      { followerId: follower.id, followingId: viewer.id },
    ],
  })

  const ownPost = await createPost(viewer.id)
  const firstPost = await createPost(first.id)
  const secondPost = await createPost(second.id)
  await createPost(follower.id)
  await createPost(stranger.id)
  await prisma.like.create({ data: { userId: viewer.id, postId: firstPost.id } })
  await prisma.comment.create({ data: { userId: second.id, postId: firstPost.id, content: "Comment" } })

  const response = await send("GET", `/posts?userId=${stranger.id}`, viewer.id)
  assert.equal(response.status, 200)
  const posts = response.body.data
  assert.equal(posts.length, 3)
  assert.deepEqual(new Set(posts.map((post: { id: string }) => post.id)), new Set([ownPost.id, firstPost.id, secondPost.id]))
  const likedPost = posts.find((post: { id: string }) => post.id === firstPost.id)
  assert.deepEqual(likedPost.author, { id: first.id, username: first.username, fullName: null, avatarUrl: null })
  assert.equal(likedPost.likesCount, 1)
  assert.equal(likedPost.commentsCount, 1)
  assert.equal(likedPost.likedByMe, true)
})

test("[R-028] follow and unfollow change the next feed request", async () => {
  const viewer = await createUser("feed_reader")
  const author = await createUser("feed_author")
  const post = await createPost(author.id)

  const emptyFeed = { data: [], pagination: { page: 1, limit: 20, total: 0, hasMore: false } }
  assert.deepEqual((await send("GET", "/posts", viewer.id)).body, emptyFeed)
  assert.equal((await send("POST", `/users/${author.id}/follow`, viewer.id)).status, 201)
  const feed = await send("GET", "/posts", viewer.id)
  assert.equal(feed.status, 200)
  assert.equal(feed.body.data[0].id, post.id)
  assert.equal((await send("DELETE", `/users/${author.id}/follow`, viewer.id)).status, 204)
  assert.deepEqual((await send("GET", "/posts", viewer.id)).body, emptyFeed)
})

test("[R-028][R-029] guards the feed and returns ordered pages of the filtered set", async () => {
  const viewer = await createUser("feed_page_reader")
  const author = await createUser("feed_page_author")
  const stranger = await createUser("feed_page_stranger")
  await send("POST", `/users/${author.id}/follow`, viewer.id)

  const older = await createPost(viewer.id)
  const first = await createPost(viewer.id)
  const second = await createPost(author.id)
  const newest = await createPost(author.id)
  const excluded = await createPost(stranger.id)
  await prisma.post.update({ where: { id: older.id }, data: { createdAt: new Date(0) } })
  await prisma.post.updateMany({
    where: { id: { in: [first.id, second.id] } },
    data: { createdAt: new Date(1000) },
  })
  await prisma.post.update({ where: { id: newest.id }, data: { createdAt: new Date(2000) } })
  await prisma.post.update({ where: { id: excluded.id }, data: { createdAt: new Date(3000) } })
  const [higherId, lowerId] = [first.id, second.id].sort().reverse()

  assert.equal((await send("GET", "/posts")).status, 401)
  for (const query of ["page=0", "page=1.5", "page=invalid", "limit=51", "limit=0", "limit=1.5"]) {
    assert.equal((await send("GET", `/posts?${query}`, viewer.id)).status, 400)
  }

  const defaultPage = await send("GET", "/posts", viewer.id)
  assert.equal(defaultPage.status, 200)
  assert.deepEqual(defaultPage.body.pagination, { page: 1, limit: 20, total: 4, hasMore: false })

  const maxLimit = await send("GET", "/posts?limit=50", viewer.id)
  assert.equal(maxLimit.status, 200)
  assert.deepEqual(maxLimit.body.pagination, { page: 1, limit: 50, total: 4, hasMore: false })

  const pageOne = await send("GET", "/posts?limit=2", viewer.id)
  assert.equal(pageOne.status, 200)
  assert.deepEqual(pageOne.body.data.map((post: { id: string }) => post.id), [newest.id, higherId])
  assert.deepEqual(pageOne.body.pagination, { page: 1, limit: 2, total: 4, hasMore: true })

  const pageTwo = await send("GET", "/posts?page=2&limit=2", viewer.id)
  assert.equal(pageTwo.status, 200)
  assert.deepEqual(pageTwo.body.data.map((post: { id: string }) => post.id), [lowerId, older.id])
  assert.deepEqual(pageTwo.body.pagination, { page: 2, limit: 2, total: 4, hasMore: false })
  assert.deepEqual((await send("GET", "/posts?page=2&limit=2", viewer.id)).body, pageTwo.body)

  const outOfRange = await send("GET", "/posts?page=3&limit=2", viewer.id)
  assert.equal(outOfRange.status, 200)
  assert.deepEqual(outOfRange.body, { data: [], pagination: { page: 3, limit: 2, total: 4, hasMore: false } })
})
