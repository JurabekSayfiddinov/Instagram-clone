"use client"

import { Repeat2 } from "lucide-react"
import { useState } from "react"
import { api } from "@/lib/api"
import type { Post } from "@/types/post"

export default function RepostButton({ post, onChange, inline = false }: { post: Post; inline?: boolean; onChange: (changed: Partial<Post>) => void }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(false)
  const reposted = pending ? !post.repostedByMe : Boolean(post.repostedByMe)
  const count = Math.max(0, (post.repostsCount ?? 0) + (pending ? reposted ? 1 : -1 : 0))

  async function changeRepost() {
    setPending(true)
    setError(false)
    try {
      const { data } = await api.request<{ data: Post }>({
        url: "/posts/" + post.id + "/repost",
        method: post.repostedByMe ? "DELETE" : "PUT",
      })
      onChange({ repostedByMe: data.data.repostedByMe, repostsCount: data.data.repostsCount })
    } catch {
      setError(true)
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="relative">
      <button type="button" aria-label={reposted ? "Убрать репост" : "Репост"} aria-pressed={reposted} onClick={changeRepost} disabled={pending} className={inline ? "flex h-10 min-w-10 items-center justify-center gap-1 px-1 aria-pressed:text-emerald-400" : "grid min-h-10 min-w-10 place-items-center px-1 aria-pressed:text-emerald-400"}>
        <Repeat2 size={23} />
        {count > 0 && <span className="text-xs">{count}</span>}
      </button>
      {error && <span role="alert" className="absolute bottom-full right-0 z-10 w-40 rounded bg-slate-900 p-2 text-xs text-white">Не удалось изменить репост.</span>}
    </div>
  )
}
