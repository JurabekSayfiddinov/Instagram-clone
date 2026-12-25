"use client"

import Image from "next/image"
import { ChevronLeft, ChevronRight, Plus, X } from "lucide-react"
import { useEffect, useRef, useState, type FormEvent } from "react"
import { api } from "@/lib/api"
import { closeOnBackdrop } from "@/lib/dialog"

type Story = { id: string; mimeType: string; createdAt: string }
type Highlight = { id: string; title: string; stories: { moment: Story }[] }

const base = process.env.NEXT_PUBLIC_API_URL ?? ""
const mediaUrl = (id: string, storyId: string) => base + "/highlights/" + id + "/stories/" + storyId

export default function ProfileHighlights({ username, owner }: { username: string; owner: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [highlights, setHighlights] = useState<Highlight[]>([])
  const [available, setAvailable] = useState<Story[] | null>(null)
  const [view, setView] = useState<"name" | "choose" | "watch" | null>(null)
  const [title, setTitle] = useState("")
  const [selected, setSelected] = useState<string[]>([])
  const [current, setCurrent] = useState<Highlight | null>(null)
  const [index, setIndex] = useState(0)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    const request = new AbortController()
    void api.get<{ data: Highlight[] }>("/highlights/" + encodeURIComponent(username), { signal: request.signal }).then(({ data }) => {
      if (!request.signal.aborted) setHighlights(data.data)
    }).catch(() => {
      if (!request.signal.aborted) setHighlights([])
    })
    return () => request.abort()
  }, [username])

  function openCreate() {
    setTitle("")
    setAvailable(null)
    setSelected([])
    setError("")
    setView("name")
    dialog.current?.showModal()
  }

  async function choose(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!title.trim()) return
    setError("")
    setView("choose")
    setAvailable(null)
    try {
      const { data } = await api.get<{ data: Story[] }>("/highlights/mine/stories")
      setAvailable(data.data)
    } catch {
      setError("Не удалось загрузить ваши истории.")
    }
  }

  async function create() {
    setPending(true)
    setError("")
    try {
      const { data } = await api.post<{ data: Highlight }>("/highlights", { title: title.trim(), storyIds: selected })
      setHighlights((items) => [data.data, ...items])
      dialog.current?.close()
    } catch {
      setError("Не удалось создать подборку.")
    } finally {
      setPending(false)
    }
  }

  function watch(highlight: Highlight) {
    setCurrent(highlight)
    setIndex(0)
    setError("")
    setView("watch")
    dialog.current?.showModal()
  }

  const active = current?.stories[index]?.moment
  if (!owner && highlights.length === 0) return null

  return (
    <section aria-label="Актуальное" className="mx-auto max-w-[850px] px-4 pb-6">
      <ul className="flex gap-4 overflow-x-auto pb-2">
        {owner && <li>
          <button type="button" onClick={openCreate} className="grid w-23 justify-items-center gap-2 text-xs font-semibold">
            <span className="grid size-18 place-items-center rounded-full border-2 border-dashed border-[#627082] bg-[#171f29] text-[#aabaff]"><Plus size={30} /></span>
            Добавить
          </button>
        </li>}
        {highlights.map((highlight) => {
          const cover = highlight.stories[0]?.moment
          if (!cover) return null
          return <li key={highlight.id}>
            <button type="button" onClick={() => watch(highlight)} className="grid w-23 justify-items-center gap-2 text-xs font-semibold">
              <span className="relative size-18 overflow-hidden rounded-full border-2 border-[#627082] bg-[#171f29]"><StoryMedia story={cover} src={mediaUrl(highlight.id, cover.id)} /></span>
              <span className="w-full truncate">{highlight.title}</span>
            </button>
          </li>
        })}
      </ul>
      <dialog ref={dialog} aria-label={view === "watch" ? current?.title : "Создание актуального"} onClick={closeOnBackdrop} onClose={() => setView(null)} className="fixed inset-0 m-auto w-[calc(100%-1.5rem)] max-w-lg overflow-hidden rounded-2xl border border-white/10 bg-[#20262e] text-white backdrop:bg-black/75">
        {view && <div>
          <header className="flex min-h-13 items-center justify-between border-b border-white/10 px-4">
            <h2 className="font-semibold">{view === "watch" ? current?.title : view === "choose" ? "Выберите истории" : "Создание актуального"}</h2>
            <button type="button" aria-label="Закрыть" onClick={() => dialog.current?.close()} className="grid size-9 place-items-center rounded-lg hover:bg-white/10"><X size={22} /></button>
          </header>
          {view === "name" && <form onSubmit={choose} className="grid gap-4 p-5">
            <label className="grid gap-2 text-sm">Название актуального<input required maxLength={40} value={title} onChange={(event) => setTitle(event.target.value)} className="min-h-11 rounded-lg border border-white/20 bg-black/15 px-3 outline-offset-2" /></label>
            <button type="submit" disabled={!title.trim()} className="min-h-10 rounded-lg bg-[#4057b9] font-semibold disabled:opacity-50">Далее</button>
          </form>}
          {view === "choose" && <div className="grid gap-4 p-5">
            {!available && !error && <p role="status">Загрузка историй…</p>}
            {available?.length === 0 && <p className="text-sm text-white/70">Сначала опубликуйте историю.</p>}
            {!!available?.length && <ul className="grid max-h-[48dvh] grid-cols-3 gap-2 overflow-auto">
              {available.map((story) => <li key={story.id}><button type="button" aria-label={"История " + new Date(story.createdAt).toLocaleString("ru-RU")} aria-pressed={selected.includes(story.id)} onClick={() => setSelected((items) => items.includes(story.id) ? items.filter((id) => id !== story.id) : [...items, story.id].slice(0, 20))} className="relative block aspect-[3/4] w-full overflow-hidden rounded-lg border-2 border-transparent bg-black/20 aria-pressed:border-[#aabaff]">
                <StoryMedia story={story} src={base + "/highlights/mine/stories/" + story.id} />
              </button></li>)}
            </ul>}
            <div className="flex gap-3"><button type="button" onClick={() => setView("name")} className="min-h-10 rounded-lg bg-white/10 px-4">Назад</button><button type="button" disabled={pending || !selected.length} onClick={create} className="min-h-10 flex-1 rounded-lg bg-[#4057b9] font-semibold disabled:opacity-50">{pending ? "Сохранение…" : "Сохранить"}</button></div>
          </div>}
          {view === "watch" && current && active && <div className="relative mx-auto h-[min(70dvh,700px)] w-full bg-black">
            <StoryMedia key={active.id} story={active} src={mediaUrl(current.id, active.id)} viewing />
            {index > 0 && <button type="button" aria-label="Предыдущая история" onClick={() => setIndex(index - 1)} className="absolute top-1/2 left-2 rounded-full bg-black/70 p-2"><ChevronLeft /></button>}
            {index + 1 < current.stories.length && <button type="button" aria-label="Следующая история" onClick={() => setIndex(index + 1)} className="absolute top-1/2 right-2 rounded-full bg-black/70 p-2"><ChevronRight /></button>}
          </div>}
          {error && <p role="alert" className="px-5 pb-4 text-sm text-red-300">{error}</p>}
        </div>}
      </dialog>
    </section>
  )
}

function StoryMedia({ story, src, viewing = false }: { story: Story; src: string; viewing?: boolean }) {
  const style = viewing ? "size-full object-contain" : "size-full object-cover"
  return story.mimeType.startsWith("video/") ? <video src={src} crossOrigin="use-credentials" className={style} preload="metadata" muted={!viewing} controls={viewing} autoPlay={viewing} playsInline /> : <Image src={src} crossOrigin="use-credentials" alt="История" fill unoptimized className={style} />
}
