"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { ChevronDown, ChevronUp, Ellipsis, MessageCircle, Plus, Send, Volume2, VolumeX } from "lucide-react"
import { FeedNavigation } from "@/components/feed/Feed"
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
    api.get<ReelsPage>("/posts/reels", { params: { tab, limit: 10 }, signal: request.signal }).then(({ data }) => {
      if (!request.signal.aborted) setPage(data)
    }).catch(() => {
      if (!request.signal.aborted) setError("Не удалось загрузить Reels.")
    })
    return () => request.abort()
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
        <Link href="/posts/new?media=reel" aria-label="Создать Reel" className="pointer-events-auto absolute left-4 md:static"><Plus size={26} /></Link>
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
  const media = useRef<HTMLVideoElement>(null)
  const [muted, setMuted] = useState(true)
  const [playing, setPlaying] = useState(false)
  const [following, setFollowing] = useState(post.followingAuthor ?? false)
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState("")
  const profile = `/${encodeURIComponent(post.author.username)}`
  const postHref = `/posts/${post.id}`

  useEffect(() => {
    const video = media.current
    if (!video) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
        void video.play().catch(() => {})
      } else video.pause()
    }, { threshold: [0.6] })
    observer.observe(video)
    return () => {
      observer.disconnect()
      video.pause()
    }
  }, [])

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

  const handleShare = async () => {
    const url = new URL(postHref, window.location.origin).href
    setMessage("")
    try {
      if (navigator.share) await navigator.share({ url })
      else {
        await navigator.clipboard.writeText(url)
        setMessage("Ссылка скопирована.")
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) setMessage(url)
    }
  }

  return (
    <article className="relative h-full w-full min-w-0 bg-[#080a0c] md:aspect-[9/16] md:w-auto md:max-w-[calc(100vw-250px)] md:rounded-xl">
      <video ref={media} className="h-full w-full object-cover md:rounded-xl" src={post.videoUrl ?? undefined} poster={post.imageUrl} muted={muted} playsInline loop preload="metadata" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />
      <button type="button" aria-label={playing ? "Пауза" : "Воспроизвести"} className="absolute inset-0" onClick={() => { if (media.current?.paused) void media.current.play().catch(() => setMessage("Не удалось воспроизвести видео.")); else media.current?.pause() }} />
      <button type="button" aria-label={muted ? "Включить звук" : "Выключить звук"} onClick={() => setMuted(!muted)} className="absolute top-16 right-3 rounded-full bg-black/50 p-2 md:top-3">
        {muted ? <VolumeX size={19} /> : <Volume2 size={19} />}
      </button>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-black/90 to-transparent px-4 pt-16 pb-5 pr-16 text-sm md:rounded-b-xl">
        <div className="flex flex-wrap items-center gap-2">
          <Link href={profile} className="pointer-events-auto flex items-center gap-2 font-bold"><Avatar author={post.author} />{post.author.username}</Link>
          {viewerId !== post.author.id && <button type="button" disabled={pending} onClick={() => void handleFollow()} className="pointer-events-auto rounded-lg border border-white/75 px-3 py-1.5">{following ? "Подписки" : "Подписаться"}</button>}
        </div>
        {post.caption && <p className="mt-3 max-w-full wrap-break-word">{post.caption}</p>}
        {message && <p role="status" className="pointer-events-auto mt-2 max-w-full wrap-break-word">{message}</p>}
      </div>
      <div className="absolute right-2 bottom-5 flex w-11 flex-col items-center gap-2 text-xs md:-right-14">
        <div className={`${styles.like} text-center`}><LikeButton post={post} onChange={(changed) => onChange({ likedByMe: changed.likedByMe, likesCount: changed.likesCount })} />{post.likesCount.toLocaleString("ru-RU")}</div>
        <Link href={postHref} aria-label="Комментарии" className="grid justify-items-center gap-1 py-2"><MessageCircle size={25} />{post.commentsCount.toLocaleString("ru-RU")}</Link>
        <button type="button" aria-label="Поделиться Reel" onClick={() => void handleShare()} className="grid size-10 place-items-center"><Send size={24} /></button>
        <RepostButton post={post} onChange={onChange} />
        <SavePostButton postId={post.id} saved={post.savedByMe} onChange={(savedByMe) => onChange({ savedByMe })} />
        <Link href={postHref} aria-label="Открыть публикацию" className="grid size-10 place-items-center"><Ellipsis size={24} /></Link>
      </div>
    </article>
  )
}
