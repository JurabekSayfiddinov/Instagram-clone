"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useAuth } from "@/context/AuthProvider"
import { FeedNavigation } from "@/components/feed/Feed"
import Avatar from "@/components/posts/Avatar"
import PostThumbnail from "@/components/posts/PostThumbnail"
import { api } from "@/lib/api"
import type { Author, Post } from "@/types/post"

type InboxItem = {
  createdAt: string
  sender: Author
  post: Pick<Post, "id" | "caption" | "imageUrl" | "videoUrl"> & { isReel: boolean }
}

export default function MessagesPage() {
  const { user } = useAuth()
  if (!user) return null
  return <>
    <FeedNavigation user={user} active="messages" />
    <Inbox key={user.id} />
  </>
}

function Inbox() {
  const [items, setItems] = useState<InboxItem[] | null>(null)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const request = new AbortController()
    void api.get<{ data: InboxItem[] }>("/shares/inbox", { signal: request.signal }).then(({ data }) => {
      if (!request.signal.aborted) setItems(data.data)
    }).catch(() => {
      if (!request.signal.aborted) setError(true)
    })
    return () => request.abort()
  }, [attempt])

  return <main className="min-h-dvh px-4 py-7 pb-20 md:ml-[72px]">
    <section className="mx-auto max-w-2xl">
      <h1 className="mb-6 text-2xl font-semibold">Полученные публикации</h1>
      {error ? <p role="alert">Не удалось загрузить публикации. <button type="button" onClick={() => { setError(false); setAttempt((value) => value + 1) }} className="underline">Повторить</button></p>
        : !items ? <p role="status">Загрузка…</p> : !items.length && <p className="text-white/65">Вам пока ничего не отправили.</p>}
      <ul className="grid gap-3">{items?.map(({ sender, post, createdAt }) => <li key={sender.id + ":" + post.id} className="rounded-xl border border-white/10 bg-[#161d25] p-3">
        <Link href={post.isReel ? "/reels?v=" + post.id : "/posts/" + post.id} className="flex items-center gap-3">
          <span className="relative size-14 shrink-0 overflow-hidden rounded-md bg-white/10"><PostThumbnail post={post} /></span>
          <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{post.caption?.split("\n")[0] || (post.isReel ? "Reel" : "Публикация")}</span><span className="text-sm text-white/65">От {sender.username}</span></span>
          <span className="hidden shrink-0 sm:block"><Avatar author={sender} /></span>
          <time dateTime={createdAt} className="shrink-0 text-xs text-white/65">{new Date(createdAt).toLocaleDateString("ru-RU")}</time>
        </Link>
      </li>)}</ul>
    </section>
  </main>
}
