"use client"

import { isAxiosError } from "axios"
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
    <section className="space-y-4">
      <h2 className="font-semibold">{username} · {t("live")}</h2>
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_280px]">
        <video ref={video} aria-label={t("live")} muted={muted} playsInline autoPlay className="aspect-video w-full rounded-2xl bg-black object-contain" />
        {!status && <LiveChat key={id} id={id} />}
      </div>
      {status && <p role="status" className="text-sm text-muted">{t(status)}</p>}
      <div className="flex flex-wrap gap-3">
        {!status && <button type="button" onClick={toggleAudio} className="rounded-lg bg-surface px-4 py-2">{t(muted ? "soundOn" : "soundOff")}</button>}
        {status && status !== "liveJoining" && status !== "liveMissing" && (
          <button type="button" onClick={() => { setStatus("liveJoining"); setAttempt((current) => current + 1) }} className="rounded-lg bg-surface px-4 py-2">{t("retry")}</button>
        )}
        <button type="button" onClick={onClose} className="rounded-lg bg-surface px-4 py-2">{t("leaveLive")}</button>
      </div>
    </section>
  )
}
