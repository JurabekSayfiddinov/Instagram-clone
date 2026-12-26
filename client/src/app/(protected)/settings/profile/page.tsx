"use client"

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react"
import Image from "next/image"
import Link from "next/link"
import { ArrowLeft, Bell, Camera, ChartNoAxesColumnIncreasing, Check, CreditCard, ImagePlus, Link2, LockKeyhole, MessageCircle, Plus, Search, Store, UserRound } from "lucide-react"
import { FeedNavigation } from "@/components/feed/Feed"
import { useAuth, type User } from "@/context/AuthProvider"
import { api } from "@/lib/api"
import { closeOnBackdrop } from "@/lib/dialog"

const fieldClass = "flex min-h-14 flex-col justify-center gap-1 rounded-[14px] border border-[#32363d] px-4 py-2.5 focus-within:border-[#8890a0] md:py-3"
const inputClass = "w-full bg-transparent outline-none"
const labelClass = "text-sm text-[#a8afb8]"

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
  const [avatar, setAvatar] = useState<File | null>(null)
  const [preview, setPreview] = useState("")
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")
  const picker = useRef<HTMLInputElement>(null)
  const photoMenu = useRef<HTMLDialogElement>(null)
  const profileHref = `/${encodeURIComponent(user.username)}`
  const visibleAvatar = preview || savedProfile.avatarUrl
  const changed = avatar !== null || fullName.trim() !== (savedProfile.fullName ?? "") || bio.trim() !== (savedProfile.bio ?? "")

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

    const fields: { fullName?: string; bio?: string } = {}
    if (fullName.trim() !== (savedProfile.fullName ?? "")) fields.fullName = fullName.trim()
    if (bio.trim() !== (savedProfile.bio ?? "")) fields.bio = bio.trim()

    setSaving(true)
    setMessage("")
    setError("")
    try {
      let payload: typeof fields | FormData = fields
      if (avatar) {
        const formData = new FormData()
        if (fields.fullName !== undefined) formData.append("fullName", fields.fullName)
        if (fields.bio !== undefined) formData.append("bio", fields.bio)
        formData.append("avatar", avatar)
        payload = formData
      }
      const { data } = await api.patch<{ data: Pick<User, "fullName" | "bio" | "avatarUrl"> }>("/users/me", payload)
      setSavedProfile({ ...savedProfile, ...data.data })
      setFullName(data.data.fullName ?? "")
      setBio(data.data.bio ?? "")
      setAvatar(null)
      setPreview("")
      setMessage("Изменения сохранены.")
    } catch {
      setError("Не удалось сохранить изменения. Попробуйте ещё раз.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="min-h-dvh bg-[#0c1014] text-[#f5f5f5]">
      <FeedNavigation user={user} showMobile={false} />
      <main className="md:ml-[72px] md:flex md:items-start">
        <SettingsAside />
        <section className="mx-auto w-full min-w-0 max-w-[650px] md:px-5 md:pt-10">
        <header className="flex min-h-14 items-center gap-3 px-4 md:mb-5 md:min-h-12 md:px-0">
          <Link href={profileHref} aria-label="Назад в профиль" className="-ml-2 grid size-10 shrink-0 place-items-center md:hidden">
            <ArrowLeft size={24} aria-hidden="true" />
          </Link>
          <h1 className="text-xl leading-tight font-bold">Редактировать профиль</h1>
          <button type="submit" form="edit-profile" aria-label={saving ? "Сохранение…" : "Сохранить"} disabled={!changed || saving} className="ml-auto grid size-10 shrink-0 place-items-center text-[#8da4ff] disabled:opacity-40 md:hidden">
            <Check size={24} aria-hidden="true" />
          </button>
        </header>
        <form id="edit-profile" onSubmit={onSubmit} className="mx-auto grid gap-2.5 px-4 pb-8 md:gap-4 md:px-0">
          <div className="flex flex-col items-center gap-4 pt-4 pb-2 md:grid md:grid-cols-[56px_minmax(0,1fr)_auto] md:gap-4 md:rounded-2xl md:bg-[#252525] md:p-4">
            {visibleAvatar ? (
              <Image src={visibleAvatar} alt="" width={80} height={80} unoptimized className="size-[74px] rounded-full object-cover md:size-14" />
            ) : (
              <div className="flex items-center gap-5">
                <span className="grid size-[74px] place-items-center rounded-full bg-[#141622] text-[#8da4ff] md:size-14 md:bg-[#dde0e5] md:text-[#737981]">
                  <Camera size={23} aria-hidden="true" />
                </span>
                <span aria-hidden="true" className="grid size-[74px] place-items-center rounded-full bg-[#141622] text-[#8da4ff] md:hidden"><UserRound size={23} /></span>
              </div>
            )}
            <div className="min-w-0">
              <p className="hidden truncate text-sm leading-none font-bold md:block">{user.username}</p>
              <button type="button" disabled={saving} onClick={() => photoMenu.current?.showModal()} className="text-sm text-[#8da4ff] md:hidden">Изменить фото или аватар</button>
            </div>
            <button type="button" disabled={saving} onClick={() => picker.current?.click()} className="hidden rounded-lg bg-[#4a5df9] px-4 py-2 text-sm font-semibold text-white md:block">Новое фото</button>
          </div>
          <input ref={picker} type="file" accept="image/jpeg,image/png,image/webp" aria-label="Фото профиля" onChange={handleAvatar} disabled={saving} hidden />
          {avatar && (
            <button type="button" onClick={() => { setAvatar(null); setPreview(""); setError("") }} disabled={saving} className="justify-self-center text-sm text-[#8da4ff] md:justify-self-start">
              Отменить выбор
            </button>
          )}
          <label className={fieldClass}>
            <span className={labelClass}>Имя</span>
            <input name="fullName" autoComplete="name" maxLength={80} value={fullName} onChange={(event) => setFullName(event.target.value)} disabled={saving} className={inputClass} />
          </label>
          <label className={fieldClass}>
            <span className={labelClass}>Имя пользователя</span>
            <input name="username" value={user.username} readOnly className={inputClass} />
          </label>
          <label className="hidden min-h-15 items-center rounded-xl bg-[#252525] px-4 text-sm text-[#a8afb8] md:flex">
            <input aria-label="Сайт" placeholder="Сайт" disabled className="w-full bg-transparent placeholder:text-[#a8afb8]" />
          </label>
          <label className={fieldClass}>
            <span className={`flex justify-between ${labelClass}`}>О себе <span className="text-xs">{bio.length} / 160</span></span>
            <textarea name="bio" rows={2} maxLength={160} value={bio} onChange={(event) => setBio(event.target.value)} disabled={saving} className={`${inputClass} resize-y md:min-h-14`} />
          </label>
          <div className="grid gap-2 md:gap-3">
            <button type="button" disabled className="flex min-h-12 items-center justify-between border-b border-white/10 text-left text-sm md:hidden">Ссылки <Link2 size={18} /></button>
            <button type="button" disabled className="flex min-h-12 items-center justify-between border-b border-white/10 text-left text-sm md:hidden">Баннеры <Plus size={18} /></button>
            <button type="button" disabled className="flex min-h-14 items-center justify-between rounded-[14px] border border-[#32363d] px-4 text-left text-sm">Пол <span className="text-[#a8afb8]">Предпочитаю не указывать</span></button>
            <button type="button" disabled role="switch" aria-checked="false" className="flex min-h-14 items-center justify-between gap-3 rounded-[14px] border border-[#32363d] px-4 text-left text-sm">
              Профиль, сгенерированный ИИ
              <span aria-hidden="true" className="grid h-6 w-10 shrink-0 place-items-center justify-items-start rounded-full bg-[#32363d] pl-0.5"><span className="size-5 rounded-full bg-[#0c1014]" /></span>
            </button>
          </div>
          {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
          {message && <p role="status" className="text-sm">{message}</p>}
          <button type="submit" disabled={!changed || saving} className="hidden min-h-10 rounded-lg bg-[#4a5df9] px-6 text-sm font-semibold text-white disabled:opacity-50 md:block md:justify-self-end">
            {saving ? "Сохранение…" : "Отправить"}
          </button>
        </form>
        <dialog ref={photoMenu} aria-label="Изменить фото профиля" onClick={closeOnBackdrop} className="fixed inset-x-0 top-auto bottom-0 m-0 w-full max-w-none rounded-t-[28px] bg-[#191e21] px-4 pt-3 pb-7 text-[#f5f5f5] backdrop:bg-black/60">
          <div className="mx-auto mb-5 h-1 w-8 rounded-full bg-[#a8afb8]" aria-hidden="true" />
          <div className="mb-2 grid grid-cols-2 border-b border-white/10">
            <span aria-label="Фото" className="grid h-16 place-items-center border-b-2 border-white"><span className="grid size-11 place-items-center rounded-full bg-[#343b43]"><UserRound size={24} aria-hidden="true" /></span></span>
            <button type="button" disabled aria-label="Аватар" className="grid h-16 place-items-center text-[#a8afb8]"><UserRound size={26} /></button>
          </div>
          <button type="button" className="flex min-h-12 w-full items-center gap-3 text-left" onClick={() => { photoMenu.current?.close(); picker.current?.click() }}>
            <ImagePlus size={24} aria-hidden="true" /> Выбрать из галереи
          </button>
          <button type="button" disabled className="flex min-h-12 w-full items-center gap-3 text-left"><MessageCircle size={24} /> Импортировать из WhatsApp</button>
          <button type="button" disabled className="flex min-h-12 w-full items-center gap-3 text-left"><span aria-hidden="true" className="grid size-6 place-items-center rounded-full border-2 text-lg leading-none font-bold">f</span> Импортировать из Facebook</button>
          <button type="button" disabled className="flex min-h-12 w-full items-center gap-3 text-left"><Camera size={24} /> Сделать фото</button>
          <form method="dialog">
            <button className="min-h-12 w-full text-left text-[#a8afb8]">Отмена</button>
          </form>
        </dialog>
        </section>
      </main>
    </div>
  )
}

function SettingsAside() {
  return (
    <aside aria-label="Настройки" className="sticky top-0 hidden h-dvh shrink-0 flex-col gap-5 overflow-auto border-r border-[#25292e] px-5 py-8 lg:flex lg:w-[286px] xl:w-[432px] xl:px-10">
      <h2 className="px-2 text-xl font-bold">Настройки</h2>
      <button type="button" disabled className="flex min-h-11 items-center gap-2 rounded-full bg-[#25292e] px-4 text-left text-sm text-[#a8afb8]"><Search size={18} /> Поисковый запрос</button>
      <div className="grid gap-1">
        <h3 className="px-3 pb-2 text-xs text-[#a8afb8]">Ваш аккаунт</h3>
        <button type="button" disabled className="flex min-h-12 items-center gap-3 rounded-lg px-3 text-left text-sm"><LockKeyhole size={20} /> Аккаунт</button>
      </div>
      <div className="grid gap-1">
        <h3 className="px-3 pb-2 text-xs text-[#a8afb8]">Как вы используете Moments</h3>
        <Link href="/settings/profile" aria-current="page" className="flex min-h-12 items-center gap-3 rounded-lg bg-[#252525] px-3 text-sm"><UserRound size={21} />Редактировать профиль</Link>
        <button type="button" disabled className="flex min-h-12 items-center gap-3 rounded-lg px-3 text-left text-sm"><Bell size={21} /> Уведомления</button>
      </div>
      <div className="grid gap-1">
        <h3 className="px-3 pb-2 text-xs text-[#a8afb8]">Статистика и инструменты</h3>
        <button type="button" disabled className="flex min-h-12 items-center gap-3 rounded-lg px-3 text-left text-sm"><Store size={21} /> Профессиональный профиль</button>
        <button type="button" disabled className="flex min-h-12 items-center gap-3 rounded-lg px-3 text-left text-sm"><ChartNoAxesColumnIncreasing size={21} /> Инструменты для бизнеса</button>
        <button type="button" disabled className="flex min-h-12 items-center gap-3 rounded-lg px-3 text-left text-sm"><CreditCard size={21} /> Платежи за рекламу</button>
        <button type="button" disabled className="flex min-h-12 items-center gap-3 rounded-lg px-3 text-left text-sm"><MessageCircle size={21} /> Настройки взаимодействий</button>
      </div>
    </aside>
  )
}
