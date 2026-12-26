"use client"

import { useEffect, useRef, useState, type FormEvent } from "react"
import { Camera, Columns2, Images, Infinity as InfinityIcon, Radio, RefreshCcw, Settings, Type, Users, WandSparkles, X, Zap, ZapOff } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { usePreferences } from "@/context/PreferencesProvider"
import LiveHost from "@/components/live/LiveHost"
import { releaseCamera } from "@/components/live/live-connection"
import { api } from "@/lib/api"
import { createPost, getErrorMessage } from "@/lib/post-api"
import { recordBoomerang } from "./boomerang"

const modes = [
  { id: "post", label: "Публикация" },
  { id: "story", label: "История" },
  { id: "instant", label: "Instants" },
  { id: "reel", label: "Reels" },
  { id: "live", label: "Прямой эфир" },
] as const

type Mode = (typeof modes)[number]["id"]
type Broadcast = { id: string; stream: MediaStream }
const filters = [
  { label: "Оригинал", value: "none" },
  { label: "Моно", value: "grayscale(1)" },
  { label: "Тёплый", value: "sepia(.4) saturate(1.25)" },
  { label: "Холодный", value: "saturate(.85) hue-rotate(18deg) contrast(1.12)" },
]

function CameraScreen({ initialMode }: { initialMode: Mode }) {
  const { t } = usePreferences()
  const router = useRouter()
  const [mode, setMode] = useState(initialMode)
  const [facing, setFacing] = useState<"user" | "environment">("user")
  const [ready, setReady] = useState(false)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const [recording, setRecording] = useState(false)
  const [settings, setSettings] = useState(false)
  const [storyTool, setStoryTool] = useState<"text" | "collage" | "boomerang" | null>(null)
  const [storyText, setStoryText] = useState("")
  const [collageFirst, setCollageFirst] = useState<string | null>(null)
  const [torch, setTorch] = useState(false)
  const [filter, setFilter] = useState(filters[0].value)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState("")
  const [compose, setCompose] = useState(false)
  const [caption, setCaption] = useState("")
  const [live, setLive] = useState<Broadcast | null>(null)
  const camera = useRef<HTMLVideoElement>(null)
  const picker = useRef<HTMLInputElement>(null)
  const selectedTab = useRef<HTMLButtonElement>(null)
  const captureStream = useRef<MediaStream | null>(null)
  const broadcast = useRef<Broadcast | null>(null)
  const recorder = useRef<MediaRecorder | null>(null)
  const recordingAudio = useRef<MediaStream | null>(null)
  const boomerang = useRef<AbortController | null>(null)
  const mounted = useRef(false)
  const recordingTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const openCamera = !file && !live
  const compact = mode === "instant" || mode === "post"
  const isMoment = mode === "story" || mode === "instant"

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      boomerang.current?.abort()
      clearTimeout(recordingTimer.current)
      if (recorder.current?.state === "recording") recorder.current.stop()
      if (recordingAudio.current) releaseCamera(recordingAudio.current)
      const current = broadcast.current
      if (!current) return
      releaseCamera(current.stream)
      void api.delete("/live/" + current.id).catch(() => {})
      broadcast.current = null
    }
  }, [])

  useEffect(() => {
    if (!openCamera) return
    let cancelled = false
    let stream: MediaStream | undefined
    const connect = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("Camera unavailable")
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing } } })
        if (cancelled) {
          releaseCamera(stream)
          return
        }
        captureStream.current = stream
        if (camera.current) camera.current.srcObject = stream
        setReady(true)
      } catch {
        if (!cancelled) setError("Разрешите доступ к камере или выберите файл.")
      }
    }
    void connect()
    return () => {
      cancelled = true
      if (stream) releaseCamera(stream)
      if (captureStream.current === stream) captureStream.current = null
    }
  }, [facing, openCamera])

  useEffect(() => {
    selectedTab.current?.scrollIntoView({ block: "nearest", inline: "center" })
  }, [mode])

  useEffect(() => {
    if (!file) return
    const url = URL.createObjectURL(file)
    const timer = setTimeout(() => setPreview(url), 0)
    return () => {
      clearTimeout(timer)
      URL.revokeObjectURL(url)
    }
  }, [file])

  const selectFile = (next: File) => {
    const isVideo = next.type === "video/mp4"
    const image = ["image/jpeg", "image/png", "image/webp"].includes(next.type)
    const allowed = mode === "reel" ? isVideo : image || (isVideo && mode !== "instant")
    const limit = isVideo ? 20 : 5
    if (!allowed || next.size > limit * 1024 * 1024) {
      setError(allowed ? `Максимальный размер — ${limit} МиБ.` : mode === "reel" ? "Для Reels выберите MP4." : "Выберите JPEG, PNG, WEBP или MP4.")
      return
    }
    setReady(false)
    setError("")
    setFile(next)
  }

  const resetPreview = () => {
    setFile(null)
    setPreview("")
    setCompose(false)
    setCaption("")
    setError("")
    setReady(false)
  }

  const switchMode = (next: Mode) => {
    if (busy || recording || mode === next) return
    if (file) resetPreview()
    setSettings(false)
    setFiltersOpen(false)
    setFilter("none")
    setStoryTool(null)
    setStoryText("")
    setCollageFirst(null)
    setMode(next)
  }

  const flip = () => {
    setError("")
    setReady(false)
    setTorch(false)
    setFacing(facing === "user" ? "environment" : "user")
  }

  const toggleTorch = async () => {
    const track = captureStream.current?.getVideoTracks()[0]
    const capabilities = track?.getCapabilities() as (MediaTrackCapabilities & { torch?: boolean }) | undefined
    if (!track || !capabilities?.torch) {
      setError("Эта камера не поддерживает вспышку.")
      return
    }
    try {
      const option = { torch: !torch } as MediaTrackConstraintSet
      await track.applyConstraints({ advanced: [option] })
      setTorch(!torch)
      setError("")
    } catch {
      setError("Не удалось переключить вспышку.")
    }
  }

  const takePhoto = () => {
    const frame = camera.current
    if (!frame?.videoWidth) return
    const canvas = document.createElement("canvas")
    const edge = Math.min(frame.videoWidth, frame.videoHeight)
    const width = compact ? edge : frame.videoWidth
    const height = compact ? edge : frame.videoHeight
    const scale = Math.min(1, 1440 / Math.max(width, height))
    canvas.width = Math.round(width * scale)
    canvas.height = Math.round(height * scale)
    const context = canvas.getContext("2d")
    if (!context) return
    context.save()
    context.filter = filter
    if (facing === "user") {
      context.translate(canvas.width, 0)
      context.scale(-1, 1)
    }
    context.drawImage(frame, (frame.videoWidth - width) / 2, (frame.videoHeight - height) / 2, width, height, 0, 0, canvas.width, canvas.height)
    context.restore()

    const finish = () => canvas.toBlob((blob) => {
      if (blob && mounted.current) selectFile(new File([blob], "camera.jpg", { type: "image/jpeg" }))
    }, "image/jpeg", 0.9)

    if (mode === "story" && storyTool === "text" && storyText.trim()) {
      const size = Math.round(canvas.width / 18)
      context.font = `600 ${size}px sans-serif`
      context.textAlign = "center"
      context.strokeStyle = "#111"
      context.lineWidth = Math.max(2, size / 10)
      context.fillStyle = "#fff"
      context.strokeText(storyText.trim(), canvas.width / 2, canvas.height / 2, canvas.width * 0.86)
      context.fillText(storyText.trim(), canvas.width / 2, canvas.height / 2, canvas.width * 0.86)
    }
    if (mode === "story" && storyTool === "collage") {
      if (!collageFirst) {
        setCollageFirst(canvas.toDataURL("image/jpeg", 0.85))
        return
      }
      const first = new window.Image()
      first.onload = () => {
        const half = canvas.width / 2
        context.drawImage(canvas, half / 2, 0, half, canvas.height, half, 0, half, canvas.height)
        context.drawImage(first, first.width / 4, 0, first.width / 2, first.height, 0, 0, half, canvas.height)
        finish()
      }
      first.src = collageFirst
      setCollageFirst(null)
      return
    }
    finish()
  }

  const stopRecording = () => {
    if (recorder.current?.state === "recording") recorder.current.stop()
  }

  const captureBoomerang = async () => {
    const frame = camera.current
    if (!frame?.videoWidth) return
    const request = new AbortController()
    boomerang.current = request
    setBusy(true)
    setError("")
    try {
      const video = await recordBoomerang(frame, filter, facing === "user", request.signal)
      if (!request.signal.aborted) selectFile(video)
    } catch (reason) {
      if (!request.signal.aborted) setError(reason instanceof Error ? reason.message : "Не удалось записать бумеранг.")
    } finally {
      if (!request.signal.aborted) setBusy(false)
    }
  }

  const recordReel = async () => {
    if (recording) { stopRecording(); return }
    const source = captureStream.current
    if (!source || typeof MediaRecorder === "undefined" || !MediaRecorder.isTypeSupported("video/mp4")) {
      setError("Запись MP4 в этом браузере недоступна. Выберите готовое видео.")
      return
    }
    setBusy(true)
    setError("")
    let microphone: MediaStream | undefined
    try {
      microphone = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!mounted.current) { releaseCamera(microphone); return }
      const audio = microphone
      recordingAudio.current = audio
      const chunks: Blob[] = []
      const capture = new MediaRecorder(new MediaStream([...source.getVideoTracks(), ...audio.getTracks()]), { mimeType: "video/mp4", videoBitsPerSecond: 2_000_000 })
      recorder.current = capture
      capture.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data) }
      capture.onstop = () => {
        clearTimeout(recordingTimer.current)
        releaseCamera(audio)
        recordingAudio.current = null
        if (!mounted.current) return
        setRecording(false)
        if (!chunks.length) setError("Видео слишком короткое. Попробуйте ещё раз.")
        else selectFile(new File(chunks, "reel.mp4", { type: "video/mp4" }))
      }
      capture.start()
      setRecording(true)
      recordingTimer.current = setTimeout(stopRecording, 45_000)
    } catch {
      if (microphone) releaseCamera(microphone)
      recordingAudio.current = null
      if (mounted.current) setError("Не удалось начать запись. Проверьте доступ к микрофону.")
    } finally {
      if (mounted.current) setBusy(false)
    }
  }

  const startLive = async () => {
    const video = captureStream.current?.getVideoTracks()[0]
    if (!video) return
    setBusy(true)
    setError("")
    let stream: MediaStream | undefined
    try {
      const audio = await navigator.mediaDevices.getUserMedia({ audio: true })
      stream = new MediaStream([video.clone(), ...audio.getTracks()])
      if (!mounted.current) { releaseCamera(stream); return }
      const { data } = await api.post<{ data: { id: string } }>("/live")
      if (!mounted.current) {
        releaseCamera(stream)
        void api.delete("/live/" + data.data.id).catch(() => {})
        return
      }
      broadcast.current = { id: data.data.id, stream }
      setLive(broadcast.current)
    } catch {
      if (stream) releaseCamera(stream)
      if (mounted.current) setError("Не удалось начать эфир. Проверьте доступ к камере и микрофону.")
    } finally {
      if (mounted.current) setBusy(false)
    }
  }

  const endLive = (message = "") => {
    const current = broadcast.current
    if (!current) return
    releaseCamera(current.stream)
    broadcast.current = null
    setReady(false)
    setLive(null)
    setError(message)
    if (!message) void api.delete("/live/" + current.id).catch(() => {})
  }

  const publish = async (event: FormEvent) => {
    event.preventDefault()
    if (!file || busy) return
    setBusy(true)
    setError("")
    try {
      if (isMoment) {
        const video = file.type.startsWith("video/")
        const payload = new FormData()
        payload.append(video ? "video" : "image", file)
        await api.post("/moments/" + mode + "/" + (video ? "video" : "photo"), payload, { timeout: 60_000 })
        router.replace("/")
        return
      }
      const post = await createPost(file, caption, mode === "reel")
      router.replace("/posts/" + post.id)
    } catch (reason) {
      setError(getErrorMessage(reason))
    } finally {
      if (mounted.current) setBusy(false)
    }
  }

  if (live) return <main className="mx-auto min-h-dvh max-w-6xl bg-background p-4 text-foreground"><LiveHost {...live} onClose={(reason) => endLive(reason === "liveMissing" ? t("liveMissing") : reason)} /></main>

  return (
    <main className="relative mx-auto flex h-dvh max-w-lg flex-col overflow-hidden bg-black px-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-white">
      <header className="z-10 flex min-h-14 shrink-0 items-center justify-between px-4">
        <Link href="/" aria-label="Закрыть камеру" className="grid size-10 place-items-center"><X size={28} /></Link>
        <h1 className="truncate text-base font-semibold">{mode === "instant" ? "Новый моментальный снимок" : mode === "post" ? "Новая публикация" : modes.find(({ id }) => id === mode)?.label}</h1>
        {file && !isMoment && !compose ? (
          <button type="button" onClick={() => setCompose(true)} className="px-1 font-semibold text-accent">Далее</button>
        ) : (
          <button type="button" aria-label="Настройки камеры" aria-expanded={settings} onClick={() => setSettings(!settings)} className="grid size-10 place-items-center"><Settings size={23} /></button>
        )}
      </header>

      <div className={compact ? "relative mx-4 my-auto aspect-square max-h-[52dvh] overflow-hidden rounded-[20%] bg-[#181a1d]" : "relative mx-1 min-h-0 flex-1 overflow-hidden rounded-[24px] bg-[#181a1d]"}>
        {file && preview ? (
          file.type.startsWith("video/") ? <video src={preview} controls playsInline className="h-full w-full object-contain" />
            : <Image src={preview} alt="Предпросмотр снимка" fill unoptimized className="object-cover" />
        ) : <video ref={camera} autoPlay muted playsInline aria-label="Предпросмотр камеры" style={{ filter }} className={`absolute inset-0 h-full w-full object-cover ${facing === "user" ? "-scale-x-100" : ""}`} />}
        {!ready && !file && <div className="pointer-events-none absolute inset-0 grid place-items-center text-white/55"><Camera size={36} /></div>}
        {mode === "story" && !file && (
          <div className="absolute top-1/2 left-3 z-1 grid -translate-y-1/2 gap-2">
            <button type="button" aria-pressed={storyTool === "text"} onClick={() => { setStoryTool(storyTool === "text" ? null : "text"); setCollageFirst(null) }} className="flex items-center gap-2 rounded-lg bg-black/35 px-2 py-2 text-sm aria-pressed:bg-black/75"><Type size={22} />Создать</button>
            <button type="button" aria-pressed={storyTool === "boomerang"} onClick={() => { setStoryTool(storyTool === "boomerang" ? null : "boomerang"); setCollageFirst(null) }} className="flex items-center gap-2 rounded-lg bg-black/35 px-2 py-2 text-sm aria-pressed:bg-black/75"><InfinityIcon size={22} />Бумеранг</button>
            <button type="button" aria-pressed={storyTool === "collage"} onClick={() => { setStoryTool(storyTool === "collage" ? null : "collage"); setCollageFirst(null) }} className="flex items-center gap-2 rounded-lg bg-black/35 px-2 py-2 text-sm aria-pressed:bg-black/75"><Columns2 size={22} />Коллаж</button>
          </div>
        )}
        {mode === "story" && storyTool === "text" && !file && <input aria-label="Текст истории" placeholder="Текст истории" value={storyText} maxLength={70} onChange={(event) => setStoryText(event.target.value)} className="absolute inset-x-4 top-1/3 rounded-xl bg-black/55 px-3 py-2 text-center font-semibold" />}
        {mode === "story" && storyTool === "collage" && collageFirst && !file && (
          <div className="pointer-events-none absolute inset-y-0 left-0 w-1/2 border-r border-white/50">
            <Image src={collageFirst} alt="Первый кадр коллажа" fill unoptimized className="object-cover" />
          </div>
        )}
        {settings && (
          <div className="absolute inset-x-3 top-3 z-10 rounded-xl bg-black/80 p-3 text-sm">
            <button type="button" onClick={flip} disabled={!!file || busy || recording} className="rounded-lg bg-white/15 px-3 py-2 disabled:opacity-50">Переключить камеру</button>
            <p className="mt-2 text-white/75">{facing === "user" ? "Фронтальная камера" : "Задняя камера"}</p>
          </div>
        )}
        {!file && (mode === "story" || mode === "instant" || mode === "post") && (
          <button type="button" aria-label="Фильтры" aria-expanded={filtersOpen} onClick={() => setFiltersOpen(!filtersOpen)} className="absolute right-3 bottom-4 grid size-10 place-items-center rounded-full bg-black/55"><WandSparkles size={21} /></button>
        )}
        {filtersOpen && !file && <div className="absolute inset-x-3 bottom-16 flex flex-wrap gap-1.5 rounded-xl bg-black/70 p-2">{filters.map((item) => <button key={item.label} type="button" aria-pressed={filter === item.value} onClick={() => setFilter(item.value)} className="rounded-lg px-2 py-1 text-xs aria-pressed:bg-white aria-pressed:text-black">{item.label}</button>)}</div>}
      </div>

      {error && <p role="alert" className="px-4 pt-2 text-sm text-rose-300">{error}</p>}
      {file && isMoment ? (
        <form onSubmit={publish} className="grid gap-2 px-4 py-3">
          <button type="submit" disabled={busy} className="rounded-lg bg-[#4a5df9] px-4 py-2 font-semibold disabled:opacity-50">{busy ? "Загрузка…" : mode === "instant" ? "Отправить друзьям" : "Опубликовать историю"}</button>
          <button type="button" disabled={busy} onClick={resetPreview} className="rounded-lg bg-white/10 px-4 py-2">Переснять</button>
        </form>
      ) : file && compose ? (
        <form onSubmit={publish} className="grid shrink-0 gap-3 px-4 py-3">
          <label className="grid gap-1.5 text-sm">Подпись<textarea rows={2} value={caption} onChange={(event) => setCaption(event.target.value)} maxLength={1000} className="resize-none rounded-xl border border-white/20 p-2" /></label>
          <button type="submit" disabled={busy} className="rounded-lg bg-[#4a5df9] px-4 py-2 font-semibold disabled:opacity-50">{busy ? "Загрузка…" : "Поделиться"}</button>
        </form>
      ) : file ? (
        <div className="flex flex-wrap justify-center gap-3 px-4 py-4">
          <button type="button" onClick={resetPreview} className="rounded-lg bg-white/10 px-4 py-2">Переснять</button>
        </div>
      ) : (
        <>
          {mode === "live" && <span className="pointer-events-none absolute inset-x-0 bottom-[145px] z-1 mx-auto flex w-max items-center gap-2 rounded-full bg-black/60 px-3 py-2 text-sm"><Users size={17} />Все</span>}
          <div className={`z-1 grid shrink-0 grid-cols-3 items-center px-4 ${compact ? "py-5" : "-mt-6 pb-4"}`}>
            {mode === "instant" ? <button type="button" aria-label={torch ? "Выключить вспышку" : "Включить вспышку"} onClick={toggleTorch} disabled={!ready} className="grid size-11 place-items-center rounded-full bg-white/15 disabled:opacity-50">{torch ? <Zap size={23} /> : <ZapOff size={23} />}</button>
              : mode !== "live" && <button type="button" aria-label="Выбрать файл" onClick={() => picker.current?.click()} disabled={busy || recording} className="grid size-11 place-items-center rounded-xl bg-white/15 disabled:opacity-50"><Images size={23} /></button>}
            <button
              type="button" disabled={!ready || busy}
              aria-label={mode === "live" ? "Начать эфир" : mode === "reel" ? recording ? "Остановить запись" : "Записать Reel" : "Сделать снимок"}
              onClick={mode === "live" ? startLive : mode === "reel" ? recordReel : storyTool === "boomerang" ? captureBoomerang : takePhoto}
              className="col-start-2 grid size-[76px] place-items-center justify-self-center rounded-full border-[3px] border-white p-1 disabled:opacity-50"
            ><span className={`grid h-full w-full place-items-center rounded-full text-black ${recording ? "scale-70 rounded-lg bg-rose-500" : "bg-white"}`}>{mode === "live" && <Radio size={32} />}</span></button>
            <button type="button" aria-label="Переключить камеру" onClick={flip} disabled={busy || recording} className="col-start-3 grid size-11 place-items-center justify-self-end rounded-full bg-white/15 disabled:opacity-50"><RefreshCcw size={24} /></button>
          </div>
          {mode === "instant" && <span className="mx-auto mb-3 flex items-center gap-2 rounded-full bg-white/15 px-3 py-2 text-sm"><Users size={17} />Друзья</span>}
          <input ref={picker} type="file" accept={mode === "reel" ? "video/mp4" : mode === "instant" ? "image/jpeg,image/png,image/webp" : "image/jpeg,image/png,image/webp,video/mp4"} className="hidden" onChange={(event) => {
            const next = event.currentTarget.files?.[0]
            if (next) selectFile(next)
            event.currentTarget.value = ""
          }} />
        </>
      )}

      <nav aria-label="Режим камеры" className="flex min-h-12 shrink-0 items-center gap-4 overflow-x-auto bg-[#181a1d] px-4 [scrollbar-width:none]">
        {modes.map((item) => <button key={item.id} ref={mode === item.id ? selectedTab : undefined} type="button" aria-pressed={mode === item.id} disabled={busy || recording} onClick={() => switchMode(item.id)} className="shrink-0 py-3 text-xs font-semibold tracking-[0.13em] text-white/55 uppercase aria-pressed:text-white">{item.label}</button>)}
      </nav>
    </main>
  )
}

export default function CameraComposer() {
  const query = useSearchParams().get("mode")
  const initialMode = modes.find(({ id }) => id === query)?.id ?? "story"
  return <CameraScreen key={initialMode} initialMode={initialMode} />
}
