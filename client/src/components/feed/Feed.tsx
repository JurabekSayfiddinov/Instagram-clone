"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { ChartNoAxesColumnIncreasing, Heart, House, Images, Plus, Radio, Search, Send, SquarePlay, UserRound } from "lucide-react"
import type { MessageKey } from "@/lib/interface-messages"
import { usePreferences } from "@/context/PreferencesProvider"
import LiveFeedStrip from "@/components/live/LiveFeedStrip"
import AccountMenu from "./AccountMenu"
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
  const { t } = usePreferences()
  const [version, setVersion] = useState(0)
  if (!user) return null

  const profileHref = `/${encodeURIComponent(user.username)}`
  const reload = () => setVersion((current) => current + 1)
  const isFeed = view === "feed"
  const Content = isFeed ? "main" : "div"
  const Container = isFeed ? SwipeToCreate : "div"

  return (
    <Container>
    <div className="min-h-dvh bg-background text-foreground">
      {isFeed && (
          <header className="sticky top-0 z-10 grid h-15 grid-cols-[88px_1fr_88px] items-center bg-background px-2 md:hidden">
            <div className="flex">
              <Link href="/create?mode=post" aria-label={t("newPost")} className={navLink}><Plus size={28} /></Link>
              <Link href="/live" aria-label={t("live")} className={navLink}><Radio size={22} /></Link>
            </div>
            <Link href="/" className={`${styles.wordmark} justify-self-center text-[29px]`}>Moments</Link>
            <div className="flex justify-end"><Link href="/notifications" aria-label={t("notifications")} className={navLink}><Heart size={25} /></Link><AccountMenu mobile /></div>
          </header>
      )}
      <FeedNavigation user={user} active={view === "background" ? undefined : view} />
      {isFeed && <Content className="pb-[calc(3.5rem+env(safe-area-inset-bottom))] md:ml-[72px] md:px-6 md:pt-5 md:pb-10">
        <div className={styles.layout}>
          <div className="min-w-0">
            {isFeed && <LiveFeedStrip key={user.id} userId={user.id} />}
            {isFeed && <MomentStrip key={user.id} viewerId={user.id} />}
            {isFeed && <div className="mb-5 px-4 pt-5 lg:hidden"><Recommendations viewerId={user.id} onFollow={reload} /></div>}
            <section aria-label={t("feed")} className="mx-auto w-full min-w-0 md:max-w-[470px]">
              <FeedPosts key={`${user.id}:${version}`} viewerId={user.id} active={isFeed} onReload={reload} />
              {isFeed && <div className="p-4 md:hidden"><LogoutButton /></div>}
            </section>
          </div>
          <AccountAside user={user} profileHref={profileHref} onFollow={reload} />
        </div>
      </Content>}
    </div>
    </Container>
  )
}

export function FeedNavigation({ user, active, showMobile = true }: { user: Author; active?: "feed" | "search" | "profile" | "reels" | "insights" | "notifications" | "live" | "messages"; showMobile?: boolean }) {
  const { t } = usePreferences()
  const profileHref = `/${encodeURIComponent(user.username)}`

  return (
    <>
      <nav aria-label={t("navigation")} className={`${styles.rail} fixed inset-x-0 bottom-0 z-10 min-h-13 items-center justify-around border-t border-stroke bg-background pb-[env(safe-area-inset-bottom)] md:inset-y-0 md:right-auto md:flex md:w-[72px] md:flex-col md:justify-start md:gap-3 md:border-0 md:pt-7 md:pb-6 ${showMobile ? "flex" : "hidden"}`}>
        <Link href="/" aria-label="Moments" className={`${navLink} hidden md:grid`}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="2.5" y="2.5" width="19" height="19" rx="5" stroke="currentColor" strokeWidth="2" />
            <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="2" />
            <circle cx="17.5" cy="6.5" r="1.2" fill="currentColor" />
          </svg>
        </Link>
        <Link href="/" aria-current={active === "feed" ? "page" : undefined} aria-label={t("home")} className={navLink}>
          <House size={26} className={active === "feed" ? "fill-current [&>path:first-child]:fill-background" : undefined} />
        <span data-rail-label>{t("home")}</span></Link>
        <Link href="/reels" aria-label="Reels" aria-current={active === "reels" ? "page" : undefined} className={navLink}><SquarePlay size={24} /><span data-rail-label>Reels</span></Link>
        <Link href="/direct" aria-label={t("directs")} aria-current={active === "messages" ? "page" : undefined} className={navLink}><Send size={24} /><span data-rail-label>{t("directs")}</span></Link>
        <Link href="/search" aria-label={t("search")} aria-current={active === "search" ? "page" : undefined} className={`${navLink} aria-[current=page]:bg-white/10`}><Search size={25} /><span data-rail-label>{t("search")}</span></Link>
        <Link href="/notifications" aria-label={t("notifications")} aria-current={active === "notifications" ? "page" : undefined} className={navLink + " hidden md:grid aria-[current=page]:bg-white/10"}>
          <Heart size={24} /><span data-rail-label>{t("notifications")}</span>
        </Link>
        <Link href="/insights" aria-label={t("insights")} aria-current={active === "insights" ? "page" : undefined} className={navLink + " hidden md:grid"}>
          <span className="grid size-6 place-items-center rounded-md border-2 border-current"><ChartNoAxesColumnIncreasing size={15} /></span>
          <span data-rail-label>{t("insights")}</span>
        </Link>
        <Link href={profileHref} aria-label={t("profile")} aria-current={active === "profile" ? "page" : undefined} className={`${navLink} aria-[current=page]:[&>span]:ring-1 aria-[current=page]:[&>span]:ring-white`}>
          <span className={`${styles.accountAvatar} grid size-7 place-items-center overflow-hidden rounded-full [&>*]:size-7 [&>*]:text-xs`}><Avatar author={user} /></span>
        <span data-rail-label>{t("profile")}</span></Link>
        <Link href="/posts/new" aria-label={t("post")} className={navLink + " mt-auto hidden md:grid"}><Images size={24} /><span data-rail-label>{t("post")}</span></Link>
        <Link href="/live" aria-label={t("live")} aria-current={active === "live" ? "page" : undefined} className={navLink + " hidden md:grid aria-[current=page]:bg-white/10"}>
          <Radio size={24} /><span data-rail-label>{t("live")}</span>
        </Link>
        <AccountMenu />
      </nav>
      {active !== "messages" && <Link href="/direct" aria-label={t("directs")} className="fixed right-5 bottom-5 z-10 hidden h-14 items-center gap-3 rounded-full border border-stroke bg-panel px-4 text-base font-bold md:flex">
        <Send size={23} />
        {t("directs")}
        <span aria-hidden="true" className="ml-3 flex -space-x-1">
          {placeholders.slice(0, 3).map((item) => <span key={item} className={styles.messageAvatar}><UserRound size={16} /></span>)}
        </span>
      </Link>}
    </>
  )
}

function AccountAside({ user, profileHref, onFollow }: { user: Author; profileHref: string; onFollow: () => void }) {
  const { t } = usePreferences()
  return (
    <aside aria-label={t("accountAndSuggestions")} className="hidden min-w-0 pt-3 lg:block">
      <div className="flex items-center justify-between gap-2">
        <Link href={profileHref} className="flex min-w-0 items-center gap-3">
          <span className={`${styles.accountAvatar} [&>*]:size-11`}><Avatar author={user} /></span>
          <span className="min-w-0 text-sm leading-5">
            <span className="block truncate font-semibold">{user.username}</span>
            {user.fullName && <span className="block truncate text-muted">{user.fullName}</span>}
          </span>
        </Link>
        <button type="button" disabled className="text-xs font-semibold text-accent">{t("switchAccount")}</button>
      </div>
      <div className="mt-6"><Recommendations viewerId={user.id} onFollow={onFollow} /></div>
      <p className="mt-10 text-xs text-muted">© Moments</p>
    </aside>
  )
}

function FeedPosts({ viewerId, active, onReload }: { viewerId: string; active: boolean; onReload: () => void }) {
  const { t } = usePreferences()
  const [feed, setFeed] = useState<FeedPage | null>(null)
  const [error, setError] = useState<MessageKey | "">("")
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
        if (!controller.signal.aborted) setError("feedError")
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
      setError("morePostsError")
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

  if (!feed && !error) return <p role="status" className="p-8 text-center">{t("feedLoading")}</p>

  return (
    <>
      {feed && feed.data.length === 0 && (
        <div className="grid justify-items-center gap-4 px-4 py-16 text-center">
          <p>{t("emptyFeed")}</p>
          <Link href="/search" className="font-semibold text-accent md:text-[#006dab]">{t("findUsers")}</Link>
        </div>
      )}
      {discovery && !!feed?.data.length && <h2 className="mb-4 px-4 text-sm font-semibold md:px-0">{t("suggested")}</h2>}
      {!!feed?.data.length && (
        <ul className="grid gap-3 md:gap-5">
          {feed.data.map((post) => (
            <li key={post.id} className="min-w-0">
              <FeedCard post={post} viewerId={viewerId} active={active} onChange={(update) => handlePostChange(post.id, update)} onDelete={onReload} />
            </li>
          ))}
        </ul>
      )}
      {error && <p role="alert" className="px-4 pt-5 text-center text-sm">{t(error)}</p>}
      {(error || feed?.pagination.hasMore) && (
        <div className="p-4">
          <button type="button" disabled={loadingMore} onClick={feed ? handleLoadMore : onReload} className="mx-auto block min-h-10 rounded-lg border border-stroke px-4 text-sm font-semibold disabled:opacity-60 md:border-[#dbdbdb]">
            {t(loadingMore ? "loading" : error ? "retry" : "loadMore")}
          </button>
        </div>
      )}
    </>
  )
}
