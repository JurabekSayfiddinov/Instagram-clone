"use client"

import { useEffect, useState } from "react"
import { api } from "@/lib/api"
import type { Author } from "@/types/post"

export interface Broadcast {
  id: string
  host: Author
  viewersCount: number
}

export function useLiveBroadcasts(userId: string, enabled = true) {
  const [items, setItems] = useState<Broadcast[] | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    if (!enabled) return
    const request = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    const update = async () => {
      try {
        const { data } = await api.get<{ data: Broadcast[] }>("/live", { signal: request.signal })
        if (request.signal.aborted) return
        setItems(data.data.filter(({ host }) => host.id !== userId))
        setError(false)
      } catch {
        if (!request.signal.aborted) setError(true)
      } finally {
        if (!request.signal.aborted) timer = setTimeout(() => void update(), 4_000)
      }
    }
    void update()
    return () => { request.abort(); clearTimeout(timer) }
  }, [userId, enabled])

  return { items, error }
}
