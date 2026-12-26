"use client"

import { useEffect, useState, type FormEvent } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { ArrowLeft, Search, X } from "lucide-react"
import { api } from "@/lib/api"
import { useAuth } from "@/context/AuthProvider"
import { FeedNavigation } from "@/components/feed/Feed"
import Avatar from "@/components/posts/Avatar"
import PostThumbnail from "@/components/posts/PostThumbnail"
import type { Author, Post } from "@/types/post"

type Recent = { key: string; label: string; user?: Author }
type VideoPage = { data: Post[]; pagination: { page: number; hasMore: boolean } }

export default function SearchUsers() {
  const { user } = useAuth()
  if (!user) return null
  return <>
    <FeedNavigation user={user} active="search" />
    <SearchPanel key={user.id} viewerId={user.id} />
  </>
}

function SearchPanel({ viewerId }: { viewerId: string }) {
  const params = useSearchParams()
  const input = params.get("q") ?? ""
  const query = input.trim()
  const [searching, setSearching] = useState(params.has("q"))
  const [recent, setRecent] = useState<Recent[]>([])
  const [result, setResult] = useState<{ query: string; users?: Author[] } | null>(null)
  const storageKey = "moments.recent-searches." + viewerId

  useEffect(() => {
    if (!query || query.length > 100) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get<{ data: Author[] }>("/users/search", {
          params: { q: query }, signal: controller.signal,
        })
        if (!controller.signal.aborted) setResult({ query, users: data.data })
      } catch {
        if (!controller.signal.aborted) setResult({ query })
      }
    }, 250)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [query])

  function updateQuery(value: string) {
    const url = value ? "/search?q=" + encodeURIComponent(value) : "/search"
    window.history.replaceState(null, "", url)
  }

  function loadRecent() {
    try {
      const entries = JSON.parse(localStorage.getItem(storageKey) ?? "[]")
      if (Array.isArray(entries)) setRecent(entries)
    } catch {}
  }

  function saveRecent(entries: Recent[]) {
    setRecent(entries)
    try { localStorage.setItem(storageKey, JSON.stringify(entries)) } catch {}
  }

  function remember(entry: Recent) {
    saveRecent([entry, ...recent.filter((item) => item.key !== entry.key)].slice(0, 20))
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (query) remember({ key: "query:" + query.toLowerCase(), label: query })
  }

  const users = result?.query === query ? result.users : undefined

  return (
    <main className="min-h-dvh px-4 pt-5 pb-20 text-white md:ml-[72px] md:px-8">
      <form role="search" onSubmit={submit} className="mx-auto flex max-w-3xl items-center gap-3">
        {searching && <button type="button" aria-label="Назад к видео" onClick={() => { updateQuery(""); setSearching(false) }} className="grid size-10 shrink-0 place-items-center rounded-xl hover:bg-white/10"><ArrowLeft size={23} /></button>}
        <label className="flex h-11 flex-1 items-center gap-3 rounded-xl border border-white/10 bg-[#20262e] px-4 focus-within:border-[#8da4ff]">
          <Search size={20} className="shrink-0 text-white/65" />
          <input type="text" aria-label="Поиск" placeholder="Поиск" value={input} maxLength={100} onFocus={() => { loadRecent(); setSearching(true) }} onChange={(event) => updateQuery(event.target.value)} className="min-w-0 flex-1 outline-none" />
          {input && <button type="button" aria-label="Очистить запрос" onClick={() => updateQuery("")}><X size={18} /></button>}
        </label>
      </form>
      {!searching ? <PopularVideos /> : <section className="mx-auto mt-6 max-w-3xl rounded-xl bg-[#12171d] px-4 py-3" aria-live="polite">
        {!query && <>
          <header className="flex items-center justify-between py-2">
            <h1 className="font-semibold">Недавнее</h1>
            {!!recent.length && <button type="button" className="text-sm font-semibold text-[#aabaff] hover:underline" onClick={() => saveRecent([])}>Очистить всё</button>}
          </header>
          {!recent.length && <p className="py-6 text-sm text-white/65">Нет недавних запросов.</p>}
          <ul>{recent.map((item) => <li key={item.key} className="flex items-center gap-3 border-b border-white/5 last:border-0">
            {item.user ? <UserLink user={item.user} /> : <button type="button" onClick={() => updateQuery(item.label)} className="flex min-h-14 min-w-0 flex-1 items-center gap-3 text-left"><span className="grid size-10 shrink-0 place-items-center rounded-full bg-white/10"><Search size={18} /></span><span className="truncate">{item.label}</span></button>}
            <button type="button" aria-label={"Удалить из недавних: " + item.label} className="grid size-10 shrink-0 place-items-center rounded-lg text-white/60 hover:bg-white/10" onClick={() => saveRecent(recent.filter((entry) => entry.key !== item.key))}><X size={18} /></button>
          </li>)}</ul>
        </>}
        {query && result?.query !== query && <p role="status" className="p-3 text-white/65">Поиск…</p>}
        {query && result?.query === query && !users && <p role="alert" className="p-3">Не удалось выполнить поиск.</p>}
        {query && !users?.length && users && <p className="p-3 text-white/65">Ничего не найдено.</p>}
        {query && !!users?.length && <ul>{users.map((el) => <li key={el.id}><UserLink user={el} onClick={() => remember({ key: "user:" + el.id, label: el.username, user: el })} /></li>)}</ul>}
      </section>}
    </main>
  )
}

function UserLink({ user, onClick }: { user: Author; onClick?: () => void }) {
  return <Link href={"/" + encodeURIComponent(user.username)} onClick={onClick} prefetch={false} className="flex min-h-15 min-w-0 flex-1 items-center gap-3 rounded-md px-2 hover:bg-white/5">
    <span className="shrink-0 [&>*]:size-11"><Avatar author={user} /></span>
    <span className="min-w-0"><strong className="block truncate">{user.username}</strong>{user.fullName && <span className="block truncate text-sm text-white/65">{user.fullName}</span>}</span>
  </Link>
}

function PopularVideos() {
  const [result, setResult] = useState<VideoPage | null>(null)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    void api.get<VideoPage>("/posts/discover", { params: { tab: "popular", limit: 24 }, signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) setResult(data)
    }).catch(() => {
      if (!controller.signal.aborted) setError(true)
    })
    return () => controller.abort()
  }, [attempt])

  return <section className="mx-auto mt-6 max-w-[1280px]" aria-label="Популярные видео">
    {error ? <div role="alert" className="p-4 text-center">Не удалось загрузить видео. <button type="button" className="underline" onClick={() => { setError(false); setAttempt((value) => value + 1) }}>Повторить</button></div>
      : !result ? <p role="status" className="p-4 text-center">Загрузка видео…</p>
      : !result.data.length ? <p className="p-4 text-center">Пока нет видео.</p>
      : <ul className="grid grid-cols-3 gap-1 lg:grid-cols-4">{result.data.map((post) => <li key={post.id}>
        <Link href={"/reels?v=" + post.id} prefetch={false} className="relative block aspect-[3/4] overflow-hidden rounded-md bg-[#232a32]"><PostThumbnail post={post} /></Link>
      </li>)}</ul>}
  </section>
}
