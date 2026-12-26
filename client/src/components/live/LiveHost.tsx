"use client"

import { isAxiosError } from "axios"
import { Eye, Mic, MicOff, Square } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { api } from "@/lib/api"
import { usePreferences } from "@/context/PreferencesProvider"
import type { MessageKey } from "@/lib/interface-messages"
import { gatherDescription, getLiveIceServers } from "./live-connection"
import LiveChat from "./LiveChat"

interface ViewerOffer {
  id: string
  offer: string
}

export default function LiveHost({ id, stream, onClose }: { id: string; stream: MediaStream; onClose: (reason?: "liveMissing") => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const { t } = usePreferences()
  const [viewers, setViewers] = useState(0)
  const [error, setError] = useState<MessageKey | "">("")
  const [muted, setMuted] = useState(false)

  useEffect(() => {
    if (video.current) video.current.srcObject = stream
    const request = new AbortController()
    const peers = new Map<string, RTCPeerConnection>()
    let iceServers: RTCIceServer[] | undefined
    let timer: ReturnType<typeof setTimeout>
    const path = "/live/" + id

    const connectViewer = async ({ id: viewerId, offer }: ViewerOffer) => {
      const peer = new RTCPeerConnection({ iceServers })
      peers.set(viewerId, peer)
      try {
        await peer.setRemoteDescription({ type: "offer", sdp: offer })
        stream.getTracks().forEach((track) => peer.addTrack(track, stream))
        const sdp = await gatherDescription(peer, await peer.createAnswer())
        if (peers.get(viewerId) === peer) {
          await api.put(path + "/viewers/" + viewerId, { sdp }, { signal: request.signal })
        }
      } catch {
        peer.close()
        if (peers.get(viewerId) === peer) peers.delete(viewerId)
      }
    }

    const updateViewers = async () => {
      try {
        const { data } = await api.post<{ data: ViewerOffer[] }>(path + "/host", {}, { signal: request.signal, timeout: 5_000 })
        if (request.signal.aborted) return
        const ids = new Set(data.data.map(({ id }) => id))
        if (ids.size && !iceServers) iceServers = await getLiveIceServers(request.signal)
        if (request.signal.aborted) return
        for (const [viewerId, peer] of peers) {
          if (!ids.has(viewerId)) {
            peer.close()
            peers.delete(viewerId)
          }
        }
        for (const viewer of data.data) {
          if (!peers.has(viewer.id)) void connectViewer(viewer)
        }
        setError("")
        setViewers([...peers.values()].filter((peer) => peer.connectionState === "connected").length)
      } catch (reason) {
        if (request.signal.aborted) return
        if (isAxiosError(reason) && reason.response?.status === 404) {
          request.abort()
          onClose("liveMissing")
          return
        }
        setError("liveReconnect")
      } finally {
        if (!request.signal.aborted) timer = setTimeout(() => void updateViewers(), 1_200)
      }
    }

    void updateViewers()
    return () => {
      request.abort()
      clearTimeout(timer)
      peers.forEach((peer) => peer.close())
    }
  }, [id, onClose, stream])

  const toggleMicrophone = () => {
    stream.getAudioTracks().forEach((track) => { track.enabled = muted })
    setMuted(!muted)
  }

  return (
    <section className="grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_minmax(250px,32%)]">
      <div className="overflow-hidden rounded-2xl border border-stroke bg-panel text-foreground">
        <div className="relative bg-black">
          <video ref={video} aria-label={t("hostCamera")} autoPlay playsInline muted className="aspect-[4/3] max-h-[68dvh] w-full object-contain sm:aspect-video" />
          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between gap-3 bg-linear-to-b from-black/65 to-transparent p-3 sm:p-4">
            <span className="inline-flex items-center gap-2 rounded-full bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-white" />{t("onAir")}
            </span>
            <span aria-label={`${t("liveViewers")}: ${viewers}`} className="inline-flex min-w-12 items-center justify-center gap-1.5 rounded-full bg-black/65 px-2.5 py-1.5 text-sm font-semibold text-white tabular-nums">
              <Eye size={16} aria-hidden="true" />{viewers}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 p-3">
          <button type="button" onClick={toggleMicrophone} className="inline-flex min-h-10 items-center gap-2 rounded-full bg-surface px-3 text-sm font-medium hover:bg-interaction">
            {muted ? <MicOff size={17} aria-hidden="true" /> : <Mic size={17} aria-hidden="true" />}
            {t(muted ? "micOn" : "micOff")}
          </button>
          <button type="button" onClick={() => onClose()} className="inline-flex min-h-10 items-center gap-2 rounded-full bg-rose-700 px-3 text-sm font-semibold text-white hover:bg-rose-800">
            <Square size={14} aria-hidden="true" />{t("endLive")}
          </button>
        </div>
        {error && <p role="alert" className="px-3 pb-3 text-sm text-rose-500">{t(error)}</p>}
      </div>
      <LiveChat key={id} id={id} />
    </section>
  )
}
