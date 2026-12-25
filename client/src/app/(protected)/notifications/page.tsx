"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { FeedNavigation } from "@/components/feed/Feed"
import Avatar from "@/components/posts/Avatar"
import { useAuth } from "@/context/AuthProvider"
import { api } from "@/lib/api"
import type { Author } from "@/types/post"

type Notification = { id: string; actor: Author; createdAt: string } & (
  { type: "follow" } | { type: "like" | "comment"; postId: string }
)

const activity = {
  follow: "Подписка на ваш профиль",
  like: "Отметка «Нравится» на вашей публикации",
  comment: "Комментарий к вашей публикации",
}
const dateFormat = new Intl.DateTimeFormat("ru-RU", { dateStyle: "short", timeStyle: "short" })

export default function NotificationsPage() {
  const { user } = useAuth()
  if (!user) return null

  return (
    <div className="min-h-dvh bg-[#0c1014] text-white">
      <FeedNavigation user={user} active="notifications" />
      <Notifications key={user.id} />
    </div>
  )
}

function Notifications() {
  const [items, setItems] = useState<Notification[] | null>(null)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const request = new AbortController()
    api.get<{ data: Notification[] }>("/notifications", { signal: request.signal })
      .then(({ data }) => { if (!request.signal.aborted) setItems(data.data) })
      .catch(() => { if (!request.signal.aborted) setError(true) })
    return () => request.abort()
  }, [attempt])

  return (
    <main className="px-4 py-6 pb-20 md:ml-[72px] md:px-8 md:py-10">
      <section className="mx-auto max-w-xl">
        <header className="mb-5 flex items-center gap-3">
          <Link href="/" aria-label="На главную" className="grid size-9 shrink-0 place-items-center rounded-lg hover:bg-white/10 md:hidden"><ArrowLeft size={23} /></Link>
          <h1 className="text-2xl font-semibold">Уведомления</h1>
        </header>
        {error && (
          <div>
            <p role="alert">Не удалось загрузить уведомления.</p>
            <button type="button" className="mt-3 rounded-lg border border-white/25 px-3 py-2" onClick={() => { setError(false); setAttempt((current) => current + 1) }}>Повторить</button>
          </div>
        )}
        {!items && !error && <p role="status">Загрузка…</p>}
        {items?.length === 0 && <p className="text-[#a8afb8]">Пока нет уведомлений.</p>}
        {items && items.length > 0 && (
          <ul className="divide-y divide-white/10 rounded-xl border border-white/10 bg-[#191e21]">
            {items.map((item) => (
              <li key={item.id}>
                <Link href={item.type === "follow" ? "/" + encodeURIComponent(item.actor.username) : "/posts/" + item.postId} className="flex items-center gap-3 p-4 hover:bg-white/5">
                  <div className="shrink-0"><Avatar author={item.actor} /></div>
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="wrap-break-word font-semibold">{item.actor.username}</p>
                    <p className="text-[#c1c7cf]">{activity[item.type]}</p>
                    <time dateTime={item.createdAt} className="mt-1 block text-xs text-[#a8afb8]">{dateFormat.format(new Date(item.createdAt))}</time>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  )
}
