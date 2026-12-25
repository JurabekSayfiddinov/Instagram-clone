"use client"

import { MessageCircle, X } from "lucide-react"
import { useRef, useState } from "react"
import type { Post } from "@/types/post"
import CommentSection from "./CommentSection"

export default function PostComments({ post, viewerId, onCountChange, onOpenChange, vertical = false }: {
  post: Post
  viewerId: string
  onCountChange: (change: number) => void
  onOpenChange?: (open: boolean) => void
  vertical?: boolean
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)

  const changeOpen = (value: boolean) => {
    setOpen(value)
    onOpenChange?.(value)
  }

  const handleOpen = () => {
    changeOpen(true)
    dialog.current?.showModal()
  }

  return (
    <>
      <button type="button" aria-label="Комментарии" aria-haspopup="dialog" onClick={handleOpen} className={vertical ? "grid min-w-10 justify-items-center gap-1 py-2" : "flex h-10 min-w-10 shrink-0 items-center justify-center gap-1 hover:opacity-75"}>
        <MessageCircle size={24} strokeWidth={1.8} />
        <span className={vertical ? "text-xs" : "text-sm md:hidden"}>{post.commentsCount.toLocaleString("ru-RU")}</span>
      </button>
      <dialog ref={dialog} aria-label="Комментарии" onClose={() => changeOpen(false)} className="fixed inset-x-0 top-auto bottom-0 m-0 w-full max-w-none rounded-t-3xl border border-white/10 bg-[#191e21] text-white backdrop:bg-black/60 md:inset-0 md:m-auto md:max-w-lg md:rounded-2xl">
        <header className="flex items-center justify-between border-b border-white/10 px-5 py-3">
          <h2 className="font-semibold">Комментарии</h2>
          <button type="button" aria-label="Закрыть комментарии" onClick={() => dialog.current?.close()} className="grid size-9 place-items-center"><X size={22} /></button>
        </header>
        {open && <CommentSection postId={post.id} currentUserId={viewerId} onCountChange={onCountChange} caption={null} author={post.author} />}
      </dialog>
    </>
  )
}
