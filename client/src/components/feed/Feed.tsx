"use client"

import { useEffect, useState, type CSSProperties } from "react"
import Link from "next/link"
import { MessageCircle, Plus } from "lucide-react"
import { useAuth } from "@/context/AuthProvider"
import { api } from "@/lib/api"
import type { Post } from "@/types/post"
import Avatar from "@/components/posts/Avatar"
import PostCard from "@/components/posts/PostCard"
import { NotificationsLink } from "@/components/AppNav"
import styles from "./Feed.module.css"

type FeedPage = {
  data: Post[]
  pagination: { page: number; limit: number; total: number; hasMore: boolean }
}


export default function Feed() {
  const { user } = useAuth()
  const [version, setVersion] = useState(0)
  if (!user) return null

  const profileHref = `/${encodeURIComponent(user.username)}`
  const reload = () => setVersion((current) => current + 1)

  return (
    <div className="min-h-dvh bg-[#0c1014] text-[#f5f5f5] md:bg-[#0c1014] md:text-[#f5f5f5]">
      {/* Mobile header */}
      <header className="grid h-14 grid-cols-[1fr_auto_1fr] items-center border-b border-[#262626] px-4 md:hidden">
        <Link href="/" className={`${styles.wordmark} text-[24px]`}>Moments</Link>
        <div />
        <div className="flex items-center justify-end gap-1">
          <NotificationsLink />
          <Link href="/direct" aria-label="Сообщения" className="grid size-10 place-items-center">
            <MessageCircle size={24} />
          </Link>
          <Link href="/posts/new" aria-label="Создать" className="grid size-10 place-items-center">
            <Plus size={26} />
          </Link>
        </div>
      </header>


      {/* Main content */}
      <main className="md:px-6 md:pt-10 md:pb-10">
        <div className="mx-auto max-w-[980px] xl:grid xl:grid-cols-[minmax(0,612px)_minmax(0,280px)] xl:gap-14">
          <section aria-label="Лента" className="mx-auto w-full min-w-0 max-w-[470px]">
            {/* Feed posts */}
            <FeedPosts key={`${user.id}:${version}`} viewerId={user.id} onReload={reload} />
          </section>
          <aside aria-label="Текущий аккаунт" className="hidden min-w-0 pt-3 xl:block">
            <Link href={profileHref} className="flex items-center gap-3">
              <span className={styles.accountAvatar}><Avatar author={user} /></span>
              <span className="min-w-0 text-sm leading-5">
                <span className="block truncate font-semibold">{user.username}</span>
                {user.fullName && <span className="block truncate text-[#737373]">{user.fullName}</span>}
              </span>
            </Link>
          </aside>
        </div>
      </main>
    </div>
  )
}


function FeedPosts({ viewerId, onReload }: { viewerId: string; onReload: () => void }) {
  const [feed, setFeed] = useState<FeedPage | null>(null)
  const [error, setError] = useState("")
  const [loadingMore, setLoadingMore] = useState(false)

  useEffect(() => {
    const controller = new AbortController()

    async function loadFeed() {
      try {
        const { data } = await api.get<FeedPage>("/posts", { signal: controller.signal })
        if (!controller.signal.aborted) setFeed(data)
      } catch {
        if (!controller.signal.aborted) setError("Не удалось загрузить ленту.")
      }
    }

    void loadFeed()
    return () => controller.abort()
  }, [])

  const handleLoadMore = async () => {
    if (!feed?.pagination.hasMore || loadingMore) return

    setError("")
    setLoadingMore(true)
    try {
      const { page, limit } = feed.pagination
      const { data } = await api.get<FeedPage>("/posts", { params: { page: page + 1, limit } })
      setFeed((current) => {
        if (!current) return data
        const seen = new Set(current.data.map((post) => post.id))
        return { ...data, data: [...current.data, ...data.data.filter((post) => !seen.has(post.id))] }
      })
    } catch {
      setError("Не удалось загрузить следующие публикации.")
    } finally {
      setLoadingMore(false)
    }
  }

  const handlePostChange = (changed: Post) => {
    setFeed((current) => current && {
      ...current,
      data: current.data.map((post) => post.id === changed.id ? changed : post),
    })
  }

  if (!feed && !error) return <p role="status" className="p-8 text-center">Загрузка ленты…</p>

  return (
    <>
      {feed && feed.data.length === 0 && (
        <div className="grid justify-items-center gap-4 px-4 py-16 text-center">
          <p>В ленте пока нет публикаций.</p>
          <Link href="/search" className="font-semibold text-[#85a1ff] md:text-[#85a1ff]">Найти пользователей</Link>
        </div>
      )}
      {!!feed?.data.length && (
        <ul className="grid gap-3 md:gap-4">
          {feed.data.map((post) => (
            <li key={post.id} className={styles.post} style={{
              "--feed-likes": JSON.stringify(post.likesCount.toLocaleString("en-US")),
              "--feed-comments": JSON.stringify(post.commentsCount.toLocaleString("en-US")),
              "--feed-author": JSON.stringify(post.author.username),
            } as CSSProperties}>
              <PostCard post={post} currentUserId={viewerId} onChange={handlePostChange} onDelete={onReload} />
            </li>
          ))}
        </ul>
      )}
      {error && <p role="alert" className="px-4 pt-5 text-center text-sm">{error}</p>}
      {(error || feed?.pagination.hasMore) && (
        <div className="p-4">
          <button type="button" disabled={loadingMore} onClick={feed ? handleLoadMore : onReload} className="mx-auto block min-h-10 rounded-lg border border-[#363636] px-4 text-sm font-semibold disabled:opacity-60 md:border-[#262626]">
            {loadingMore ? "Загрузка…" : error ? "Повторить" : "Загрузить ещё"}
          </button>
        </div>
      )}
    </>
  )
}
