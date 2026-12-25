"use client"

import { useEffect, useRef, useState } from "react"
import { ArrowLeft, Ellipsis } from "lucide-react"

interface ProfileActionsProps {
  username: string
  joinedMonth?: string | null
}

const actionClass = "min-h-[50px] w-full rounded-lg px-4 text-left text-[17px] hover:bg-white/5 md:rounded-none md:border-b md:border-black/10 md:text-center md:text-sm md:hover:bg-black/5"
const joinedMonthFormat = new Intl.DateTimeFormat("ru-RU", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
})

export default function ProfileActions({ username, joinedMonth }: ProfileActionsProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const accountButton = useRef<HTMLButtonElement>(null)
  const backButton = useRef<HTMLButtonElement>(null)
  const [showAccount, setShowAccount] = useState(false)
  const [link, setLink] = useState("")
  const [copied, setCopied] = useState(false)
  const [copyError, setCopyError] = useState(false)

  useEffect(() => {
    const panel = dialog.current
    return () => panel?.close()
  }, [])

  useEffect(() => {
    if (!dialog.current?.open) return
    if (showAccount) backButton.current?.focus()
    else accountButton.current?.focus()
  }, [showAccount])

  function handleOpen() {
    setShowAccount(false)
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
        aria-label={showAccount ? "Об аккаунте" : "Действия профиля"}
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
        {showAccount && joinedMonth ? (
          <div className="pb-6 md:pb-4">
            <header className="relative grid min-h-14 place-items-center border-b border-white/10 px-14 md:border-black/10">
              <button
                ref={backButton}
                type="button"
                aria-label="Назад"
                onClick={() => setShowAccount(false)}
                className="absolute inset-y-0 left-2 my-auto grid size-10 place-items-center"
              >
                <ArrowLeft size={22} aria-hidden="true" />
              </button>
              <h2 className="text-base font-semibold">Об аккаунте</h2>
            </header>
            <dl className="space-y-4 px-7 py-4 text-sm">
              <div>
                <dt className="text-[#a8afb8] md:text-[#65676b]">Имя пользователя</dt>
                <dd className="break-words font-semibold">{username}</dd>
              </div>
              <div>
                <dt className="text-[#a8afb8] md:text-[#65676b]">Дата регистрации</dt>
                <dd className="font-semibold">
                  <time dateTime={joinedMonth}>
                    {joinedMonthFormat.format(new Date(`${joinedMonth}-01T00:00:00.000Z`))}
                  </time>
                </dd>
              </div>
            </dl>
          </div>
        ) : (
          <div className="px-5 pb-6 md:p-0">
            {joinedMonth && (
              <button ref={accountButton} type="button" className={actionClass} onClick={() => setShowAccount(true)}>
                Об аккаунте
              </button>
            )}
            <button type="button" className={actionClass} onClick={handleCopy}>
              Скопировать URL профиля
            </button>
            <button type="button" className={actionClass} onClick={handleShare}>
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
          </div>
        )}
        <form method="dialog" className="hidden md:block">
          <button className="min-h-[50px] w-full text-sm hover:bg-black/5">Отмена</button>
        </form>
      </dialog>
    </>
  )
}
