"use client"

import { isAxiosError } from "axios"
import { Radio } from "lucide-react"
import Link from "next/link"
import { useCallback, useEffect, useRef, useState } from "react"
import { FeedNavigation } from "@/components/feed/Feed"
import LiveHost from "@/components/live/LiveHost"
import LiveViewer from "@/components/live/LiveViewer"
import { releaseCamera } from "@/components/live/live-connection"
import Avatar from "@/components/posts/Avatar"
import { useAuth } from "@/context/AuthProvider"
import { api } from "@/lib/api"
import type { Author } from "@/types/post"

interface Broadcast {
  id: string
  host: Author
  viewersCount: number
}

interface HostedLive {
  id: string
  stream: MediaStream
}

export default function LivePage() {
  const { user } = useAuth()
  if (!user) return null

  return (
    <div className="min-h-dvh bg-[#0c1014] text-white">
      <FeedNavigation user={user} active="live" />
      <main className="mx-auto max-w-4xl px-4 py-7 pb-24 md:pl-24">
        <header className="mb-6 flex items-center gap-3">
          <Link href="/" className="rounded-lg border border-white/15 px-3 py-2 text-sm md:hidden">Главная</Link>
          <h1 className="text-2xl font-semibold">Прямой эфир</h1>
        </header>
        <LiveRoom key={user.id} userId={user.id} />
      </main>
    </div>
  )
}

function LiveRoom({ userId }: { userId: string }) {
  const hosting = useRef<HostedLive | null>(null)
  const lifetime = useRef<AbortController | null>(null)
  const [live, setLive] = useState<HostedLive | null>(null)
  const [watching, setWatching] = useState<Broadcast | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    const request = new AbortController()
    lifetime.current = request
    const end = () => {
      request.abort()
      const current = hosting.current
      if (current) {
        hosting.current = null
        releaseCamera(current.stream)
        void api.delete("/live/" + current.id).catch(() => {})
      }
    }
    window.addEventListener("pagehide", end)
    return () => {
      window.removeEventListener("pagehide", end)
      end()
    }
  }, [])

  const start = async () => {
    if (pending || !lifetime.current) return
    const { signal } = lifetime.current
    setPending(true)
    setError("")
    let stream: MediaStream | undefined
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof RTCPeerConnection === "undefined") {
        setError("Для доступа к камере откройте эфир через HTTPS или localhost.")
        return
      }
      stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 960 }, frameRate: { ideal: 24 } }, audio: true })
      if (signal.aborted) { releaseCamera(stream); return }
      const { data } = await api.post<{ data: { id: string } }>("/live")
      if (signal.aborted) {
        releaseCamera(stream)
        void api.delete("/live/" + data.data.id).catch(() => {})
        return
      }
      hosting.current = { id: data.data.id, stream }
      setLive(hosting.current)
    } catch (reason) {
      if (stream) releaseCamera(stream)
      if (signal.aborted) return
      if (isAxiosError(reason)) {
        const message = reason.response?.status === 409 ? "У вас уже есть активный эфир." : "Не удалось начать эфир."
        setError(message)
      } else {
        setError("Камера или микрофон недоступны. Проверьте устройства и разрешения браузера.")
      }
    } finally {
      if (!signal.aborted) setPending(false)
    }
  }

  const end = useCallback((message = "") => {
    const current = hosting.current
    if (!current) return
    releaseCamera(current.stream)
    hosting.current = null
    setLive(null)
    setError(message)
    if (!message) void api.delete("/live/" + current.id).catch(() => {})
  }, [])

  if (live) return <LiveHost id={live.id} stream={live.stream} onClose={end} />
  if (watching) return <LiveViewer id={watching.id} username={watching.host.username} onClose={() => setWatching(null)} />

  return (
    <>
      <button type="button" disabled={pending} onClick={start} className="mb-4 flex items-center gap-2 rounded-lg bg-rose-700 px-4 py-2 font-semibold disabled:opacity-50">
        <Radio size={20} />{pending ? "Подключение камеры…" : "Начать эфир"}
      </button>
      {error && <p role="alert" className="mb-4 text-sm text-rose-300">{error}</p>}
      <BroadcastList userId={userId} disabled={pending} onWatch={setWatching} />
    </>
  )
}

function BroadcastList({ userId, disabled, onWatch }: { userId: string; disabled: boolean; onWatch: (show: Broadcast) => void }) {
  const [items, setItems] = useState<Broadcast[] | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    const request = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    const update = async () => {
      try {
        const { data } = await api.get<{ data: Broadcast[] }>("/live", { signal: request.signal })
        if (request.signal.aborted) return
        setItems(data.data.filter(({ host }) => host.id !== userId))
        setError(false)
      } catch {
        if (!request.signal.aborted) setError(true)
      } finally {
        if (!request.signal.aborted) timer = setTimeout(() => void update(), 4_000)
      }
    }
    void update()
    return () => { request.abort(); clearTimeout(timer) }
  }, [userId])

  return (
    <section className="rounded-xl border border-white/10 bg-[#191e21] p-4">
      <h2 className="mb-3 font-semibold">Сейчас в эфире</h2>
      {error && <p role="status" className="text-sm text-rose-300">Не удалось обновить список эфиров.</p>}
      {!items && !error && <p role="status" className="text-sm text-white/70">Загрузка…</p>}
      {items?.length === 0 && !error && <p className="text-sm text-white/70">Сейчас нет активных эфиров.</p>}
      <ul className="divide-y divide-white/10">
        {items?.map((item) => (
          <li key={item.id} className="flex items-center gap-3 py-3">
            <div className="shrink-0"><Avatar author={item.host} /></div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{item.host.username}</p>
              <p className="text-xs text-white/70">Зрители · {item.viewersCount}</p>
            </div>
            <button type="button" disabled={disabled} onClick={() => onWatch(item)} className="rounded-lg bg-white/10 px-3 py-2 text-sm disabled:opacity-50">Смотреть</button>
          </li>
        ))}
      </ul>
    </section>
  )
}
