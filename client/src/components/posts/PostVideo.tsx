"use client"

import { Play, Volume2, VolumeX } from "lucide-react"
import Link from "next/link"
import { useEffect, useRef, useState } from "react"

export default function PostVideo({ src, poster, className, active = true, reelHref, startAt = 0, soundClass }: {
  src: string
  poster: string
  className?: string
  active?: boolean
  reelHref?: string
  startAt?: number
  soundClass?: string
}) {
  const media = useRef<HTMLVideoElement>(null)
  const pausedByUser = useRef(false)
  const [muted, setMuted] = useState(true)
  const [playing, setPlaying] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const video = media.current
    if (!video) return

    let visible = false
    const syncPlayback = () => {
      if (active && visible && !document.hidden && !pausedByUser.current) {
        void video.play().catch(() => {})
      } else {
        video.pause()
      }
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= 0.6
      if (!entry.isIntersecting) pausedByUser.current = false
      syncPlayback()
    }, { threshold: 0.6 })
    observer.observe(video)
    document.addEventListener("visibilitychange", syncPlayback)
    return () => {
      observer.disconnect()
      document.removeEventListener("visibilitychange", syncPlayback)
      video.pause()
    }
  }, [active, src])

  const handlePlayback = () => {
    const video = media.current
    if (!video) return
    pausedByUser.current = !video.paused
    if (video.paused) void video.play().catch(() => {})
    else video.pause()
  }

  return (
    <div className="relative h-full w-full">
      <video ref={media} src={src} poster={poster} muted={muted} loop playsInline preload="none" className={className}
        onLoadedMetadata={(event) => {
          const video = event.currentTarget
          if (startAt > 0 && (video.duration === Infinity || startAt < video.duration)) video.currentTime = startAt
        }}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onError={() => setFailed(true)} />
      {reelHref ? (
        <Link href={reelHref} aria-label="Открыть видео в Reels" prefetch={false} className="absolute inset-0 grid place-items-center" onClick={() => {
          const time = media.current?.currentTime
          if (time && Number.isFinite(time)) sessionStorage.setItem(reelHref, String(time))
        }} />
      ) : <button type="button" aria-label={playing ? "Пауза" : "Воспроизвести"} onClick={handlePlayback} className="absolute inset-0 grid place-items-center">
        {!playing && !failed && <Play size={34} className="rounded-full bg-black/60 p-2" />}
      </button>}
      <button type="button" aria-label={muted ? "Включить звук" : "Выключить звук"} onClick={() => setMuted(!muted)} className={`absolute right-3 grid size-9 place-items-center rounded-full bg-black/65 ${soundClass ?? "top-16 md:top-3"}`}>
        {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
      </button>
      {failed && <p role="status" className="pointer-events-none absolute inset-x-2 bottom-24 z-10 rounded-lg bg-black/80 p-2 text-center text-sm">Не удалось воспроизвести видео.</p>}
    </div>
  )
}
