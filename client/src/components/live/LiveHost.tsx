"use client"

import { isAxiosError } from "axios"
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
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="rounded-full bg-rose-700 px-3 py-1 text-sm font-semibold text-white">{t("onAir")}</p>
        <p className="rounded-full bg-surface px-3 py-1 text-sm text-foreground">{t("liveViewers")} · {viewers}</p>
      </div>
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_280px]">
        <video ref={video} aria-label={t("hostCamera")} autoPlay playsInline muted className="aspect-video w-full rounded-2xl bg-black object-contain" />
        <LiveChat key={id} id={id} />
      </div>
      {error && <p role="alert" className="text-sm text-rose-500">{t(error)}</p>}
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={toggleMicrophone} className="rounded-lg bg-surface px-4 py-2 text-foreground">{t(muted ? "micOn" : "micOff")}</button>
        <button type="button" onClick={() => onClose()} className="rounded-lg bg-rose-700 px-4 py-2 font-semibold text-white">{t("endLive")}</button>
      </div>
    </section>
  )
}
