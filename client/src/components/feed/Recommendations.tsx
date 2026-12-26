"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { api } from "@/lib/api"
import type { Author } from "@/types/post"
import Avatar from "@/components/posts/Avatar"

export default function Recommendations({ onFollow, viewerId }: { onFollow?: () => void; viewerId: string }) {
  const [people, setPeople] = useState<Author[] | null>(null)
  const [pending, setPending] = useState("")
  const [error, setError] = useState("")
  const [all, setAll] = useState(false)
  const [following, setFollowing] = useState<string[]>([])

  useEffect(() => {
    const controller = new AbortController()
    api.get<{ data: Author[] }>("/users/recommendations", { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) setPeople(data.data)
    }).catch(() => {
      if (!controller.signal.aborted) setError("Не удалось загрузить рекомендации.")
    })
    return () => controller.abort()
  }, [viewerId])

  const handleFollow = async (id: string) => {
    const isFollowing = following.includes(id)
    setPending(id)
    setError("")
    try {
      if (isFollowing) {
        await api.delete(`/users/${id}/follow`)
        setFollowing((current) => current.filter((item) => item !== id))
      } else {
        await api.post(`/users/${id}/follow`)
        setFollowing((current) => [...current, id])
      }
      onFollow?.()
    } catch {
      setError("Не удалось обновить подписку.")
    } finally {
      setPending("")
    }
  }

  if (!people?.length && !error) return null

  return (
    <section aria-label="Рекомендации для вас">
      <div className="flex items-center justify-between gap-2 text-sm font-semibold">
        <h2>Рекомендации для вас</h2>
        {(people?.length ?? 0) > 5 && <button type="button" onClick={() => setAll(!all)} className="text-xs">{all ? "Свернуть" : "Все"}</button>}
      </div>
      <ul className="mt-3 grid gap-4">
        {people?.slice(0, all ? 8 : 5).map((person) => (
          <li key={person.id} className="flex items-center gap-3">
            <Link href={`/${encodeURIComponent(person.username)}`} className="flex min-w-0 flex-1 items-center gap-3">
              <span className="shrink-0"><Avatar author={person} /></span>
              <span className="min-w-0 text-sm">
                <span className="block truncate font-semibold">{person.username}</span>
                {person.fullName && <span className="block truncate text-xs text-[#a8a8a8]">{person.fullName}</span>}
              </span>
            </Link>
            <button type="button" disabled={Boolean(pending)} onClick={() => void handleFollow(person.id)} className="shrink-0 text-xs font-semibold text-[#8da4ff] disabled:opacity-60">
              {pending === person.id ? "…" : following.includes(person.id) ? "Отписаться" : "Подписаться"}
            </button>
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="mt-3 text-sm text-red-300">{error}</p>}
    </section>
  )
}
