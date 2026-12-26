"use client"

import { isAxiosError } from "axios"
import { Volume2, VolumeX, X } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { api } from "@/lib/api"
import { usePreferences } from "@/context/PreferencesProvider"
import type { MessageKey } from "@/lib/interface-messages"
import { gatherDescription, getLiveIceServers } from "./live-connection"
import LiveChat from "./LiveChat"

export default function LiveViewer({ id, username, onClose }: { id: string; username: string; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const { t } = usePreferences()
  const [status, setStatus] = useState<MessageKey | "">("liveJoining")
  const [muted, setMuted] = useState(true)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const element = video.current
    const request = new AbortController()
    let peer: RTCPeerConnection | undefined
    let viewerPath = ""
    let timer: ReturnType<typeof setTimeout>
    let deadline: ReturnType<typeof setTimeout>
    const streamPath = "/live/" + id + "/viewers"

    const leave = () => {
      request.abort()
      clearTimeout(timer)
      clearTimeout(deadline)
      peer?.close()
      if (element) element.srcObject = null
      if (viewerPath) {
        void api.delete(viewerPath).catch(() => {})
        viewerPath = ""
      }
    }

    const fail = (message: MessageKey) => {
      if (request.signal.aborted) return
      setStatus(message)
      leave()
    }

    const poll = async () => {
      try {
        const { data } = await api.post<{ data: { answer: string | null } }>(viewerPath, { connected: peer?.connectionState === "connected" }, { signal: request.signal, timeout: 5_000 })
        if (request.signal.aborted) return
        if (data.data.answer && !peer?.remoteDescription) {
          await peer?.setRemoteDescription({ type: "answer", sdp: data.data.answer })
        }
      } catch (reason) {
        if (isAxiosError(reason) && reason.response?.status === 404) fail("liveMissing")
      } finally {
        if (!request.signal.aborted) timer = setTimeout(() => void poll(), 1_200)
      }
    }

    const connect = async () => {
      try {
        const iceServers = await getLiveIceServers(request.signal)
        if (request.signal.aborted) return
        peer = new RTCPeerConnection({ iceServers })
        peer.addTransceiver("video", { direction: "recvonly" })
        peer.addTransceiver("audio", { direction: "recvonly" })
        peer.ontrack = ({ streams }) => {
          if (!element || !streams[0]) return
          element.srcObject = streams[0]
          void element.play().catch(() => {})
        }
        peer.onconnectionstatechange = () => {
          if (peer?.connectionState === "connected") {
            clearTimeout(deadline)
            setStatus("")
          }
          if (peer?.connectionState === "failed") fail("joinError")
          if (peer?.connectionState === "disconnected") {
            clearTimeout(deadline)
            deadline = setTimeout(() => fail("joinError"), 10_000)
          }
        }
        const sdp = await gatherDescription(peer, await peer.createOffer())
        if (request.signal.aborted) return
        const { data } = await api.post<{ data: { id: string } }>(streamPath, { sdp })
        viewerPath = streamPath + "/" + data.data.id
        if (request.signal.aborted) { leave(); return }
        deadline = setTimeout(() => fail("liveTimeout"), 20_000)
        void poll()
      } catch (reason) {
        if (isAxiosError(reason) && reason.response?.status === 409) {
          fail("liveFull")
        } else {
          fail(isAxiosError(reason) && reason.response?.status === 404 ? "liveMissing" : "joinError")
        }
      }
    }

    void connect()
    return leave
  }, [id, attempt])

  const toggleAudio = () => {
    if (video.current) {
      video.current.muted = !muted
      void video.current.play().catch(() => {})
    }
    setMuted(!muted)
  }

  return (
    <section className={`grid items-start gap-4 ${status ? "" : "md:grid-cols-[minmax(0,1fr)_minmax(250px,32%)]"}`}>
      <div className="relative overflow-hidden rounded-2xl border border-stroke bg-black text-white">
        <video ref={video} aria-label={t("live")} muted={muted} playsInline autoPlay className="aspect-[4/3] max-h-[68dvh] w-full object-contain sm:aspect-video" />
        <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-3 bg-linear-to-b from-black/70 to-transparent p-3 sm:p-4">
          <h2 className="flex min-w-0 items-center gap-2.5 text-sm font-semibold">
            {!status && <span className="shrink-0 rounded-full bg-rose-600 px-2.5 py-1.5 text-xs">{t("onAir")}</span>}
            <span className="truncate">{username}</span>
          </h2>
          <button type="button" onClick={onClose} aria-label={t("leaveLive")} className="grid size-10 shrink-0 place-items-center rounded-full bg-black/65 hover:bg-black/90"><X size={20} aria-hidden="true" /></button>
        </div>
        {!status && (
          <button type="button" onClick={toggleAudio} aria-label={t(muted ? "soundOn" : "soundOff")} className="absolute right-3 bottom-3 grid size-10 place-items-center rounded-full bg-black/65 hover:bg-black/90">
            {muted ? <VolumeX size={18} aria-hidden="true" /> : <Volume2 size={18} aria-hidden="true" />}
          </button>
        )}
        {status && (
          <div className="absolute inset-x-4 bottom-5 flex flex-wrap items-center justify-center gap-3 text-center">
            <p role="status" className="text-sm text-white/85">{t(status)}</p>
            {status !== "liveJoining" && status !== "liveMissing" && (
              <button type="button" onClick={() => { setStatus("liveJoining"); setAttempt((current) => current + 1) }} className="rounded-full bg-white/15 px-4 py-2 text-sm hover:bg-white/25">{t("retry")}</button>
            )}
          </div>
        )}
      </div>
      {!status && <LiveChat key={id} id={id} />}
    </section>
  )
}
