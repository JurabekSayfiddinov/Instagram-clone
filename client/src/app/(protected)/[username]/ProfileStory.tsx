"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { Camera } from "lucide-react"
import { MomentView, type Moment } from "@/components/feed/MomentView"
import { api } from "@/lib/api"
import { closeOnBackdrop } from "@/lib/dialog"
import ProfileAvatar from "./ProfileAvatar"

export default function ProfileStory({ username, avatarUrl, viewerId, ownsProfile }: { username: string; avatarUrl: string | null; viewerId: string; ownsProfile: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [stories, setStories] = useState<Moment[]>([])
  const [index, setIndex] = useState(0)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const request = new AbortController()
    void api.get<{ data: Moment[] }>("/moments", { params: { username }, signal: request.signal }).then(({ data }) => {
      if (!request.signal.aborted) setStories(data.data)
    }).catch(() => {})
    return () => request.abort()
  }, [username])

  if (!stories.length) return (
    <>
      <ProfileAvatar avatarUrl={avatarUrl} />
      {ownsProfile && !avatarUrl && <Link href="/settings/profile" aria-label="Изменить аватар" className="absolute inset-0 m-auto hidden size-14 place-items-center rounded-full bg-[#25282d] md:grid"><Camera size={32} /></Link>}
    </>
  )

  const story = stories[index]
  return (
    <>
      <button type="button" aria-label={"История " + username} aria-haspopup="dialog" className="block w-full rounded-full" onClick={() => {
        setIndex(0)
        setOpen(true)
        dialog.current?.showModal()
      }}>
        <ProfileAvatar avatarUrl={avatarUrl} hasActiveStory />
      </button>
      <dialog ref={dialog} aria-label="Просмотр истории" onClick={closeOnBackdrop} onClose={() => setOpen(false)} className="fixed inset-0 m-auto h-dvh max-h-dvh w-full max-w-lg bg-[#090b0d] text-white backdrop:bg-black/80">
        {open && story && <MomentView key={story.id} moment={story} own={story.user.id === viewerId}
          onClose={() => dialog.current?.close()}
          previous={index > 0 ? () => setIndex(index - 1) : undefined}
          next={index + 1 < stories.length ? () => setIndex(index + 1) : undefined}
          onDelete={async () => {
            await api.delete("/moments/" + story.id)
            dialog.current?.close()
            setStories((current) => current.filter((item) => item.id !== story.id))
          }}
        />}
      </dialog>
    </>
  )
}
