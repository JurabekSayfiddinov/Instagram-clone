"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { isAxiosError } from "axios"
import { ChevronDown, ChevronUp, Ellipsis, Plus } from "lucide-react"
import { FeedNavigation } from "@/components/feed/Feed"
import PostComments from "@/components/posts/PostComments"
import PostVideo from "@/components/posts/PostVideo"
import SharePost from "@/components/posts/SharePost"
import Avatar from "@/components/posts/Avatar"
import LikeButton from "@/components/posts/LikeButton"
import RepostButton from "@/components/posts/RepostButton"
import SavePostButton from "@/components/posts/SavePostButton"
import { useAuth } from "@/context/AuthProvider"
import { api } from "@/lib/api"
import type { Post } from "@/types/post"
import styles from "@/components/feed/Feed.module.css"

interface ReelsPage {
  data: Post[]
  pagination: { page: number; hasMore: boolean }
}

export default function ReelsFeed() {
  const { user } = useAuth()
  const tab = useSearchParams().get("tab") === "friends" ? "friends" : "all"
  if (!user) return null

  return (
    <div className="min-h-dvh bg-[#0c1014] text-white">
      <FeedNavigation user={user} active="reels" />
      <ReelsList key={`${user.id}:${tab}`} tab={tab} viewerId={user.id} />
    </div>
  )
}

function ReelsList({ tab, viewerId }: { tab: string; viewerId: string }) {
  const list = useRef<HTMLUListElement>(null)
  const [page, setPage] = useState<ReelsPage | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    const request = new AbortController()
    let retry: ReturnType<typeof setTimeout> | undefined
    const load = async (canRetry: boolean) => {
      try {
        const { data } = await api.get<ReelsPage>("/posts/reels", {
          params: { tab, limit: 10 },
          signal: request.signal,
        })
        if (!request.signal.aborted) setPage(data)
      } catch (reason) {
        if (request.signal.aborted) return
        const status = isAxiosError(reason) ? reason.response?.status : undefined
        if (canRetry && (status === undefined || status >= 500)) {
          retry = setTimeout(() => void load(false), 700)
          return
        }
        setError(status === 401 ? "Войдите снова, чтобы посмотреть Reels." : "Не удалось загрузить Reels.")
      }
    }
    void load(true)
    return () => {
      request.abort()
      clearTimeout(retry)
    }
  }, [tab, attempt])

  const handleMore = async () => {
    if (!page?.pagination.hasMore || pending) return
    setPending(true)
    setError("")
    try {
      const { data } = await api.get<ReelsPage>("/posts/reels", { params: { page: page.pagination.page + 1, limit: 10, tab } })
      setPage({ ...data, data: [...page.data, ...data.data.filter((item) => !page.data.some((reel) => reel.id === item.id))] })
    } catch {
      setError("Не удалось загрузить следующие Reels.")
    } finally {
      setPending(false)
    }
  }

  const handleScroll = () => {
    const panel = list.current
    if (panel && panel.scrollHeight - panel.scrollTop < panel.clientHeight * 2.5 && !error) void handleMore()
  }

  const update = (id: string, change: Partial<Post>) => {
    setPage((current) => current && { ...current, data: current.data.map((item) => item.id === id ? { ...item, ...change } : item) })
  }

  return (
    <main className="relative md:ml-[72px]">
      <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex min-h-14 items-center justify-center gap-4 bg-linear-to-b from-black/45 to-transparent px-4 md:justify-start md:bg-none md:px-6">
        <Link href="/create?mode=reel" aria-label="Создать Reel" className="pointer-events-auto absolute left-4 md:hidden"><Plus size={26} /></Link>
        <Link href="/posts/new?media=reel" aria-label="Создать Reel" className="pointer-events-auto hidden md:block"><Plus size={26} /></Link>
        <Link href="/reels" aria-current={tab === "all" ? "page" : undefined} className="pointer-events-auto font-bold text-white/60 aria-[current=page]:text-white">Reels</Link>
        <Link href="/reels?tab=friends" aria-current={tab === "friends" ? "page" : undefined} className="pointer-events-auto font-bold text-white/60 aria-[current=page]:text-white">Друзья</Link>
      </header>
      <ul ref={list} onScroll={handleScroll} className="h-[calc(100dvh-3.25rem-env(safe-area-inset-bottom))] snap-y snap-mandatory overflow-y-auto [scrollbar-width:none] md:h-dvh">
        {page?.data.map((post) => (
          <li key={post.id} className="grid h-full snap-start items-center justify-items-center md:px-16 md:py-6">
            <Reel post={post} viewerId={viewerId} onChange={(change) => update(post.id, change)} />
          </li>
        ))}
        {!page && !error && <li className="grid h-full place-items-center" role="status">Загрузка Reels…</li>}
        {page?.data.length === 0 && <li className="grid h-full place-items-center"><p>Пока нет Reels.</p></li>}
        {error && <li className="grid min-h-32 place-items-center px-4 py-20"><div><p role="alert">{error}</p><button type="button" onClick={() => { setError(""); if (page) void handleMore(); else setAttempt((current) => current + 1) }} className="mt-2 rounded-lg border px-3 py-2">Повторить</button></div></li>}
      </ul>
      {!!page?.data.length && <div className="fixed right-4 top-1/2 hidden -translate-y-1/2 flex-col gap-3 md:flex">
        <button type="button" aria-label="Предыдущий Reel" onClick={() => list.current?.scrollBy({ top: -list.current.clientHeight, behavior: "smooth" })} className="rounded-full bg-white/10 p-2 hover:bg-white/20"><ChevronUp /></button>
        <button type="button" aria-label="Следующий Reel" onClick={() => list.current?.scrollBy({ top: list.current.clientHeight, behavior: "smooth" })} className="rounded-full bg-white/10 p-2 hover:bg-white/20"><ChevronDown /></button>
      </div>}
    </main>
  )
}

function Reel({ post, onChange, viewerId }: { post: Post; onChange: (change: Partial<Post>) => void; viewerId: string }) {
  const [commentsOpen, setCommentsOpen] = useState(false)
  const [following, setFollowing] = useState(post.followingAuthor ?? false)
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState("")
  const profile = `/${encodeURIComponent(post.author.username)}`
  const postHref = `/posts/${post.id}`

  const handleFollow = async () => {
    setPending(true)
    setMessage("")
    try {
      if (following) await api.delete(`/users/${post.author.id}/follow`)
      else await api.post(`/users/${post.author.id}/follow`)
      setFollowing(!following)
    } catch {
      setMessage("Не удалось обновить подписку.")
    } finally {
      setPending(false)
    }
  }

  return (
    <article className="relative h-full w-full min-w-0 bg-[#080a0c] md:aspect-[9/16] md:w-auto md:max-w-[calc(100vw-250px)] md:rounded-xl">
      {post.videoUrl && <PostVideo src={post.videoUrl} poster={post.imageUrl} active={!commentsOpen} className="block h-full w-full object-cover md:rounded-xl" />}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-black/90 to-transparent px-4 pt-16 pb-5 pr-16 text-sm md:rounded-b-xl xl:right-full xl:left-auto xl:mr-6 xl:w-[min(26vw,280px)] xl:bg-none xl:p-0">
        <div className="flex flex-wrap items-center gap-2">
          <Link href={profile} className="pointer-events-auto flex items-center gap-2 font-bold"><Avatar author={post.author} />{post.author.username}</Link>
          {viewerId !== post.author.id && <button type="button" disabled={pending} onClick={() => void handleFollow()} className="pointer-events-auto rounded-lg border border-white/75 px-3 py-1.5">{following ? "Подписки" : "Подписаться"}</button>}
        </div>
        {post.caption && <p className="mt-3 max-w-full wrap-break-word">{post.caption}</p>}
        {message && <p role="status" className="pointer-events-auto mt-2 max-w-full wrap-break-word">{message}</p>}
      </div>
      <div className="absolute right-2 bottom-5 flex w-11 flex-col items-center gap-2 text-xs md:-right-14">
        <div className={`${styles.like} text-center`}><LikeButton post={post} onChange={(changed) => onChange({ likedByMe: changed.likedByMe, likesCount: changed.likesCount })} />{post.likesCount.toLocaleString("ru-RU")}</div>
        <PostComments post={post} viewerId={viewerId} vertical onOpenChange={setCommentsOpen} onCountChange={(change) => onChange({ commentsCount: post.commentsCount + change })} />
        <RepostButton post={post} onChange={onChange} />
        <SharePost href={postHref} label="Поделиться Reel" />
        <SavePostButton postId={post.id} saved={post.savedByMe} onChange={(savedByMe) => onChange({ savedByMe })} />
        <Link href={postHref} aria-label="Открыть публикацию" className="grid size-10 place-items-center"><Ellipsis size={24} /></Link>
      </div>
    </article>
  )
}
