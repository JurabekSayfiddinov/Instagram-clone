"use client"

import Image from "next/image"
import { ChevronLeft, ChevronRight, Send, X } from "lucide-react"
import { FloatingEmoji, ReactionBar } from "@/components/chat/EmojiReactions"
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
  const [reply, setReply] = useState("")
  const [toast, setToast] = useState("")
  const [floating, setFloating] = useState<{ emoji: string; key: number } | null>(null)

  // Reaction or reply goes to the author's Direct, like Instagram
  const sendToAuthor = async (text: string, reaction = false) => {
    if (own || !text.trim()) return
    if (reaction) {
      setFloating({ emoji: text, key: Date.now() })
      setTimeout(() => setFloating(null), 1100)
    }
    try {
      const { data } = await api.post<{ data: { conversation: { id: string } } }>("/chat", { userId: moment.user.id })
      const what = moment.kind === "instant" ? "ваш моментальный снимок" : "вашу историю"
      await api.post(`/chat/${data.data.conversation.id}/messages`, {
        content: reaction ? `Отреагировал(а) на ${what} ${text}` : `Ответ на ${what}: ${text.trim()}`,
      })
      setToast("Отправлено")
    } catch {
      setToast("Не удалось отправить")
    }
    setTimeout(() => setToast(""), 1500)
  }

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
        {toast && <span className="absolute bottom-4 rounded-full bg-white px-4 py-2 text-sm font-semibold text-black">{toast}</span>}
      </div>
      {!own && (
        <div className="grid gap-3 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="flex justify-center"><ReactionBar onPick={(emoji) => void sendToAuthor(emoji, true)} /></div>
          <form
            onSubmit={(e) => { e.preventDefault(); void sendToAuthor(reply); setReply("") }}
            className="flex items-center gap-2 rounded-full border border-white/20 px-5 py-2.5"
          >
            <input
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              placeholder={`Ответьте ${moment.user.username}...`}
              className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-white/60"
            />
            {reply.trim() && <button type="submit" aria-label="Отправить" className="text-[#4a5df9]"><Send size={20} /></button>}
          </form>
        </div>
      )}
      {floating && <FloatingEmoji key={floating.key} emoji={floating.emoji} />}
    </div>
  )
}
