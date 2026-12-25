"use client"

import { useEffect, useRef, useState } from "react"
import { Ellipsis } from "lucide-react"

interface ProfileActionsProps {
  username: string
}

export default function ProfileActions({ username }: ProfileActionsProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [link, setLink] = useState("")
  const [copied, setCopied] = useState(false)
  const [copyError, setCopyError] = useState(false)

  useEffect(() => {
    const panel = dialog.current
    return () => panel?.close()
  }, [])

  function handleOpen() {
    setLink("")
    setCopied(false)
    setCopyError(false)
    dialog.current?.showModal()
  }

  function profileUrl() {
    return new URL(`/${encodeURIComponent(username)}`, window.location.origin).href
  }

  async function handleCopy() {
    const url = profileUrl()
    setCopied(false)
    setCopyError(false)
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
    } catch {
      setLink(url)
      setCopyError(true)
    }
  }

  async function handleShare() {
    const url = profileUrl()
    setCopied(false)
    setCopyError(false)
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: username, url })
        dialog.current?.close()
        return
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return
      }
    }
    setLink(url)
  }

  return (
    <>
      <button
        type="button"
        aria-label="Действия профиля"
        aria-haspopup="dialog"
        onClick={handleOpen}
        className="absolute top-2 right-2 grid size-10 place-items-center rounded-lg hover:bg-white/5 md:static md:shrink-0 md:hover:bg-black/5"
      >
        <Ellipsis size={24} aria-hidden="true" className="rotate-90 md:rotate-0" />
      </button>
      <dialog
        ref={dialog}
        aria-label="Действия профиля"
        className="fixed inset-x-0 top-auto bottom-0 m-0 max-h-[85dvh] w-full max-w-none overflow-auto rounded-t-[28px] bg-[#191e21] text-[#f5f5f5] backdrop:bg-black/60 md:inset-0 md:m-auto md:max-w-[400px] md:rounded-xl md:bg-white md:text-black"
      >
        <button
          type="button"
          aria-label="Закрыть"
          onClick={() => dialog.current?.close()}
          className="grid h-8 w-full place-items-center md:hidden"
        >
          <span aria-hidden="true" className="h-[3px] w-9 rounded-full bg-[#a8afb8]" />
        </button>
        <div className="px-5 pb-6 md:p-0">
          <button
            type="button"
            className="min-h-[50px] w-full rounded-lg px-4 text-left text-[17px] hover:bg-white/5 md:rounded-none md:border-b md:border-black/10 md:text-center md:text-sm md:hover:bg-black/5"
            onClick={handleCopy}
          >
            Скопировать URL профиля
          </button>
          <button
            type="button"
            className="min-h-[50px] w-full rounded-lg px-4 text-left text-[17px] hover:bg-white/5 md:rounded-none md:border-b md:border-black/10 md:text-center md:text-sm md:hover:bg-black/5"
            onClick={handleShare}
          >
            Поделиться этим профилем
          </button>
          {link && (
            <div className="px-4 pb-2 pt-3">
              <input
                aria-label="URL профиля"
                type="url"
                readOnly
                value={link}
                onFocus={(event) => event.currentTarget.select()}
                className="min-h-10 w-full rounded-lg border border-current/25 px-2 text-sm"
              />
            </div>
          )}
          {copyError && <p role="alert" className="px-4 pb-2 text-sm">Не удалось скопировать ссылку. Скопируйте её из поля.</p>}
          {copied && <p role="status" className="px-4 py-2 text-sm">Ссылка скопирована.</p>}
          <form method="dialog" className="hidden md:block">
            <button className="min-h-[50px] w-full text-sm hover:bg-black/5">Отмена</button>
          </form>
        </div>
      </dialog>
    </>
  )
}
