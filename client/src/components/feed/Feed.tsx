"use client"

import { useEffect, useState, type ReactNode } from "react"
import Link from "next/link"
import { ChartNoAxesColumnIncreasing, Heart, House, Images, Menu, Plus, Radio, Search, Send, SquarePlay, SquarePlus, UserRound } from "lucide-react"
import { useAuth } from "@/context/AuthProvider"
import { api } from "@/lib/api"
import type { Author, Post } from "@/types/post"
import LogoutButton from "@/components/LogoutButton"
import Avatar from "@/components/posts/Avatar"
import FeedCard from "./FeedCard"
import Recommendations from "./Recommendations"
import MomentStrip from "./MomentStrip"
import SwipeToCreate from "./SwipeToCreate"
import styles from "./Feed.module.css"

type FeedPage = {
  data: Post[]
  pagination: { page: number; limit: number; total: number; hasMore: boolean }
}

const navLink = "grid size-11 shrink-0 place-items-center rounded-lg hover:bg-white/10"
const placeholders = ["first", "second", "third", "fourth", "fifth", "sixth"]

export default function Feed({ view = "feed" }: { view?: "feed" | "search" | "background" }) {
  const { user } = useAuth()
  const [version, setVersion] = useState(0)
  if (!user) return null

  const profileHref = `/${encodeURIComponent(user.username)}`
  const reload = () => setVersion((current) => current + 1)
  const isFeed = view === "feed"
  const Content = isFeed ? "main" : "div"
  const Container = isFeed ? SwipeToCreate : "div"

  return (
    <Container>
    <div className="min-h-dvh bg-[#0c1014] text-[#f5f5f5]">
      {isFeed && (
          <header className="sticky top-0 z-10 grid h-15 grid-cols-[88px_1fr_88px] items-center bg-[#0c1014] px-2 md:hidden">
            <div className="flex">
              <Link href="/create?mode=post" aria-label="Создать публикацию" className={navLink}><Plus size={28} /></Link>
              <Link href="/live" aria-label="Прямой эфир" className={navLink}><Radio size={22} /></Link>
            </div>
            <Link href="/" className={`${styles.wordmark} justify-self-center text-[29px]`}>Moments</Link>
            <Link href="/notifications" aria-label="Уведомления" className={navLink + " justify-self-end"}><Heart size={25} /></Link>
          </header>
      )}
      <FeedNavigation user={user} active={view === "background" ? undefined : view} />
      <Content inert={!isFeed} className="pb-[calc(3.5rem+env(safe-area-inset-bottom))] md:ml-[72px] md:px-6 md:pt-5 md:pb-10">
        <div className={styles.layout}>
          <div className="min-w-0">
            {isFeed && <MomentStrip key={user.id} viewerId={user.id} />}
            {isFeed && <div className="mb-5 px-4 pt-5 lg:hidden"><Recommendations viewerId={user.id} onFollow={reload} /></div>}
            <section aria-label="Лента" className="mx-auto w-full min-w-0 md:max-w-[470px]">
              <FeedPosts key={`${user.id}:${version}`} viewerId={user.id} active={isFeed} onReload={reload} />
              {isFeed && <div className="p-4 md:hidden"><LogoutButton /></div>}
            </section>
          </div>
          <AccountAside user={user} profileHref={profileHref} onFollow={reload} />
        </div>
      </Content>
    </div>
    </Container>
  )
}

export function FeedNavigation({ user, active, showMobile = true }: { user: Author; active?: "feed" | "search" | "profile" | "reels" | "insights" | "notifications" | "live"; showMobile?: boolean }) {
  const profileHref = `/${encodeURIComponent(user.username)}`

  return (
    <>
      <nav aria-label="Основная навигация" className={`${styles.rail} fixed inset-x-0 bottom-0 z-10 min-h-13 items-center justify-around border-t border-[#26292e] bg-[#0c1014] pb-[env(safe-area-inset-bottom)] md:inset-y-0 md:right-auto md:flex md:w-[72px] md:flex-col md:justify-start md:gap-3 md:border-0 md:pt-7 md:pb-6 ${showMobile ? "flex" : "hidden"}`}>
        <Link href="/" aria-label="Moments" className={`${navLink} hidden md:grid`}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="2.5" y="2.5" width="19" height="19" rx="5" stroke="currentColor" strokeWidth="2" />
            <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="2" />
            <circle cx="17.5" cy="6.5" r="1.2" fill="currentColor" />
          </svg>
        </Link>
        <Link href="/" aria-current={active === "feed" ? "page" : undefined} aria-label="Главная" className={navLink}>
          <House size={26} className={active === "feed" ? "fill-current [&>path:first-child]:fill-[#0c1014]" : undefined} />
        <span data-rail-label>Главная</span></Link>
        <Link href="/reels" aria-label="Reels" aria-current={active === "reels" ? "page" : undefined} className={navLink}><SquarePlay size={24} /><span data-rail-label>Reels</span></Link>
        <UnavailableIcon label="Сообщения"><Send size={24} /></UnavailableIcon>
        <Link href="/search" aria-label="Поиск" aria-current={active === "search" ? "page" : undefined} className={`${navLink} aria-[current=page]:bg-white/10`}><Search size={25} /><span data-rail-label>Поиск</span></Link>
        <Link href="/notifications" aria-label="Уведомления" aria-current={active === "notifications" ? "page" : undefined} className={navLink + " hidden md:grid aria-[current=page]:bg-white/10"}>
          <Heart size={24} /><span data-rail-label>Уведомления</span>
        </Link>
        <Link href="/insights" aria-label="Статистика" aria-current={active === "insights" ? "page" : undefined} className={navLink + " hidden md:grid"}>
          <span className="grid size-6 place-items-center rounded-md border-2 border-current"><ChartNoAxesColumnIncreasing size={15} /></span>
          <span data-rail-label>Статистика</span>
        </Link>
        <Link href={profileHref} aria-label="Профиль" aria-current={active === "profile" ? "page" : undefined} className={`${navLink} aria-[current=page]:[&>span]:ring-1 aria-[current=page]:[&>span]:ring-white`}>
          <span className={`${styles.accountAvatar} grid size-7 place-items-center overflow-hidden rounded-full [&>*]:size-7 [&>*]:text-xs`}><Avatar author={user} /></span>
        <span data-rail-label>Профиль</span></Link>
        <Link href="/posts/new" aria-label="Публикация" className={navLink + " mt-auto hidden md:grid"}><Images size={24} /><span data-rail-label>Публикация</span></Link>
        <Link href="/live" aria-label="Прямой эфир" aria-current={active === "live" ? "page" : undefined} className={navLink + " hidden md:grid aria-[current=page]:bg-white/10"}>
          <Radio size={24} /><span data-rail-label>Прямой эфир</span>
        </Link>
        <AccountMenu />
      </nav>
      <button type="button" disabled aria-label="Сообщения" className="fixed right-5 bottom-5 z-10 hidden h-14 items-center gap-3 rounded-full border border-[#323438] bg-[#212328] px-4 text-base font-bold md:flex">
        <Send size={23} />
        Сообщения
        <span aria-hidden="true" className="ml-3 flex -space-x-1">
          {placeholders.slice(0, 3).map((item) => <span key={item} className={styles.messageAvatar}><UserRound size={16} /></span>)}
        </span>
      </button>
    </>
  )
}

function UnavailableIcon({ label, className = "", children }: { label: string; className?: string; children: ReactNode }) {
  return <button type="button" disabled aria-label={label} className={`grid size-11 shrink-0 place-items-center ${className}`}>{children}<span data-rail-label>{label}</span></button>
}

function AccountAside({ user, profileHref, onFollow }: { user: Author; profileHref: string; onFollow: () => void }) {
  return (
    <aside aria-label="Текущий аккаунт и рекомендации" className="hidden min-w-0 pt-3 lg:block">
      <div className="flex items-center justify-between gap-2">
        <Link href={profileHref} className="flex min-w-0 items-center gap-3">
          <span className={`${styles.accountAvatar} [&>*]:size-11`}><Avatar author={user} /></span>
          <span className="min-w-0 text-sm leading-5">
            <span className="block truncate font-semibold">{user.username}</span>
            {user.fullName && <span className="block truncate text-[#a8a8a8]">{user.fullName}</span>}
          </span>
        </Link>
        <button type="button" disabled className="text-xs font-semibold text-[#8da4ff]">Переключиться</button>
      </div>
      <div className="mt-6"><Recommendations viewerId={user.id} onFollow={onFollow} /></div>
      <p className="mt-10 text-xs text-[#a8a8a8]">© Moments</p>
    </aside>
  )
}

function AccountMenu() {
  return (
    <details className="relative hidden md:block">
      <summary aria-label="Меню аккаунта" className={`${navLink} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
        <Menu size={24} /><span data-rail-label>Ещё</span>
      </summary>
      <div className="absolute bottom-full left-0 z-20 w-max rounded-xl border border-[#30343a] bg-[#212328] p-2 shadow-md">
        <Link href="/posts/new" className="flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm hover:bg-white/10"><SquarePlus size={19} />Создать публикацию</Link>
        <LogoutButton variant="menu" />
      </div>
    </details>
  )
}

function FeedPosts({ viewerId, active, onReload }: { viewerId: string; active: boolean; onReload: () => void }) {
  const [feed, setFeed] = useState<FeedPage | null>(null)
  const [error, setError] = useState("")
  const [loadingMore, setLoadingMore] = useState(false)
  const [discovery, setDiscovery] = useState(false)

  useEffect(() => {
    const controller = new AbortController()

    async function loadFeed() {
      try {
        const { data } = await api.get<FeedPage>("/posts", { signal: controller.signal })
        if (data.data.length === 0) {
          const suggested = await api.get<FeedPage>("/posts/discover", { signal: controller.signal })
          if (controller.signal.aborted) return
          setDiscovery(true)
          setFeed(suggested.data)
        } else if (!controller.signal.aborted) {
          setFeed(data)
        }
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
      const { data } = await api.get<FeedPage>(discovery ? "/posts/discover" : "/posts", { params: { page: page + 1, limit } })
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

  const handlePostChange = (id: string, update: (post: Post) => Post) => {
    setFeed((current) => current && {
      ...current,
      data: current.data.map((post) => post.id === id ? update(post) : post),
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
      {discovery && !!feed?.data.length && <h2 className="mb-4 px-4 text-sm font-semibold md:px-0">Рекомендованные публикации</h2>}
      {!!feed?.data.length && (
        <ul className="grid gap-3 md:gap-5">
          {feed.data.map((post) => (
            <li key={post.id} className="min-w-0">
              <FeedCard post={post} viewerId={viewerId} active={active} onChange={(update) => handlePostChange(post.id, update)} onDelete={onReload} />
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
