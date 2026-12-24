"use client"

import { useEffect, useState, type FormEvent } from "react"
import Image from "next/image"
import Link from "next/link"
import { ArrowLeft, UserRound } from "lucide-react"
import { useAuth, type User } from "@/context/AuthProvider"
import { api } from "@/lib/api"

const fieldClass = "flex min-h-[60px] flex-col justify-center gap-0.5 rounded-xl border border-[#32363d] px-4 py-2.5 focus-within:border-[#8890a0] md:border-[#dbdbdb] md:focus-within:border-[#737373]"

export default function EditProfilePage() {
  const { user } = useAuth()
  const [profile, setProfile] = useState<User | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const userId = user?.id

  useEffect(() => {
    if (!userId) return
    const controller = new AbortController()

    async function loadProfile() {
      try {
        const { data } = await api.get<{ data: { user: User } }>("/auth/me", { signal: controller.signal })
        if (!controller.signal.aborted) setProfile(data.data.user)
      } catch {
        if (!controller.signal.aborted) setLoadFailed(true)
      }
    }

    void loadProfile()
    return () => controller.abort()
  }, [userId])

  if (loadFailed) return <p role="alert" className="p-4">Не удалось загрузить профиль.</p>
  if (!profile || profile.id !== userId) return <p role="status" className="p-4">Загрузка…</p>

  return <EditProfileForm key={profile.id} user={profile} />
}

function EditProfileForm({ user }: { user: User }) {
  const [savedProfile, setSavedProfile] = useState(user)
  const [fullName, setFullName] = useState(user.fullName ?? "")
  const [bio, setBio] = useState(user.bio ?? "")
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")
  const changed = fullName.trim() !== (savedProfile.fullName ?? "") || bio.trim() !== (savedProfile.bio ?? "")

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving || !changed) return

    const fields: { fullName?: string; bio?: string } = {}
    if (fullName.trim() !== (savedProfile.fullName ?? "")) fields.fullName = fullName.trim()
    if (bio.trim() !== (savedProfile.bio ?? "")) fields.bio = bio.trim()

    setSaving(true)
    setMessage("")
    setError("")
    try {
      const { data } = await api.patch<{ data: Pick<User, "fullName" | "bio"> }>("/users/me", fields)
      setSavedProfile({ ...savedProfile, ...data.data })
      setFullName(data.data.fullName ?? "")
      setBio(data.data.bio ?? "")
      setMessage("Изменения сохранены.")
    } catch {
      setError("Не удалось сохранить изменения. Попробуйте ещё раз.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="min-h-dvh bg-[#0c0f14] text-[#f5f5f5] md:bg-white md:text-[#262626]">
      <div className="mx-auto max-w-[640px]">
        <header className="flex min-h-14 items-center gap-3 px-4 md:gap-4 md:pt-10">
          <Link href={`/${encodeURIComponent(user.username)}`} aria-label="Назад в профиль" className="-ml-2 grid size-10 shrink-0 place-items-center">
            <ArrowLeft size={24} aria-hidden="true" />
          </Link>
          <h1 className="text-xl leading-tight font-bold md:text-2xl">Редактировать профиль</h1>
        </header>
        <div className="flex items-center justify-center gap-3 px-4 pt-6 pb-5 md:justify-start md:pt-8">
          {user.avatarUrl ? (
            <Image src={user.avatarUrl} alt="" width={80} height={80} unoptimized className="size-20 rounded-full object-cover md:size-12" />
          ) : (
            <span className="grid size-20 place-items-center rounded-full bg-[#25282d] text-[#a8afb8] md:size-12 md:bg-[#efefef]">
              <UserRound size={28} aria-hidden="true" />
            </span>
          )}
          <span className="hidden min-w-0 truncate font-semibold md:block">{user.username}</span>
        </div>
        <form onSubmit={onSubmit} className="grid gap-2.5 px-4 pb-8 md:gap-4">
          <label className={fieldClass}>
            <span className="text-sm text-[#a8afb8] md:text-[#606060]">Имя</span>
            <input name="fullName" autoComplete="name" maxLength={80} value={fullName} onChange={(event) => setFullName(event.target.value)} disabled={saving} className="w-full bg-transparent outline-none" />
          </label>
          <label className={fieldClass}>
            <span className="text-sm text-[#a8afb8] md:text-[#606060]">Имя пользователя</span>
            <input value={user.username} readOnly className="w-full bg-transparent outline-none" />
          </label>
          <label className={fieldClass}>
            <span className="text-sm text-[#a8afb8] md:text-[#606060]">Биография</span>
            <textarea name="bio" rows={2} maxLength={160} value={bio} onChange={(event) => setBio(event.target.value)} disabled={saving} className="w-full resize-y bg-transparent outline-none" />
          </label>
          {error && <p role="alert" className="text-sm text-red-400 md:text-red-700">{error}</p>}
          {message && <p role="status" className="text-sm">{message}</p>}
          <button type="submit" disabled={!changed || saving} className="mt-2 min-h-10 rounded-lg bg-[#4a5df9] px-5 text-sm font-semibold text-white disabled:opacity-50 md:justify-self-start">
            {saving ? "Сохранение…" : "Сохранить"}
          </button>
        </form>
      </div>
    </main>
  )
}
