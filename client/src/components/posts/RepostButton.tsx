"use client"

import { Repeat2 } from "lucide-react"
import { useState } from "react"
import { api } from "@/lib/api"
import type { Post } from "@/types/post"

export default function RepostButton({ post, onChange }: { post: Post; onChange: (changed: Partial<Post>) => void }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(false)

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
      <button type="button" aria-label={post.repostedByMe ? "Убрать репост" : "Репост"} aria-pressed={Boolean(post.repostedByMe)} onClick={changeRepost} disabled={pending} className="grid min-h-9 min-w-9 place-items-center px-1 aria-pressed:text-emerald-400">
        <Repeat2 size={23} />
        {Boolean(post.repostsCount) && <span className="text-xs">{post.repostsCount}</span>}
      </button>
      {error && <span role="alert" className="absolute bottom-full right-0 z-10 w-40 rounded bg-slate-900 p-2 text-xs text-white">Не удалось изменить репост.</span>}
    </div>
  )
}
