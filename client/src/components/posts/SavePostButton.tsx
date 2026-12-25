"use client"

import { Bookmark } from "lucide-react"
import { useState } from "react"
import { savePost, unsavePost } from "@/lib/post-api"

interface SavePostButtonProps {
  postId: string
  saved: boolean
  onChange: (saved: boolean) => void
}

export default function SavePostButton({ postId, saved, onChange }: SavePostButtonProps) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  const handleSave = async () => {
    if (saving) return

    setSaving(true)
    setError("")
    try {
      if (saved) {
        await unsavePost(postId)
      } else {
        await savePost(postId)
      }
      onChange(!saved)
    } catch {
      setError("Не удалось изменить сохранение. Попробуйте ещё раз.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="relative ml-auto shrink-0">
      <button
        type="button"
        aria-label={saved ? "Убрать из сохранённого" : "Сохранить"}
        aria-pressed={saved}
        disabled={saving}
        onClick={handleSave}
        className="grid size-9 cursor-pointer place-items-center disabled:opacity-50"
      >
        <Bookmark size={24} strokeWidth={1.8} className={saved ? "fill-current" : undefined} />
      </button>
      {error && <p role="alert" className="absolute right-0 bottom-full z-10 w-52 rounded-lg bg-[#212328] p-2 text-xs text-red-300">{error}</p>}
    </div>
  )
}
