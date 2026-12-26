"use client"

import Link from "next/link"
import { Plus } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import Avatar from "@/components/posts/Avatar"
import { api } from "@/lib/api"
import { MomentView, type Moment } from "./MomentView"

export default function MomentStrip({ viewerId }: { viewerId: string }) {
  const [items, setItems] = useState<Moment[]>([])
  const [group, setGroup] = useState<Moment[]>([])
  const [index, setIndex] = useState(0)
  const modal = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const request = new AbortController()
    api.get<{ data: Moment[] }>("/moments", { signal: request.signal }).then(({ data }) => {
      if (!request.signal.aborted) setItems(data.data)
    }).catch(() => {})
    return () => request.abort()
  }, [viewerId])

  const groups = new Map<string, Moment[]>()
  for (const item of items) {
    const key = item.kind + ":" + item.user.id
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)?.push(item)
  }

  const open = (moments: Moment[]) => {
    setGroup(moments)
    setIndex(0)
    modal.current?.showModal()
  }

  const remove = async (id: string) => {
    await api.delete("/moments/" + id)
    setItems((current) => current.filter((item) => item.id !== id))
    modal.current?.close()
  }

  const selected = group[index]

  return (
    <section aria-label="Истории и моментальные снимки" data-no-swipe className="mx-auto mb-4 max-w-[608px] md:mb-6">
      <ul className="flex gap-3 overflow-x-auto px-3 py-2 [scrollbar-width:none]">
        <li className="shrink-0">
          <Link href="/create?mode=story" className="grid w-19 justify-items-center gap-1 text-center text-xs">
            <span className="grid size-16 place-items-center rounded-full border-2 border-[#32373d] bg-[#232830] md:size-[76px]"><Plus size={26} /></span>
            <span>Ваша история</span>
          </Link>
        </li>
        {[...groups.values()].map((moments) => {
          const { id, kind, user } = moments[0]
          return (
            <li key={id} className="shrink-0">
              <button type="button" onClick={() => open(moments)} aria-label={(kind === "story" ? "История " : "Моментальный снимок ") + user.username} className="grid w-19 justify-items-center gap-1 text-xs">
                <span className={`grid size-16 place-items-center rounded-full p-0.5 md:size-[76px] ${kind === "story" ? "bg-linear-to-tr from-amber-400 via-rose-500 to-fuchsia-600" : "bg-indigo-500"}`}>
                  <span className="block rounded-full border-2 border-background [&>*]:size-[54px] md:[&>*]:size-[66px]"><Avatar author={user} /></span>
                </span>
                <span className="w-full truncate">{user.username}</span>
              </button>
            </li>
          )
        })}
      </ul>
      <dialog ref={modal} aria-label="Просмотр снимка" onClose={() => setGroup([])} className="fixed inset-0 m-auto h-dvh max-h-dvh w-full max-w-lg bg-[#090b0d] text-white backdrop:bg-black/80">
        {selected && (
          <MomentView key={selected.id} moment={selected} own={selected.user.id === viewerId} onDelete={() => remove(selected.id)}
            onClose={() => modal.current?.close()}
            previous={index > 0 ? () => setIndex(index - 1) : undefined}
            next={index + 1 < group.length ? () => setIndex(index + 1) : undefined}
          />
        )}
      </dialog>
    </section>
  )
}
