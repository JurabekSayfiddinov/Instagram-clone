"use client"

import { useEffect, useState } from "react"
import { FeedNavigation } from "@/components/feed/Feed"
import { useAuth } from "@/context/AuthProvider"
import { api } from "@/lib/api"

interface ProfileCounts {
  postsCount: number
  followersCount: number
  followingCount: number
}

export default function InsightsPage() {
  const { user } = useAuth()
  if (!user) return null
  return (
    <div className="min-h-dvh bg-[#0c1014] text-white">
      <FeedNavigation user={user} active="insights" />
      <Insights key={user.id} username={user.username} />
    </div>
  )
}

function Insights({ username }: { username: string }) {
  const [stats, setStats] = useState<ProfileCounts | null>(null)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const request = new AbortController()
    api.get<{ data: ProfileCounts }>("/users/" + encodeURIComponent(username), { signal: request.signal })
      .then(({ data }) => setStats(data.data))
      .catch(() => { if (!request.signal.aborted) setError(true) })
    return () => request.abort()
  }, [username, attempt])

  return (
    <main className="px-5 py-8 pb-20 md:ml-[72px] md:px-8">
      <section className="mx-auto max-w-[760px]">
        <h1 className="mb-6 text-2xl font-semibold">Статистика профиля</h1>
        {error && <div><p role="alert">Не удалось загрузить статистику.</p><button type="button" className="mt-3 rounded-lg border border-white/25 px-3 py-2" onClick={() => { setError(false); setAttempt((current) => current + 1) }}>Повторить</button></div>}
        {!stats && !error && <p role="status">Загрузка…</p>}
        {stats && (
          <dl className="grid gap-3 sm:grid-cols-3">
            {[
              { label: "Публикации", count: stats.postsCount },
              { label: "Подписчики", count: stats.followersCount },
              { label: "Подписки", count: stats.followingCount },
            ].map(({ label, count }) => (
              <div key={label} className="rounded-xl border border-white/10 bg-[#191e21] p-5">
                <dt className="text-sm text-[#a8afb8]">{label}</dt>
                <dd className="mt-1 text-2xl font-semibold">{count.toLocaleString("ru-RU")}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>
    </main>
  )
}
