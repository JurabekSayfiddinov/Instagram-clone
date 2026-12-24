"use client"

import { useEffect, useState, type FormEvent } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import { Search } from "lucide-react"
import Avatar from "@/components/posts/Avatar"
import { api } from "@/lib/api"
import type { Author } from "@/types/post"

export default function SearchUsers() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const query = (searchParams.get("q") ?? "").trim()
  const [result, setResult] = useState<{ query: string; users?: Author[] } | null>(null)

  useEffect(() => {
    if (!query || query.length > 100) return

    const controller = new AbortController()
    async function loadUsers() {
      try {
        const { data } = await api.get<{ data: Author[] }>("/users/search", {
          params: { q: query },
          signal: controller.signal,
        })
        if (!controller.signal.aborted) setResult({ query, users: data.data })
      } catch {
        if (!controller.signal.aborted) setResult({ query })
      }
    }

    void loadUsers()
    return () => controller.abort()
  }, [query])

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const value = String(new FormData(event.currentTarget).get("q") ?? "").trim()
    router.push(value ? `/search?q=${encodeURIComponent(value)}` : "/search")
  }

  const users = result?.query === query ? result.users : undefined
  const loading = Boolean(query) && query.length <= 100 && result?.query !== query
  const error = query.length > 100 || (result?.query === query && !users)

  return (
    <>
      <form onSubmit={onSubmit} role="search" className="flex items-center gap-2">
        <label className="flex min-w-0 flex-1 items-center gap-3 rounded-xl border border-slate-700 bg-slate-900 px-3 focus-within:border-violet-400">
          <Search size={18} aria-hidden="true" className="shrink-0 text-slate-400" />
          <span className="sr-only">Username or name</span>
          <input key={query} name="q" type="search" defaultValue={query} maxLength={100} placeholder="Username or name" className="min-w-0 flex-1 py-3 text-base outline-none placeholder:text-slate-400" />
        </label>
        <button className="rounded-xl bg-violet-600 px-4 py-3 text-sm font-semibold hover:bg-violet-500">Search</button>
      </form>
      <div className="mt-5" aria-live="polite">
        {!query && <p className="text-sm text-slate-400">Enter a username or name to find people.</p>}
        {loading && <p className="text-sm text-slate-300">Searching…</p>}
        {error && <p role="alert" className="text-sm text-rose-300">{query.length > 100 ? "Use 100 characters or fewer." : "Search is unavailable right now."}</p>}
        {users?.length === 0 && <p className="text-sm text-slate-400">No people found.</p>}
        {users && users.length > 0 && (
          <ul className="divide-y divide-slate-800">
            {users.map((el) => (
              <li key={el.id}>
                <Link href={`/${encodeURIComponent(el.username)}`} className="flex items-center gap-3 rounded-lg px-2 py-3 hover:bg-slate-800 focus-visible:outline-violet-400">
                  <Avatar author={el} />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{el.username}</span>
                    {el.fullName && <span className="block truncate text-sm text-slate-400">{el.fullName}</span>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  )
}
