"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { ArrowLeft, X } from "lucide-react"
import { api } from "@/lib/api"
import type { Author } from "@/types/post"
import ProfileAvatar from "./ProfileAvatar"

interface MutualFollowersProps {
  path: string
  preview: Author[]
  count: number
}

interface FollowersPage {
  data: Author[]
  pagination: { page: number; hasMore: boolean }
}

export default function MutualFollowers({ path, preview, count }: MutualFollowersProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const request = useRef<AbortController | null>(null)
  const [followers, setFollowers] = useState<Author[]>([])
  const [nextPage, setNextPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const remaining = Math.max(0, count - preview.length)

  useEffect(() => {
    const panel = dialog.current
    return () => {
      request.current?.abort()
      panel?.close()
    }
  }, [])

  async function loadFollowers(page: number) {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setLoading(true)
    setError("")

    try {
      const { data } = await api.get<FollowersPage>(`${path}/mutual-followers`, {
        params: { page },
        signal: controller.signal,
      })
      if (controller.signal.aborted) return

      setFollowers((previous) => page === 1 ? data.data : [
        ...previous,
        ...data.data.filter((author) => !previous.some((item) => item.id === author.id)),
      ])
      setNextPage(data.pagination.page + 1)
      setHasMore(data.pagination.hasMore)
    } catch {
      if (!controller.signal.aborted) setError("Не удалось загрузить общих подписчиков.")
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }

  function handleOpen() {
    dialog.current?.showModal()
    setFollowers([])
    setNextPage(1)
    setHasMore(false)
    void loadFollowers(1)
  }

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={handleOpen}
        className="flex min-h-9 w-full items-center gap-2.5 text-left text-sm"
      >
        <span aria-hidden="true" className="flex shrink-0 -space-x-2">
          {preview.map((author) => (
            <span key={author.id} className="w-7 rounded-full ring-2 ring-[#0c1014] md:ring-[#0c1014] [&_svg]:size-4">
              <ProfileAvatar avatarUrl={author.avatarUrl} />
            </span>
          ))}
        </span>
        <span className="min-w-0 break-words">
          Подписчики: <span className="font-semibold">{preview.map((author) => author.username).join(", ")}</span>
          {remaining > 0 && <span> и ещё {remaining.toLocaleString("ru-RU")}</span>}
        </span>
      </button>

      <dialog
        ref={dialog}
        aria-labelledby="mutual-followers-heading"
        onClose={() => request.current?.abort()}
        className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-[#0c1014] text-[#f5f5f5] backdrop:bg-black/55 md:m-auto md:h-auto md:max-h-[75vh] md:max-w-md md:rounded-xl md:bg-[#0c1014] md:text-[#f5f5f5]"
      >
        <div className="flex h-full min-h-0 flex-col md:max-h-[75vh]">
          <header className="relative grid min-h-14 shrink-0 place-items-center border-b border-white/10 px-14 md:border-white/10">
            <button
              type="button"
              aria-label="Закрыть"
              onClick={() => dialog.current?.close()}
              className="absolute inset-y-0 left-2 my-auto grid size-10 place-items-center md:right-2 md:left-auto"
            >
              <ArrowLeft size={24} className="md:hidden" />
              <X size={22} className="hidden md:block" />
            </button>
            <h2 id="mutual-followers-heading" className="text-base font-semibold">Общие подписчики</h2>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto p-3 md:flex-auto">
            <ul>
              {followers.map((author) => (
                <li key={author.id}>
                  <Link
                    href={`/${encodeURIComponent(author.username)}`}
                    onClick={() => dialog.current?.close()}
                    className="flex min-h-14 items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-white/5 md:hover:bg-white/5"
                  >
                    <span className="w-10 shrink-0 [&_svg]:size-6"><ProfileAvatar avatarUrl={author.avatarUrl} /></span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{author.username}</span>
                      {author.fullName && <span className="block truncate text-sm text-[#a8a8a8] md:text-[#a8a8a8]">{author.fullName}</span>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            {loading && <p role="status" className="px-2 py-3 text-sm">Загрузка…</p>}
            {error && <p role="alert" className="px-2 py-3 text-sm">{error}</p>}
            {!loading && !error && followers.length === 0 && (
              <p className="px-2 py-3 text-sm">Нет общих подписчиков.</p>
            )}
            {!loading && (hasMore || error) && (
              <button type="button" onClick={() => void loadFollowers(nextPage)} className="min-h-10 px-2 text-sm font-semibold">
                {error ? "Повторить" : "Загрузить ещё"}
              </button>
            )}
          </div>
        </div>
      </dialog>
    </>
  )
}
