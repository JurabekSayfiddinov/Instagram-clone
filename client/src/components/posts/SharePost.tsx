"use client"

import { Check, Globe, Link2, Mail, MessageCircle, Search, Send, X } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { api } from "@/lib/api"
import { closeOnBackdrop } from "@/lib/dialog"
import type { Author } from "@/types/post"
import Avatar from "./Avatar"

export default function SharePost({ href, postId, label = "Поделиться", menu = false }: { href: string; postId: string; label?: string; menu?: boolean }) {
  const panel = useRef<HTMLDialogElement>(null)
  const [url, setUrl] = useState("")
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [recipients, setRecipients] = useState<Author[] | null>(null)
  const [selected, setSelected] = useState<string[]>([])
  const [pending, setPending] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [status, setStatus] = useState("")
  const [copyFailed, setCopyFailed] = useState(false)

  useEffect(() => {
    if (!open) return
    const request = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get<{ data: Author[] }>("/shares/recipients", { params: { q: query }, signal: request.signal })
        if (!request.signal.aborted) setRecipients(data.data)
      } catch {
        if (!request.signal.aborted) setLoadError(true)
      }
    }, query ? 200 : 0)
    return () => {
      request.abort()
      clearTimeout(timer)
    }
  }, [open, query])

  const handleOpen = () => {
    setUrl(new URL(href, window.location.origin).href)
    setQuery("")
    setRecipients(null)
    setSelected([])
    setStatus("")
    setLoadError(false)
    setCopyFailed(false)
    setOpen(true)
    panel.current?.showModal()
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setStatus("Ссылка скопирована.")
    } catch {
      setCopyFailed(true)
    }
  }

  const handleSend = async () => {
    setPending(true)
    setStatus("")
    try {
      await api.post("/shares", { postId, recipientIds: selected })
      setSelected([])
      setStatus("Отправлено.")
    } catch {
      setStatus("Не удалось отправить. Попробуйте ещё раз.")
    } finally {
      setPending(false)
    }
  }

  const encoded = encodeURIComponent(url)
  const destinations = [
    { name: "WhatsApp", href: "https://wa.me/?text=" + encoded, icon: MessageCircle },
    { name: "Telegram", href: "https://t.me/share/url?url=" + encoded, icon: Send },
    { name: "Email", href: "mailto:?body=" + encoded, icon: Mail },
    { name: "Facebook", href: "https://www.facebook.com/sharer/sharer.php?u=" + encoded, icon: Globe },
    { name: "X", href: "https://twitter.com/intent/tweet?url=" + encoded, icon: X },
  ]

  return (
    <>
      <button type="button" aria-label={label} aria-haspopup="dialog" onClick={handleOpen} className={menu ? "rounded px-2 py-2 text-left hover:bg-white/5" : "grid size-10 shrink-0 place-items-center hover:opacity-75"}>
        {menu ? label : <Send size={24} strokeWidth={1.8} />}
      </button>
      <dialog ref={panel} aria-label="Поделиться" onClick={closeOnBackdrop} onClose={() => setOpen(false)} className="fixed inset-x-0 top-auto bottom-0 m-0 w-full max-w-none overflow-hidden rounded-t-2xl border border-white/10 bg-[#20262e] text-white backdrop:bg-black/70 md:inset-0 md:m-auto md:max-w-[620px] md:rounded-2xl">
        {open && <div className="flex max-h-[86dvh] min-h-[min(560px,78dvh)] flex-col">
          <header className="relative flex min-h-14 items-center justify-center border-b border-white/10 px-10">
            <h2 className="font-bold">Поделиться</h2>
            <button type="button" aria-label="Закрыть" onClick={() => panel.current?.close()} className="absolute right-3 grid size-9 place-items-center rounded-lg hover:bg-white/10"><X size={22} /></button>
          </header>
          <label className="mx-4 my-3 flex h-10 shrink-0 items-center gap-2 rounded-lg bg-black/20 px-3 text-white/70">
            <Search size={18} />
            <input type="search" aria-label="Поиск получателя" placeholder="Поиск" value={query} onChange={(event) => { setQuery(event.target.value); setRecipients(null); setLoadError(false) }} className="min-w-0 flex-1 bg-transparent text-white outline-none" />
          </label>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-3">
            {loadError ? <p role="alert" className="p-4 text-sm">Не удалось загрузить получателей.</p> : !recipients ? <p role="status" className="p-4 text-sm">Загрузка…</p> : !recipients.length && <p className="p-4 text-sm text-white/70">Получателей нет.</p>}
            <ul className="grid grid-cols-3 gap-x-2 gap-y-3 sm:grid-cols-4">
              {recipients?.map((recipient) => <li key={recipient.id} className="min-w-0">
                <button type="button" aria-pressed={selected.includes(recipient.id)} disabled={pending || (selected.length >= 20 && !selected.includes(recipient.id))} onClick={() => { setStatus(""); setSelected((ids) => ids.includes(recipient.id) ? ids.filter((id) => id !== recipient.id) : [...ids, recipient.id]) }} className="group grid w-full justify-items-center gap-2 rounded-xl px-1 py-2 hover:bg-white/10">
                  <span className="relative rounded-full group-aria-pressed:ring-2 group-aria-pressed:ring-[#8da4ff] [&>*:first-child]:size-14 sm:[&>*:first-child]:size-16">
                    <Avatar author={recipient} />
                    {selected.includes(recipient.id) && <Check size={17} className="absolute right-0 bottom-0 rounded-full bg-[#637bdf] text-white" />}
                  </span>
                  <span className="block max-w-full truncate text-xs">{recipient.fullName || recipient.username}</span>
                </button>
              </li>)}
            </ul>
          </div>
          <footer className="border-t border-white/10 p-3">
            {!!selected.length && <button type="button" disabled={pending} onClick={handleSend} className="mb-3 min-h-10 w-full rounded-lg bg-[#4057b9] px-4 font-semibold disabled:opacity-60">{pending ? "Отправка…" : "Отправить (" + selected.length + ")"}</button>}
            {status && <p role="status" className="mb-2 text-center text-sm">{status}</p>}
            {copyFailed && <input aria-label="Ссылка на публикацию" value={url} readOnly onFocus={(event) => event.currentTarget.select()} className="mb-2 w-full rounded bg-black/25 p-2 text-sm" />}
            <div className="flex gap-3 overflow-x-auto px-1 pb-1">
              <button type="button" onClick={handleCopy} className="grid w-20 shrink-0 justify-items-center gap-1.5 text-center text-xs"><span className="grid size-10 place-items-center rounded-full bg-white/10"><Link2 size={21} /></span>Копировать ссылку</button>
              {destinations.map(({ name, href: destination, icon: Icon }) => <a key={name} href={destination} target={name === "Email" ? undefined : "_blank"} rel="noopener noreferrer" className="grid w-16 shrink-0 justify-items-center gap-1.5 text-center text-xs"><span className="grid size-10 place-items-center rounded-full bg-white/10"><Icon size={20} /></span>{name}</a>)}
            </div>
          </footer>
        </div>}
      </dialog>
    </>
  )
}
