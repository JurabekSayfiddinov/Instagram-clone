"use client"

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react"
import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { isAxiosError } from "axios"
import { ArrowLeft, Camera, Check, House, ImagePlus, Search, SquarePlus, UserRound, MessageCircle } from "lucide-react"
import { useAuth, type User } from "@/context/AuthProvider"
import { api } from "@/lib/api"

const fieldClass = "flex min-h-14 flex-col justify-center gap-0.5 rounded-[14px] border border-[#363636] px-4 py-2.5 focus-within:border-[#8890a0] md:grid md:min-h-0 md:grid-cols-[104px_minmax(0,1fr)] md:items-baseline md:gap-8 md:rounded-none md:border-0 md:p-0"
const inputClass = "w-full bg-transparent outline-none md:rounded-[3px] md:border md:border-[#262626] md:px-2.5 md:py-1 md:focus:border-[#a8a8a8]"
const labelClass = "text-sm text-[#a8a8a8] md:text-right md:text-base md:font-semibold md:text-[#f5f5f5]"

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
  const router = useRouter()
  const { refreshUser } = useAuth()
  const [savedProfile, setSavedProfile] = useState(user)
  const [username, setUsername] = useState(user.username)
  const [fullName, setFullName] = useState(user.fullName ?? "")
  const [bio, setBio] = useState(user.bio ?? "")
  const [avatar, setAvatar] = useState<File | null>(null)
  const [preview, setPreview] = useState("")
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")
  const picker = useRef<HTMLInputElement>(null)
  const photoMenu = useRef<HTMLDialogElement>(null)
  const profileHref = `/${encodeURIComponent(user.username)}`
  const visibleAvatar = preview || savedProfile.avatarUrl
  const usernameValue = username.trim().toLowerCase()
  const usernameValid = /^[a-z0-9_]{3,20}$/.test(usernameValue)
  const changed = avatar !== null || usernameValue !== savedProfile.username || fullName.trim() !== (savedProfile.fullName ?? "") || bio.trim() !== (savedProfile.bio ?? "")

  useEffect(() => {
    if (!preview) return
    return () => URL.revokeObjectURL(preview)
  }, [preview])

  const handleAvatar = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return

    setMessage("")
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setError("Выберите JPEG, PNG или WEBP размером до 5 МиБ.")
      return
    }

    setError("")
    setAvatar(file)
    setPreview(URL.createObjectURL(file))
  }

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving || !changed) return
    if (!usernameValid) {
      setError("Имя пользователя: 3–20 символов, только латинские буквы, цифры и _.")
      return
    }

    const fields: { username?: string; fullName?: string; bio?: string } = {}
    if (usernameValue !== savedProfile.username) fields.username = usernameValue
    if (fullName.trim() !== (savedProfile.fullName ?? "")) fields.fullName = fullName.trim()
    if (bio.trim() !== (savedProfile.bio ?? "")) fields.bio = bio.trim()

    setSaving(true)
    setMessage("")
    setError("")
    try {
      let payload: typeof fields | FormData = fields
      if (avatar) {
        const formData = new FormData()
        if (fields.username !== undefined) formData.append("username", fields.username)
        if (fields.fullName !== undefined) formData.append("fullName", fields.fullName)
        if (fields.bio !== undefined) formData.append("bio", fields.bio)
        formData.append("avatar", avatar)
        payload = formData
      }
      const { data } = await api.patch<{ data: Pick<User, "username" | "fullName" | "bio" | "avatarUrl"> }>("/users/me", payload)
      if (fields.username !== undefined) {
        await refreshUser()
        router.replace(`/${encodeURIComponent(data.data.username)}`)
        return
      }
      setSavedProfile({ ...savedProfile, ...data.data })
      setFullName(data.data.fullName ?? "")
      setBio(data.data.bio ?? "")
      setAvatar(null)
      setPreview("")
      setMessage("Изменения сохранены.")
    } catch (err) {
      setError(isAxiosError(err) && err.response?.status === 409 && fields.username !== undefined
        ? "Это имя пользователя уже занято."
        : "Не удалось сохранить изменения. Попробуйте ещё раз.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="min-h-dvh bg-[#0c1014] text-[#f5f5f5] md:bg-[#0c1014] md:text-[#f5f5f5]">
      <nav aria-label="Main navigation" className="fixed inset-y-0 left-0 hidden w-[72px] flex-col gap-1 border-r border-[#262626] bg-[#0c1014] px-3 pt-24 md:flex xl:w-[245px] xl:pt-8">
        <Link href="/" className="mb-7 hidden pl-3 text-xl font-semibold xl:block">Moments</Link>
        <Link href="/" aria-label="Home" className="flex h-[52px] items-center gap-4 px-3"><House size={24} /><span className="hidden xl:inline">Home</span></Link>
        <Link href="/search" aria-label="Search" className="flex h-[52px] items-center gap-4 px-3"><Search size={24} /><span className="hidden xl:inline">Search</span></Link>
        <Link href="/direct" aria-label="Messages" className="flex h-[52px] items-center gap-4 px-3"><MessageCircle size={24} /><span className="hidden xl:inline">Messages</span></Link>
        <Link href="/posts/new" aria-label="Create" className="flex h-[52px] items-center gap-4 px-3"><SquarePlus size={24} /><span className="hidden xl:inline">Create</span></Link>
        <Link href={profileHref} aria-label="Profile" className="flex h-[52px] items-center gap-4 px-3"><UserRound size={24} /><span className="hidden xl:inline">Profile</span></Link>
      </nav>
      <main className="md:ml-[72px] md:p-6 xl:ml-[245px] xl:pt-[30px]">
      <div className="mx-auto max-w-[935px] md:flex md:border md:border-[#262626] md:bg-[#0c1014]">
        <aside className="hidden w-[180px] shrink-0 border-r border-[#262626] md:block xl:w-[245px]">
          <Link href="/settings/profile" aria-current="page" className="-ml-px block border-l-2 border-[#262626] px-8 py-4 font-semibold">Edit profile</Link>
        </aside>
        <section className="min-w-0 flex-1">
        <header className="flex min-h-14 items-center gap-3 px-4 md:sr-only">
          <Link href={profileHref} aria-label="Назад в профиль" className="-ml-2 grid size-10 shrink-0 place-items-center md:hidden">
            <ArrowLeft size={24} aria-hidden="true" />
          </Link>
          <h1 className="text-xl leading-tight font-bold md:text-2xl">Редактировать профиль</h1>
          <button type="submit" form="edit-profile" aria-label={saving ? "Сохранение…" : "Сохранить"} disabled={!changed || saving} className="ml-auto grid size-10 shrink-0 place-items-center text-[#85a1ff] disabled:opacity-40 md:hidden">
            <Check size={24} aria-hidden="true" />
          </button>
        </header>
        <form id="edit-profile" onSubmit={onSubmit} className="mx-auto grid max-w-[520px] gap-2.5 px-4 pb-8 md:ml-[32px] md:mr-4 md:gap-6 md:pt-8 xl:ml-[44px]">
          <div className="flex flex-col items-center gap-4 pt-4 pb-2 md:grid md:grid-cols-[104px_minmax(0,1fr)] md:gap-8 md:pt-0 md:pb-0">
            {visibleAvatar ? (
              <Image src={visibleAvatar} alt="" width={80} height={80} unoptimized className="size-[74px] rounded-full object-cover md:size-10 md:justify-self-end" />
            ) : (
              <span className="grid size-[74px] place-items-center rounded-full bg-[#262626] text-[#85a1ff] md:size-10 md:justify-self-end md:bg-[#262626] md:text-[#a8a8a8]">
                <Camera size={22} aria-hidden="true" />
              </span>
            )}
            <div className="min-w-0">
              <p className="hidden truncate text-xl leading-none md:block">{user.username}</p>
              <button type="button" disabled={saving} onClick={() => photoMenu.current?.showModal()} className="text-sm text-[#85a1ff] md:hidden">Изменить фото или аватар</button>
              <button type="button" disabled={saving} onClick={() => picker.current?.click()} className="hidden text-sm font-semibold text-[#0095f6] md:block">Change profile photo</button>
            </div>
          </div>
          <input ref={picker} type="file" accept="image/jpeg,image/png,image/webp" aria-label="Фото профиля" onChange={handleAvatar} disabled={saving} hidden />
          {avatar && (
            <button type="button" onClick={() => { setAvatar(null); setPreview(""); setError("") }} disabled={saving} className="justify-self-center text-sm text-[#85a1ff] md:col-start-1 md:ml-[136px] md:justify-self-start md:text-[#85a1ff]">
              Отменить выбор
            </button>
          )}
          <label className={fieldClass}>
            <span className={labelClass}><span className="md:hidden">Имя</span><span className="hidden md:inline">Name</span></span>
            <input name="fullName" autoComplete="name" maxLength={80} value={fullName} onChange={(event) => setFullName(event.target.value)} disabled={saving} className={inputClass} />
          </label>
          <label className={fieldClass}>
            <span className={labelClass}><span className="md:hidden">Имя пользователя</span><span className="hidden md:inline">Username</span></span>
            <input name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={20} value={username} onChange={(event) => setUsername(event.target.value.replace(/\s/g, ""))} disabled={saving} className={inputClass} />
          </label>
          <label className={fieldClass}>
            <span className={labelClass}><span className="md:hidden">Биография</span><span className="hidden md:inline">Bio</span></span>
            <textarea name="bio" rows={2} maxLength={160} value={bio} onChange={(event) => setBio(event.target.value)} disabled={saving} className={`${inputClass} resize-y`} />
            <span className="hidden text-xs text-[#737373] md:col-start-2 md:-mt-6 md:block">{bio.length} / 160</span>
          </label>
          {error && <p role="alert" className="text-sm text-red-400 md:ml-[136px] md:text-red-700">{error}</p>}
          {message && <p role="status" className="text-sm md:ml-[136px]">{message}</p>}
          <button type="submit" disabled={!changed || saving} className="hidden min-h-8 rounded-lg bg-[#0095f6] px-4 text-sm font-semibold text-white disabled:opacity-50 md:ml-[136px] md:block md:justify-self-start">
            {saving ? "Saving…" : "Submit"}
          </button>
        </form>
        <dialog ref={photoMenu} aria-label="Изменить фото профиля" className="fixed inset-x-0 top-auto bottom-0 m-0 w-full max-w-none rounded-t-[28px] bg-[#262626] px-4 pt-3 pb-7 text-[#f5f5f5] backdrop:bg-black/60">
          <div className="mx-auto mb-5 h-1 w-8 rounded-full bg-[#a8a8a8]" aria-hidden="true" />
          <div className="mx-auto mb-4 grid size-11 place-items-center rounded-full bg-[#363636]"><UserRound size={24} aria-hidden="true" /></div>
          <button type="button" className="flex min-h-12 w-full items-center gap-3 text-left" onClick={() => { photoMenu.current?.close(); picker.current?.click() }}>
            <ImagePlus size={24} aria-hidden="true" /> Выбрать из галереи
          </button>
          <form method="dialog">
            <button className="min-h-12 w-full text-left text-[#a8a8a8]">Отмена</button>
          </form>
        </dialog>
        </section>
      </div>
      </main>
    </div>
  )
}
