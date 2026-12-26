"use client"

import { useEffect, useState, type CSSProperties } from "react"
import Link from "next/link"
import { Ellipsis, Heart, House, Menu, MessageCircle, Plus, Search, SquarePlus } from "lucide-react"
import { useAuth } from "@/context/AuthProvider"
import { api } from "@/lib/api"
import type { Post } from "@/types/post"
import LogoutButton from "@/components/LogoutButton"
import Avatar from "@/components/posts/Avatar"
import PostCard from "@/components/posts/PostCard"
import StoriesBar from "@/components/stories/StoriesBar"
import styles from "./Feed.module.css"

type FeedPage = {
  data: Post[]
  pagination: { page: number; limit: number; total: number; hasMore: boolean }
}

const navLink = "flex min-h-11 items-center justify-center gap-4 rounded-lg px-2 hover:bg-black/5 md:px-3 xl:justify-start"

export default function Feed() {
  const { user } = useAuth()
  const [version, setVersion] = useState(0)
  if (!user) return null

  const profileHref = `/${encodeURIComponent(user.username)}`
  const reload = () => setVersion((current) => current + 1)

  return (
    <div className="min-h-dvh bg-[#0e1116] text-[#f5f5f5] md:bg-white md:text-[#0c1015]">
      {/* Mobile header */}
      <header className="grid h-14 grid-cols-[1fr_auto_1fr] items-center border-b border-[#26292e] px-4 md:hidden">
        <Link href="/" className={`${styles.wordmark} text-[24px]`}>Moments</Link>
        <div />
        <div className="flex items-center justify-end gap-1">
          <Link href="/direct" aria-label="Сообщения" className="grid size-10 place-items-center">
            <MessageCircle size={24} />
          </Link>
          <Link href="/posts/new" aria-label="Создать" className="grid size-10 place-items-center">
            <Plus size={26} />
          </Link>
        </div>
      </header>

      {/* Desktop sidebar nav */}
      <nav aria-label="Основная навигация" className="fixed inset-x-0 bottom-0 z-10 flex min-h-14 items-center justify-around border-t border-[#26292e] bg-[#0e1116] pb-[env(safe-area-inset-bottom)] md:inset-y-0 md:right-auto md:w-[73px] md:flex-col md:items-stretch md:justify-start md:gap-2 md:border-t-0 md:border-r md:border-[#dbdbdb] md:bg-white md:px-3 md:pt-8 xl:w-[245px]">
        <Link href="/" className={`${styles.wordmark} mb-5 hidden px-3 text-[23px] xl:block`}>Moments</Link>
        <Link href="/" aria-current="page" aria-label="Главная" className={navLink}>
          <House size={24} className="fill-current [&>path]:last:fill-none" /><span className="hidden font-semibold xl:inline">Home</span>
        </Link>
        <Link href="/search" aria-label="Поиск" className={navLink}>
          <Search size={24} /><span className="hidden xl:inline">Search</span>
        </Link>
        <Link href="/direct" aria-label="Сообщения" className={`${navLink} hidden md:flex`}>
          <MessageCircle size={24} /><span className="hidden xl:inline">Messages</span>
        </Link>
        <Link href="/posts/new" aria-label="Создать" className={`${navLink} hidden md:flex`}>
          <SquarePlus size={24} /><span className="hidden xl:inline">Create</span>
        </Link>
        <Link href={profileHref} aria-label="Профиль" className={navLink}>
          <span className={`${styles.accountAvatar} grid size-7 place-items-center overflow-hidden rounded-full [&>*]:size-7 [&>*]:text-xs`}><Avatar author={user} /></span>
          <span className="hidden xl:inline">Profile</span>
        </Link>
        <AccountMenu />
      </nav>

      {/* Main content */}
      <main className="pb-[calc(3.5rem+env(safe-area-inset-bottom))] md:ml-[73px] md:px-6 md:pt-10 md:pb-10 xl:ml-[245px]">
        <div className="mx-auto max-w-[980px] xl:grid xl:grid-cols-[minmax(0,612px)_minmax(0,280px)] xl:gap-14">
          <section aria-label="Лента" className="mx-auto w-full min-w-0 max-w-[470px]">
            {/* Stories */}
            <div className="border-b border-[#26292e] md:border-[#dbdbdb]">
              <StoriesBar />
            </div>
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

function AccountMenu({ mobile = false }: { mobile?: boolean }) {
  return (
    <details className={mobile ? "relative" : "relative mt-auto mb-5 hidden md:block"}>
      <summary aria-label="Меню аккаунта" className={`${navLink} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
          {mobile ? <Ellipsis size={26} /> : <Menu size={23} />}<span className="hidden xl:inline">More</span>
      </summary>
      <div className={`absolute z-20 w-max rounded-xl border p-2 shadow-md ${mobile ? "top-12 right-0 border-[#26292e] bg-[#1a1d29]" : "bottom-full left-0 border-[#dbdbdb] bg-white"}`}>
        <LogoutButton />
      </div>
    </details>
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
          <Link href="/search" className="font-semibold text-[#8da4ff] md:text-[#006dab]">Найти пользователей</Link>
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
          <button type="button" disabled={loadingMore} onClick={feed ? handleLoadMore : onReload} className="mx-auto block min-h-10 rounded-lg border border-[#32383d] px-4 text-sm font-semibold disabled:opacity-60 md:border-[#dbdbdb]">
            {loadingMore ? "Загрузка…" : error ? "Повторить" : "Загрузить ещё"}
          </button>
        </div>
      )}
    </>
  )
}
