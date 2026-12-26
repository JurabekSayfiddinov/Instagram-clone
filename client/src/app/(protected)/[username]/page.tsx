"use client"

import { Suspense, useEffect, useState } from "react"
import { isAxiosError } from "axios"
import Image from "next/image"
import Link from "next/link"
import { ArrowLeft, Camera, Grid3X3, Home, Search, MessageCircle, SquarePlus } from "lucide-react"
import { useParams } from "next/navigation"
import { useAuth } from "@/context/AuthProvider"
import { api } from "@/lib/api"
import type { Author, Post } from "@/types/post"
import ProfileAvatar from "./ProfileAvatar"
import MutualFollowers from "./MutualFollowers"
import ProfileActions from "./ProfileActions"

type Profile = Author & {
  bio: string | null
  joinedMonth?: string | null
  postsCount: number
  followersCount: number
  followingCount: number
  isFollowing: boolean
  isRestricted?: boolean
  mutualFollowersCount?: number
  mutualFollowers?: Author[]
}

type GridResponse = {
  data: Post[]
  pagination: { page: number; hasMore: boolean }
}

export default function ProfilePage() {
  return (
    <div className="min-h-dvh bg-[#0c1014] text-[#f5f5f5] md:bg-[#0c1014] md:text-[#f5f5f5]">
      <nav aria-label="Main navigation" className="fixed inset-y-0 left-0 hidden w-[73px] flex-col items-center gap-5 border-r border-[#262626] pt-8 md:flex xl:w-[245px] xl:items-stretch xl:gap-1 xl:px-3 xl:pt-24">
        <Link href="/" aria-label="Home" className="flex items-center gap-4 xl:min-h-[52px] xl:px-3">
          <Home size={24} />
          <span className="hidden text-sm xl:block">Home</span>
        </Link>
        <Link href="/search" aria-label="Search" className="flex items-center gap-4 xl:min-h-[52px] xl:px-3">
          <Search size={24} />
          <span className="hidden text-sm xl:block">Search</span>
        </Link>
        <Link href="/direct" aria-label="Messages" className="flex items-center gap-4 xl:min-h-[52px] xl:px-3">
          <MessageCircle size={24} />
          <span className="hidden text-sm xl:block">Messages</span>
        </Link>
        <Link href="/posts/new" aria-label="Create" className="flex items-center gap-4 xl:min-h-[52px] xl:px-3">
          <SquarePlus size={24} />
          <span className="hidden text-sm xl:block">Create</span>
        </Link>
      </nav>
      <main className="md:ml-[73px] xl:ml-[245px]">
        <div className="mx-auto max-w-[935px]">
          <Suspense fallback={<p role="status" className="p-5">Загрузка…</p>}>
            <ProfileRoute />
          </Suspense>
        </div>
      </main>
    </div>
  )
}

function ProfileRoute() {
  const { username } = useParams<{ username: string }>()
  return <ProfileDetails key={username} username={username} />
}

function ProfileDetails({ username }: { username: string }) {
  const { user } = useAuth()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [error, setError] = useState("")
  const [followError, setFollowError] = useState("")
  const [saving, setSaving] = useState(false)
  const path = `/users/${encodeURIComponent(username)}`

  useEffect(() => {
    const controller = new AbortController()
    async function loadProfile() {
      try {
        const { data } = await api.get<{ data: Profile }>(path, { signal: controller.signal })
        if (!controller.signal.aborted) setProfile(data.data)
      } catch (error) {
        if (controller.signal.aborted) return
        const missing = isAxiosError(error) && error.response?.status === 404
        setError(missing ? "Пользователь не найден." : "Не удалось загрузить профиль.")
      }
    }

    void loadProfile()
    return () => controller.abort()
  }, [path])

  async function handleFollow() {
    if (!profile || saving) return
    setSaving(true)
    setFollowError("")

    try {
      const followPath = `/users/${profile.id}/follow`
      if (profile.isFollowing) {
        await api.delete(followPath)
      } else {
        await api.post(followPath)
      }
      const { data } = await api.get<{ data: Profile }>(path)
      setProfile(data.data)
    } catch {
      setFollowError("Не удалось обновить подписку.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="relative">
      <header className="flex min-h-14 items-center gap-5 px-4 pr-14 md:hidden">
        <Link href="/search" aria-label="Назад" className="-ml-2 grid size-10 shrink-0 place-items-center"><ArrowLeft size={24} /></Link>
        <h1 className="min-w-0 truncate text-xl font-bold">{profile?.username ?? username}</h1>
      </header>
      {error && <p role="alert" className="p-5">{error}</p>}
      {!profile && !error && <p role="status" className="p-5">Загрузка…</p>}
      {profile && (
        <>
          <section className="grid grid-cols-[72px_minmax(0,1fr)] items-center gap-x-5 gap-y-2 px-4 pt-3 pb-4 min-[380px]:grid-cols-[86px_minmax(0,1fr)] md:mx-auto md:max-w-3xl md:grid-cols-[150px_minmax(0,max-content)_minmax(8rem,1fr)] md:gap-x-6 md:gap-y-4 md:pt-10 md:pb-10 xl:max-w-none xl:grid-cols-[220px_minmax(0,max-content)_minmax(8rem,1fr)] xl:px-16">
            <div className="col-start-1 row-span-2 row-start-1 md:row-span-4 md:row-start-1 md:w-[150px] md:self-start">
              <ProfileAvatar avatarUrl={profile.avatarUrl} />
            </div>
            <h1 className="hidden min-w-0 truncate text-xl md:col-start-2 md:row-start-1 md:block">{profile.username}</h1>
            {profile.fullName && (
              <p className="col-start-2 row-start-1 min-w-0 truncate text-sm font-semibold md:col-span-2 md:col-start-2 md:row-start-3 md:text-base">{profile.fullName}</p>
            )}
            <dl className={`col-start-2 flex flex-wrap justify-between gap-x-2 gap-y-1 leading-tight md:col-span-2 md:col-start-2 md:row-start-2 md:justify-start md:gap-x-8 ${profile.fullName ? "row-start-2" : "row-span-2 row-start-1 md:row-span-1"}`}>
              <ProfileStat label="публикации" count={profile.postsCount} />
              <ProfileStat label="подписчики" count={profile.followersCount} />
              <ProfileStat label="подписки" count={profile.followingCount} />
            </dl>
            {profile.bio && <p className="col-span-2 mt-1 whitespace-pre-wrap break-words text-sm md:col-start-2 md:row-start-4 md:mt-0 md:text-base">{profile.bio}</p>}
            {user && user.id !== profile.id && !!profile.mutualFollowersCount && !!profile.mutualFollowers?.length && (
              <div className={`col-span-2 md:col-start-2 ${profile.bio ? "md:row-start-5" : "md:row-start-4"}`}>
                <MutualFollowers path={path} preview={profile.mutualFollowers} count={profile.mutualFollowersCount} />
              </div>
            )}
            {user?.id === profile.id && (
              <Link href="/settings/profile" className="col-span-2 mt-2 grid min-h-9 place-items-center rounded-lg bg-[#262626] px-4 py-2 text-sm font-semibold md:col-span-1 md:col-start-3 md:row-start-1 md:mt-0 md:justify-self-start md:bg-[#262626]">
                Редактировать профиль
              </Link>
            )}
            {user && user.id !== profile.id && (
              <div className="col-span-2 mt-2 flex items-center gap-2 md:col-span-1 md:col-start-3 md:row-start-1 md:mt-0 md:justify-self-start">
                <button type="button" disabled={saving} onClick={handleFollow} className={`min-h-9 flex-1 rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-60 md:flex-none ${profile.isFollowing ? "bg-[#262626] md:bg-[#262626]" : "bg-[#4a5df9] text-white"}`}>
                  {profile.isFollowing ? "Подписки" : "Подписаться"}
                </button>
                <ProfileActions
                  userId={profile.id}
                  username={profile.username}
                  joinedMonth={profile.joinedMonth}
                  isRestricted={profile.isRestricted}
                />
              </div>
            )}
            {followError && <p role="alert" className="col-span-full text-sm md:col-start-2">{followError}</p>}
          </section>
          <ProfileGrid path={path} />
        </>
      )}
    </div>
  )
}

function ProfileStat({ label, count }: { label: string; count: number }) {
  return (
    <div className="flex flex-col md:flex-row md:items-baseline md:gap-1">
      <dt className="text-[11px] text-[#c4c8ce] min-[380px]:text-xs md:text-sm md:text-[#f5f5f5]">{label}</dt>
      <dd className="order-first text-base font-semibold">{count.toLocaleString("ru-RU")}</dd>
    </div>
  )
}

function ProfileGrid({ path }: { path: string }) {
  const [grid, setGrid] = useState<GridResponse | null>(null)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    async function loadPosts() {
      try {
        const { data } = await api.get<GridResponse>(`${path}/posts`, { signal: controller.signal })
        if (!controller.signal.aborted) setGrid(data)
      } catch {
        if (!controller.signal.aborted) setError("Не удалось загрузить публикации.")
      }
    }

    void loadPosts()
    return () => controller.abort()
  }, [path])

  async function handleMore() {
    if (!grid || loading) return
    setLoading(true)
    setError("")

    try {
      const { data } = await api.get<GridResponse>(`${path}/posts`, { params: { page: grid.pagination.page + 1 } })
      setGrid({ ...data, data: [...grid.data, ...data.data.filter((el) => !grid.data.some((post) => post.id === el.id))] })
    } catch {
      setError("Не удалось загрузить публикации.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <section aria-label="Публикации">
      <div className="flex h-12 justify-center border-b border-[#262626] md:border-t md:border-[#262626]">
        <span className="grid w-12 place-items-center border-b-2 border-current md:border-b-0">
          <Grid3X3 size={23} aria-hidden="true" />
        </span>
      </div>
      {error && <p role="alert" className="p-4">{error}</p>}
      {!grid && !error && <p role="status" className="p-4">Загрузка публикаций…</p>}
      {grid?.data.length === 0 && (
        <div className="grid justify-items-center gap-4 px-4 py-20">
          <div className="grid size-16 place-items-center rounded-full border"><Camera size={32} aria-hidden="true" /></div>
          <h2 className="text-center text-2xl font-bold">Пока нет публикаций</h2>
        </div>
      )}
      {grid && grid.data.length > 0 && (
        <ul className="grid grid-cols-3 gap-0.5 md:gap-1">
          {grid.data.map((el) => (
            <li key={el.id}>
              <Link href={`/posts/${el.id}`} className="relative block aspect-[3/4] bg-[#262626] md:aspect-square md:bg-[#262626]">
                <Image src={el.imageUrl} alt={el.caption ?? "Публикация"} fill unoptimized className="object-cover" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {grid?.pagination.hasMore && (
        <button type="button" disabled={loading} onClick={handleMore} className="mx-auto my-5 block rounded-lg border px-4 py-2 text-sm disabled:opacity-60">
          {loading ? "Загрузка…" : "Загрузить ещё"}
        </button>
      )}
    </section>
  )
}
