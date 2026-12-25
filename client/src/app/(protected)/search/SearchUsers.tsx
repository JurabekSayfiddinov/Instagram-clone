"use client"

import { useEffect, useState, type ReactNode } from "react"
import { useSearchParams } from "next/navigation"
import Image from "next/image"
import Link from "next/link"
import { Search, UserRound, X } from "lucide-react"
import { api } from "@/lib/api"
import type { Author } from "@/types/post"
import styles from "./search.module.css"

export default function SearchUsers({ backIcon }: { backIcon: ReactNode }) {
  const searchParams = useSearchParams()
  const input = searchParams.get("q") ?? ""
  const query = input.trim()
  const [result, setResult] = useState<{ query: string; users?: Author[] } | null>(null)

  useEffect(() => {
    if (!query || query.length > 100) return

    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get<{ data: Author[] }>("/users/search", {
          params: { q: query },
          signal: controller.signal,
        })
        if (!controller.signal.aborted) setResult({ query, users: data.data })
      } catch {
        if (!controller.signal.aborted) setResult({ query })
      }
    }, 250)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [query])

  function updateQuery(value: string) {
    const params = new URLSearchParams(searchParams.toString())
    if (value) {
      params.set("q", value)
    } else {
      params.delete("q")
    }

    const queryString = params.toString()
    window.history.replaceState(null, "", queryString ? `?${queryString}` : "/search")
  }

  const users = result?.query === query ? result.users : undefined
  const loading = Boolean(query) && query.length <= 100 && result?.query !== query
  const error = query.length > 100 || (result?.query === query && !users)

  return (
    <>
      <div className={styles.searchBar} role="search">
        <Link href="/" className={styles.back} aria-label="Назад">{backIcon}</Link>
        <div className={styles.field}>
          <Search size={18} aria-hidden="true" className={styles.magnifier} />
          <input name="q" type="search" aria-label="Поиск / Search" value={input} onChange={(event) => updateQuery(event.target.value)} maxLength={100} placeholder=" " />
          <span aria-hidden="true" className={styles.placeholder}><span>Search</span><span>Поиск</span></span>
          {input && (
            <button type="button" onClick={() => updateQuery("")} aria-label="Очистить поиск">
              <X size={17} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
      <div className={styles.content} aria-live="polite">
        {query && (
          <div className={styles.queryRow}>
            <span className={styles.queryIcon}><Search size={24} aria-hidden="true" /></span>
            <strong>{query}</strong>
          </div>
        )}
        {!query && (
          <div className={styles.recent}>
            <h2><span>Recent</span><span>Недавние</span></h2>
            <p><span>No recent searches.</span><span>Нет недавних запросов.</span></p>
          </div>
        )}
        {loading && <p role="status" className={styles.status}><span>Searching…</span><span>Поиск…</span></p>}
        {error && <p role="alert" className={styles.status}><span>Search is unavailable.</span><span>Поиск недоступен.</span></p>}
        {users?.length === 0 && <p className={styles.status}><span>No results found.</span><span>Ничего не найдено.</span></p>}
        {users && users.length > 0 && (
          <ul>
            {users.map((el) => (
              <li key={el.id}>
                <Link href={`/${encodeURIComponent(el.username)}`} className={styles.result}>
                  {el.avatarUrl ? (
                    <Image src={el.avatarUrl} alt="" width={60} height={60} unoptimized className={styles.avatar} />
                  ) : (
                    <span className={styles.avatar} aria-hidden="true"><UserRound size={23} /></span>
                  )}
                  <span className={styles.account}>
                    <strong>{el.username}</strong>
                    {el.fullName && <span>{el.fullName}</span>}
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
