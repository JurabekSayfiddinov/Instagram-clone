"use client"

import Image from "next/image"
import Link from "next/link"
import { ChevronLeft, ChevronRight, Plus, X } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import Avatar from "@/components/posts/Avatar"
import { api } from "@/lib/api"
import type { Author } from "@/types/post"

interface Moment {
  id: string
  kind: "story" | "instant"
  mimeType: string
  createdAt: string
  user: Author
}

export default function MomentStrip({ viewerId }: { viewerId: string }) {
  const [items, setItems] = useState<Moment[]>([])
  const [group, setGroup] = useState<Moment[]>([])
  const [index, setIndex] = useState(0)
  const modal = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const request = new AbortController()
    api.get<{ data: Moment[] }>("/moments", { signal: request.signal }).then(({ data }) => {
      if (!request.signal.aborted) setItems(data.data)
    }).catch(() => {})
    return () => request.abort()
  }, [viewerId])

  const groups = new Map<string, Moment[]>()
  for (const item of items) {
    const key = item.kind + ":" + item.user.id
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)?.push(item)
  }

  const open = (moments: Moment[]) => {
    setGroup(moments)
    setIndex(0)
    modal.current?.showModal()
  }

  const remove = async (id: string) => {
    await api.delete("/moments/" + id)
    setItems((current) => current.filter((item) => item.id !== id))
    modal.current?.close()
  }

  const selected = group[index]

  return (
    <section aria-label="Истории и моментальные снимки" data-no-swipe className="mx-auto mb-4 max-w-[608px] md:mb-6">
      <ul className="flex gap-3 overflow-x-auto px-3 py-2 [scrollbar-width:none]">
        <li className="shrink-0">
          <Link href="/create?mode=story" className="grid w-19 justify-items-center gap-1 text-center text-xs">
            <span className="grid size-16 place-items-center rounded-full border-2 border-[#32373d] bg-[#232830] md:size-[76px]"><Plus size={26} /></span>
            <span>Ваша история</span>
          </Link>
        </li>
        {[...groups.values()].map((moments) => {
          const { id, kind, user } = moments[0]
          return (
            <li key={id} className="shrink-0">
              <button type="button" onClick={() => open(moments)} aria-label={(kind === "story" ? "История " : "Моментальный снимок ") + user.username} className="grid w-19 justify-items-center gap-1 text-xs">
                <span className={`grid size-16 place-items-center rounded-full p-0.5 md:size-[76px] ${kind === "story" ? "bg-linear-to-tr from-amber-400 via-rose-500 to-fuchsia-600" : "bg-indigo-500"}`}>
                  <span className="block rounded-full border-2 border-[#0c1014] [&>*]:size-[54px] md:[&>*]:size-[66px]"><Avatar author={user} /></span>
                </span>
                <span className="w-full truncate">{user.username}</span>
              </button>
            </li>
          )
        })}
      </ul>
      <dialog ref={modal} aria-label="Просмотр снимка" onClose={() => setGroup([])} className="fixed inset-0 m-auto h-dvh max-h-dvh w-full max-w-lg bg-[#090b0d] text-white backdrop:bg-black/80">
        {selected && (
          <MomentView key={selected.id} moment={selected} own={selected.user.id === viewerId} onDelete={() => remove(selected.id)}
            onClose={() => modal.current?.close()}
            previous={index > 0 ? () => setIndex(index - 1) : undefined}
            next={index + 1 < group.length ? () => setIndex(index + 1) : undefined}
          />
        )}
      </dialog>
    </section>
  )
}

function MomentView({ moment, own, onDelete, onClose, previous, next }: {
  moment: Moment
  own: boolean
  onDelete: () => Promise<void>
  onClose: () => void
  previous?: () => void
  next?: () => void
}) {
  const [src, setSrc] = useState("")
  const [error, setError] = useState("")
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    const request = new AbortController()
    let url = ""
    api.get<Blob>("/moments/" + moment.id + "/media", { responseType: "blob", signal: request.signal }).then(({ data }) => {
      if (request.signal.aborted) return
      url = URL.createObjectURL(data)
      setSrc(url)
    }).catch(() => {
      if (!request.signal.aborted) setError("Снимок недоступен.")
    })
    return () => { request.abort(); if (url) URL.revokeObjectURL(url) }
  }, [moment.id])

  const remove = async () => {
    setDeleting(true)
    try {
      await onDelete()
    } catch {
      setError("Не удалось удалить снимок.")
      setDeleting(false)
    }
  }

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-3 px-4 py-3">
        <Avatar author={moment.user} />
        <p className="min-w-0 flex-1 truncate text-sm font-semibold">{moment.user.username}</p>
        {own && <button type="button" disabled={deleting} onClick={remove} className="text-sm text-rose-300">Удалить</button>}
        <button type="button" aria-label="Закрыть снимок" onClick={onClose} className="grid size-9 place-items-center"><X size={24} /></button>
      </header>
      <div className="relative grid min-h-0 flex-1 place-items-center">
        {src && (moment.mimeType.startsWith("video/") ? <video src={src} playsInline autoPlay muted loop controls className="max-h-full w-full" />
          : <Image src={src} alt="Снимок" fill unoptimized className="object-contain" />)}
        {error && <p role="alert" className="absolute bottom-16 rounded-lg bg-black/80 p-2 text-sm">{error}</p>}
        {previous && <button type="button" aria-label="Предыдущий снимок" onClick={previous} className="absolute left-2 top-1/2 rounded-full bg-black/70 p-2"><ChevronLeft /></button>}
        {next && <button type="button" aria-label="Следующий снимок" onClick={next} className="absolute right-2 top-1/2 rounded-full bg-black/70 p-2"><ChevronRight /></button>}
      </div>
    </div>
  )
}
