"use client"

import { useEffect, useRef, useState } from "react"
import Image from "next/image"
import { ArrowLeft, Ellipsis } from "lucide-react"
import qrcode from "qrcode-generator"
import { api } from "@/lib/api"

interface ProfileActionsProps {
  userId: string
  username: string
  joinedMonth?: string | null
  isRestricted?: boolean
  onBlock: () => void
}

const actionClass = "min-h-[50px] w-full rounded-lg px-4 text-left text-[17px] enabled:hover:bg-white/5 md:rounded-none md:border-b md:border-white/10 md:text-center md:text-sm"
const joinedMonthFormat = new Intl.DateTimeFormat("ru-RU", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
})
const titles = {
  menu: "Действия профиля",
  account: "Об аккаунте",
  qr: "QR-код",
  block: "Заблокировать аккаунт",
  report: "Пожаловаться на аккаунт",
  restriction: "Установить ограничения",
}

export default function ProfileActions({ userId, username, joinedMonth, isRestricted, onBlock }: ProfileActionsProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const accountButton = useRef<HTMLButtonElement>(null)
  const qrButton = useRef<HTMLButtonElement>(null)
  const restrictionButton = useRef<HTMLButtonElement>(null)
  const selectedAction = useRef<"account" | "qr" | "restriction" | null>(null)
  const backButton = useRef<HTMLButtonElement>(null)
  const [view, setView] = useState<keyof typeof titles>("menu")
  const [reason, setReason] = useState("")
  const [feedback, setFeedback] = useState("")
  const [qrImage, setQrImage] = useState("")
  const [link, setLink] = useState("")
  const [copied, setCopied] = useState(false)
  const [copyError, setCopyError] = useState(false)
  const [restricted, setRestricted] = useState(isRestricted)
  const [savingRestriction, setSavingRestriction] = useState(false)
  const [restrictionError, setRestrictionError] = useState("")
  const restrictionTitle = restricted ? "Снять ограничения" : titles.restriction
  const title = view === "restriction" ? restrictionTitle : titles[view]

  useEffect(() => {
    const panel = dialog.current
    return () => panel?.close()
  }, [])

  useEffect(() => {
    if (!dialog.current?.open) return
    if (view !== "menu") {
      backButton.current?.focus()
      return
    }
    if (selectedAction.current === "account") accountButton.current?.focus()
    if (selectedAction.current === "qr") qrButton.current?.focus()
    if (selectedAction.current === "restriction") restrictionButton.current?.focus()
  }, [view])

  function handleOpen() {
    selectedAction.current = null
    setView("menu")
    setLink("")
    setCopied(false)
    setCopyError(false)
    setFeedback("")
    setReason("")
    dialog.current?.showModal()
  }

  function profileUrl() {
    return new URL(`/${encodeURIComponent(username)}`, window.location.origin).href
  }

  function handleShowQr() {
    const code = qrcode(0, "M")
    code.addData(profileUrl())
    code.make()

    selectedAction.current = "qr"
    setQrImage(code.createDataURL(6, 24))
    setView("qr")
  }

  async function handleRestriction() {
    setSavingRestriction(true)
    setRestrictionError("")
    try {
      const path = `/users/${encodeURIComponent(userId)}/restriction`
      const response = await api.request<{ data: { restricted: boolean } }>({
        url: path,
        method: restricted ? "DELETE" : "PUT",
      })
      setRestricted(response.data.data.restricted)
      setView("menu")
    } catch {
      setRestrictionError("Не удалось изменить ограничение. Попробуйте ещё раз.")
    } finally {
      setSavingRestriction(false)
    }
  }

  async function submitSocialAction() {
    setSavingRestriction(true)
    setFeedback("")
    try {
      const path = "/users/" + encodeURIComponent(userId)
      if (view === "block") {
        await api.put(path + "/block")
        dialog.current?.close()
        onBlock()
      } else {
        await api.post(path + "/reports", { reason: reason.trim() })
        setView("menu")
        setFeedback("Жалоба отправлена.")
      }
    } catch {
      setFeedback("Не удалось выполнить действие. Попробуйте ещё раз.")
    } finally {
      setSavingRestriction(false)
    }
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
        className="absolute top-2 right-2 grid size-10 place-items-center rounded-lg hover:bg-white/5 md:static md:shrink-0"
      >
        <Ellipsis size={24} aria-hidden="true" className="rotate-90 md:rotate-0" />
      </button>
      <dialog
        ref={dialog}
        aria-label={title}
        onCancel={(event) => {
          if (savingRestriction) event.preventDefault()
        }}
        className="fixed inset-x-0 top-auto bottom-0 m-0 max-h-[85dvh] w-full max-w-none overflow-auto rounded-t-[28px] bg-[#191e21] text-[#f5f5f5] backdrop:bg-black/60 md:inset-0 md:m-auto md:max-w-[400px] md:rounded-xl"
      >
        <button
          type="button"
          aria-label="Закрыть"
          onClick={() => dialog.current?.close()}
          disabled={savingRestriction}
          className="grid h-8 w-full place-items-center md:hidden"
        >
          <span aria-hidden="true" className="h-[3px] w-9 rounded-full bg-[#a8afb8]" />
        </button>
        {view !== "menu" ? (
          <div className="pb-6 md:pb-4">
            <header className="relative grid min-h-14 place-items-center border-b border-white/10 px-14">
              <button
                ref={backButton}
                type="button"
                aria-label="Назад"
                onClick={() => setView("menu")}
                disabled={savingRestriction}
                className="absolute inset-y-0 left-2 my-auto grid size-10 place-items-center"
              >
                <ArrowLeft size={22} aria-hidden="true" />
              </button>
              <h2 className="text-base font-semibold">{title}</h2>
            </header>
            {view === "account" && joinedMonth && (
              <dl className="space-y-4 px-7 py-4 text-sm">
                <div>
                  <dt className="text-[#a8afb8]">Имя пользователя</dt>
                  <dd className="break-words font-semibold">{username}</dd>
                </div>
                <div>
                  <dt className="text-[#a8afb8]">Дата регистрации</dt>
                  <dd className="font-semibold">
                    <time dateTime={joinedMonth}>
                      {joinedMonthFormat.format(new Date(`${joinedMonth}-01T00:00:00.000Z`))}
                    </time>
                  </dd>
                </div>
              </dl>
            )}
            {view === "qr" && (
              <div className="grid justify-items-center gap-2 px-6 pt-5 text-center">
                <Image
                  src={qrImage}
                  alt={`QR-код профиля ${username}`}
                  width={240}
                  height={240}
                  unoptimized
                  className="h-auto max-w-full rounded-lg bg-white [image-rendering:pixelated]"
                />
                <p className="max-w-full break-words text-sm font-semibold">{username}</p>
              </div>
            )}
            {(view === "report" || view === "block") && (
              <form className="space-y-3 px-7 pt-4 text-sm" onSubmit={(event) => { event.preventDefault(); void submitSocialAction() }}>
                {view === "report" ? (
                  <label className="grid gap-2">Причина жалобы<textarea value={reason} onChange={(event) => setReason(event.target.value)} required maxLength={500} rows={3} className="rounded-lg border border-white/25 p-2" /></label>
                ) : <p>Вы перестанете видеть публикации друг друга. Взаимные подписки будут удалены.</p>}
                {feedback && <p role="alert">{feedback}</p>}
                <button type="submit" disabled={savingRestriction || (view === "report" && !reason.trim())} className="min-h-10 w-full rounded-lg bg-rose-700 px-3 py-2 font-semibold disabled:opacity-50">{view === "report" ? "Отправить жалобу" : "Заблокировать"}</button>
              </form>
            )}
            {view === "restriction" && (
              <div className="space-y-3 px-7 pt-4 text-sm">
                {restricted ? (
                  <p>Новые комментарии этого аккаунта будут видны всем. Комментарии на проверке останутся скрыты до одобрения.</p>
                ) : (
                  <p>Новые комментарии этого аккаунта под вашими публикациями будут видны вам и автору. Вы сможете одобрить их для остальных.</p>
                )}
                {restrictionError && <p role="alert">{restrictionError}</p>}
                <button
                  type="button"
                  onClick={handleRestriction}
                  disabled={savingRestriction}
                  className="min-h-10 w-full rounded-lg bg-[#4a5df9] px-3 py-2 font-semibold text-white disabled:opacity-60"
                >
                  {savingRestriction ? "Сохранение…" : restrictionTitle}
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="px-5 pb-6 md:p-0">
            {restricted !== undefined && (
              <button
                ref={restrictionButton}
                type="button"
                className={actionClass}
                onClick={() => {
                  selectedAction.current = "restriction"
                  setRestrictionError("")
                  setView("restriction")
                }}
              >
                {restrictionTitle}
              </button>
            )}
            <button type="button" className={actionClass} onClick={() => { setFeedback(""); setView("block") }}>Заблокировать</button>
            <button type="button" className={`${actionClass} text-[#f36c82]`} onClick={() => { setFeedback(""); setView("report") }}>Пожаловаться</button>
            {joinedMonth && (
              <button
                ref={accountButton}
                type="button"
                className={actionClass}
                onClick={() => {
                  selectedAction.current = "account"
                  setView("account")
                }}
              >
                Об аккаунте
              </button>
            )}
            <button type="button" disabled className={actionClass}>Скрыть мою историю</button>
            <button type="button" className={actionClass} onClick={handleCopy}>
              Скопировать URL профиля
            </button>
            <button type="button" className={actionClass} onClick={handleShare}>
              Поделиться этим профилем
            </button>
            <button ref={qrButton} type="button" className={actionClass} onClick={handleShowQr}>
              QR-код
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
            {feedback && <p role="status" className="px-4 py-2 text-sm">{feedback}</p>}
            {copied && <p role="status" className="px-4 py-2 text-sm">Ссылка скопирована.</p>}
          </div>
        )}
        <form method="dialog" className="hidden md:block">
          <button disabled={savingRestriction} className="min-h-[50px] w-full text-sm hover:bg-white/5">Отмена</button>
        </form>
      </dialog>
    </>
  )
}
