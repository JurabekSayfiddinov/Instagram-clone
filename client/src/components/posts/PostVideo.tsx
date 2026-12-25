"use client"

import { Play, Volume2, VolumeX } from "lucide-react"
import { useEffect, useRef, useState } from "react"

export default function PostVideo({ src, poster, className, active = true }: {
  src: string
  poster: string
  className?: string
  active?: boolean
}) {
  const media = useRef<HTMLVideoElement>(null)
  const [muted, setMuted] = useState(true)
  const [playing, setPlaying] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const video = media.current
    if (!video) return

    let visible = false
    const syncPlayback = () => {
      if (active && visible && !document.hidden) {
        void video.play().catch(() => {})
      } else {
        video.pause()
      }
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= 0.6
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
    if (video.paused) void video.play().catch(() => setFailed(true))
    else video.pause()
  }

  return (
    <div className="relative h-full w-full">
      <video ref={media} src={src} poster={poster} muted={muted} loop playsInline preload="metadata" className={className}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onError={() => setFailed(true)} />
      <button type="button" aria-label={playing ? "Пауза" : "Воспроизвести"} onClick={handlePlayback} className="absolute inset-0 grid place-items-center">
        {!playing && !failed && <Play size={34} className="rounded-full bg-black/60 p-2" />}
      </button>
      <button type="button" aria-label={muted ? "Включить звук" : "Выключить звук"} onClick={() => setMuted(!muted)} className="absolute right-3 top-16 grid size-9 place-items-center rounded-full bg-black/65 md:top-3">
        {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
      </button>
      {failed && <p role="status" className="pointer-events-none absolute inset-x-2 bottom-24 z-10 rounded-lg bg-black/80 p-2 text-center text-sm">Не удалось воспроизвести видео.</p>}
    </div>
  )
}
