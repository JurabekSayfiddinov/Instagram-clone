"use client"

import Image from "next/image"
import { ChevronLeft, ChevronRight, X } from "lucide-react"
import { useEffect, useState } from "react"
import Avatar from "@/components/posts/Avatar"
import { api } from "@/lib/api"
import type { Author } from "@/types/post"

export interface Moment {
  id: string
  kind: "story" | "instant"
  mimeType: string
  createdAt: string
  user: Author
}

export function MomentView({ moment, own, onDelete, onClose, previous, next }: {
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
