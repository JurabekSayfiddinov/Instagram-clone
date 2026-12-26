"use client"

import { isAxiosError } from "axios"
import { Eye, Radio } from "lucide-react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Suspense, useCallback, useEffect, useRef, useState } from "react"
import { FeedNavigation } from "@/components/feed/Feed"
import LiveHost from "@/components/live/LiveHost"
import LiveViewer from "@/components/live/LiveViewer"
import { releaseCamera } from "@/components/live/live-connection"
import Avatar from "@/components/posts/Avatar"
import { useAuth } from "@/context/AuthProvider"
import { api } from "@/lib/api"
import { usePreferences } from "@/context/PreferencesProvider"
import type { MessageKey } from "@/lib/interface-messages"
import { useLiveBroadcasts, type Broadcast } from "@/components/live/useLiveBroadcasts"

interface HostedLive {
  id: string
  stream: MediaStream
}

export default function LivePage() {
  const { user } = useAuth()
  const { t } = usePreferences()
  if (!user) return null

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <FeedNavigation user={user} active="live" />
      <main className="mx-auto max-w-6xl px-4 py-7 pb-24 md:pl-24">
        <header className="mb-6 flex items-center gap-3">
          <Link href="/" className="rounded-lg border border-stroke px-3 py-2 text-sm md:hidden">{t("home")}</Link>
          <h1 className="text-2xl font-semibold">{t("live")}</h1>
        </header>
        <Suspense fallback={<p role="status">{t("loading")}</p>}><LiveRoom key={user.id} userId={user.id} /></Suspense>
      </main>
    </div>
  )
}

function LiveRoom({ userId }: { userId: string }) {
  const hosting = useRef<HostedLive | null>(null)
  const lifetime = useRef<AbortController | null>(null)
  const [live, setLive] = useState<HostedLive | null>(null)
  const { t } = usePreferences()
  const router = useRouter()
  const selected = useSearchParams().get("watch")
  const { items, error: listError } = useLiveBroadcasts(userId, !live)
  const watching = items?.find(({ id }) => id === selected)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<MessageKey | "">("")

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
        setError("cameraHttps")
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
        const message = reason.response?.status === 409 ? "liveExisting" : "liveStartError"
        setError(message)
      } else {
        setError("cameraError")
      }
    } finally {
      if (!signal.aborted) setPending(false)
    }
  }

  const end = useCallback((message: MessageKey | "" = "") => {
    const current = hosting.current
    if (!current) return
    releaseCamera(current.stream)
    hosting.current = null
    setLive(null)
    setError(message)
    if (!message) void api.delete("/live/" + current.id).catch(() => {})
  }, [])

  if (live) return <LiveHost id={live.id} stream={live.stream} onClose={end} />
  if (watching) return <LiveViewer id={watching.id} username={watching.host.username} key={watching.id} onClose={() => router.replace("/live")} />

  return (
    <>
      <button type="button" disabled={pending} onClick={start} className="mb-4 flex items-center gap-2 rounded-lg bg-rose-700 px-4 py-2 font-semibold text-white disabled:opacity-50">
        <Radio size={20} />{t(pending ? "cameraConnecting" : "startLive")}
      </button>
      {error && <p role="alert" className="mb-4 text-sm text-rose-500">{t(error)}</p>}
      {selected && items && !watching && <p role="status" className="mb-4 text-sm text-muted">{t("liveMissing")}</p>}
      <BroadcastList items={items} error={listError} disabled={pending} onWatch={(item) => router.push("/live?watch=" + encodeURIComponent(item.id))} />
    </>
  )
}

function BroadcastList({ items, error, disabled, onWatch }: { items: Broadcast[] | null; error: boolean; disabled: boolean; onWatch: (show: Broadcast) => void }) {
  const { t } = usePreferences()
  return (
    <section className="rounded-xl border border-stroke bg-panel p-4">
      <h2 className="mb-3 font-semibold">{t("onAir")}</h2>
      {error && <p role="status" className="text-sm text-rose-300">{t("liveListError")}</p>}
      {!items && !error && <p role="status" className="text-sm text-muted">{t("loading")}</p>}
      {items?.length === 0 && !error && <p className="text-sm text-muted">{t("noLive")}</p>}
      <ul className="divide-y divide-stroke">
        {items?.map((item) => (
          <li key={item.id} className="flex items-center gap-3 py-3">
            <div className="shrink-0"><Avatar author={item.host} /></div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{item.host.username}</p>
              <p aria-label={`${t("liveViewers")}: ${item.viewersCount}`} className="flex items-center gap-1.5 text-xs text-muted tabular-nums">
                <Eye size={14} aria-hidden="true" />{item.viewersCount}
              </p>
            </div>
            <button type="button" disabled={disabled} onClick={() => onWatch(item)} className="rounded-lg bg-surface px-3 py-2 text-sm disabled:opacity-50">{t("watch")}</button>
          </li>
        ))}
      </ul>
    </section>
  )
}
