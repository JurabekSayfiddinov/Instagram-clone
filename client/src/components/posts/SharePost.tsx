"use client"

import { Link2, Send, X } from "lucide-react"
import { useRef, useState } from "react"

export default function SharePost({ href, label = "Поделиться", menu = false }: { href: string; label?: string; menu?: boolean }) {
  const panel = useRef<HTMLDialogElement>(null)
  const [url, setUrl] = useState("")
  const [copied, setCopied] = useState(false)

  const handleOpen = () => {
    setUrl(new URL(href, window.location.origin).href)
    setCopied(false)
    panel.current?.showModal()
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
    } catch {
      panel.current?.querySelector("input")?.select()
    }
  }

  const handleShare = async () => {
    try {
      await navigator.share({ url })
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) await handleCopy()
    }
  }

  return (
    <>
      <button type="button" aria-label={label} aria-haspopup="dialog" onClick={handleOpen} className={menu ? "rounded px-2 py-2 text-left hover:bg-white/5" : "grid size-10 shrink-0 place-items-center hover:opacity-75"}>
        {menu ? label : <Send size={24} strokeWidth={1.8} />}
      </button>
      <dialog ref={panel} aria-label="Поделиться публикацией" className="fixed inset-x-0 top-auto bottom-0 m-0 w-full max-w-none rounded-t-3xl border border-white/10 bg-[#191e21] p-5 text-white backdrop:bg-black/65 md:inset-0 md:m-auto md:max-w-md md:rounded-2xl">
        <header className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Поделиться публикацией</h2>
          <button type="button" aria-label="Закрыть" onClick={() => panel.current?.close()} className="grid size-9 place-items-center"><X size={21} /></button>
        </header>
        <input aria-label="Ссылка на публикацию" readOnly value={url} onFocus={(event) => event.currentTarget.select()} className="w-full rounded-lg border border-white/20 bg-black/20 p-2 text-sm" />
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={handleCopy} className="flex items-center gap-2 rounded-lg bg-white/10 px-3 py-2"><Link2 size={18} />Скопировать ссылку</button>
          {typeof navigator !== "undefined" && typeof navigator.share === "function" && url && (
            <button type="button" onClick={handleShare} className="rounded-lg bg-white/10 px-3 py-2">Отправить через приложение</button>
          )}
        </div>
        {copied && <p role="status" className="mt-3 text-sm">Ссылка скопирована.</p>}
      </dialog>
    </>
  )
}
