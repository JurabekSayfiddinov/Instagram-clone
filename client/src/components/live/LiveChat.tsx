"use client"

import { isAxiosError } from "axios"
import { useEffect, useRef, useState, type FormEvent } from "react"
import { MessageCircle, Send } from "lucide-react"
import Avatar from "@/components/posts/Avatar"
import { usePreferences } from "@/context/PreferencesProvider"
import { api } from "@/lib/api"
import type { Author } from "@/types/post"

interface Comment {
  id: string
  text: string
  author: Author
}

export default function LiveChat({ id }: { id: string }) {
  const { t } = usePreferences()
  const [comments, setComments] = useState<Comment[]>([])
  const [draft, setDraft] = useState("")
  const [loadingError, setLoadingError] = useState(false)
  const [sendError, setSendError] = useState(false)
  const [sending, setSending] = useState(false)
  const [ended, setEnded] = useState(false)
  const list = useRef<HTMLUListElement>(null)
  const following = useRef(true)
  const revision = useRef(0)
  const pending = useRef(false)
  const requestRef = useRef<AbortController | null>(null)
  const path = `/live/${id}/comments`

  useEffect(() => {
    const request = new AbortController()
    requestRef.current = request
    let timer: ReturnType<typeof setTimeout>
    const update = async () => {
      const version = revision.current
      try {
        const { data } = await api.get<{ data: Comment[] }>(path, { signal: request.signal })
        if (request.signal.aborted) return
        if (version === revision.current) setComments(data.data)
        setLoadingError(false)
      } catch (error) {
        if (request.signal.aborted) return
        if (isAxiosError(error) && error.response?.status === 404) {
          setEnded(true)
          request.abort()
          return
        }
        setLoadingError(true)
      } finally {
        if (!request.signal.aborted) timer = setTimeout(() => void update(), 2_000)
      }
    }
    void update()
    return () => {
      request.abort()
      clearTimeout(timer)
    }
  }, [path])

  useEffect(() => {
    if (list.current && following.current) list.current.scrollTop = list.current.scrollHeight
  }, [comments])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const text = draft.trim()
    const request = requestRef.current
    if (!text || pending.current || !request || request.signal.aborted) return
    pending.current = true
    setSending(true)
    setSendError(false)
    try {
      const { data } = await api.post<{ data: Comment }>(path, { text }, { signal: request.signal })
      if (request.signal.aborted) return
      revision.current++
      following.current = true
      setComments((current) => [...current.filter((comment) => comment.id !== data.data.id), data.data].slice(-50))
      setDraft("")
    } catch {
      if (!request.signal.aborted) setSendError(true)
    } finally {
      pending.current = false
      if (!request.signal.aborted) setSending(false)
    }
  }

  return (
    <aside aria-label={t("liveChat")} className="flex min-w-0 flex-col rounded-2xl border border-stroke bg-panel text-foreground">
      <h3 className="flex items-center gap-2 border-b border-stroke px-4 py-3 text-sm font-semibold">
        <MessageCircle size={18} />{t("liveChat")}
      </h3>
      <ul
        ref={list}
        onScroll={(event) => {
          const node = event.currentTarget
          following.current = node.scrollHeight - node.scrollTop - node.clientHeight < 32
        }}
        className="h-44 flex-1 space-y-3 overflow-auto p-3 md:max-h-84"
      >
        {comments.map(({ id, text, author }) => (
          <li key={id} className="flex items-start gap-2.5">
            <div className="[&>*]:size-7 [&>*]:text-xs"><Avatar author={author} /></div>
            <p className="min-w-0 text-sm wrap-anywhere"><strong className="mr-2">{author.username}</strong>{text}</p>
          </li>
        ))}
      </ul>
      {loadingError && <p role="status" className="px-3 pb-2 text-xs text-muted">{t("chatError")}</p>}
      {sendError && <p role="alert" className="px-3 pb-2 text-xs text-rose-500">{t("messageError")}</p>}
      {ended ? <p role="status" className="border-t border-stroke px-3 py-2 text-sm text-muted">{t("liveMissing")}</p> : (
        <form onSubmit={submit} className="flex gap-2 border-t border-stroke p-2">
          <input aria-label={t("message")} placeholder={t("message")} maxLength={300} value={draft} onChange={(event) => setDraft(event.target.value)} disabled={sending} className="min-h-10 min-w-0 flex-1 rounded-lg bg-surface px-3 text-sm outline-offset-2 placeholder:text-muted" />
          <button type="submit" aria-label={t("send")} disabled={sending || !draft.trim()} className="grid size-10 shrink-0 place-items-center rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-45"><Send size={17} /></button>
        </form>
      )}
    </aside>
  )
}
