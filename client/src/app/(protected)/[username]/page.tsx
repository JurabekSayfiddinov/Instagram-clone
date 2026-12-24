"use client"

import { Suspense, useEffect, useState } from "react"
import { isAxiosError } from "axios"
import Image from "next/image"
import Link from "next/link"
import { ArrowLeft, Camera, Grid3X3, Home, Search, UserRound } from "lucide-react"
import { useParams } from "next/navigation"
import { useAuth } from "@/context/AuthProvider"
import { api } from "@/lib/api"
import type { Author, Post } from "@/types/post"

type Profile = Author & {
  bio: string | null
  postsCount: number
  followersCount: number
  followingCount: number
  isFollowing: boolean
}

type GridResponse = {
  data: Post[]
  pagination: { page: number; hasMore: boolean }
}

export default function ProfilePage() {
  return (
    <div className="min-h-dvh bg-[#0c0f14] text-[#f5f5f5] md:bg-white md:text-black">
      <nav aria-label="Main navigation" className="fixed inset-y-0 left-0 hidden w-[73px] flex-col items-center gap-5 border-r border-[#dbdbdb] pt-8 md:flex">
        <Link href="/" aria-label="Home"><Home size={24} /></Link>
        <Link href="/search" aria-label="Search"><Search size={24} /></Link>
      </nav>
      <main className="md:ml-[73px]">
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
    <>
      <header className="flex min-h-14 items-center gap-5 px-4 md:hidden">
        <Link href="/search" aria-label="Назад"><ArrowLeft size={24} /></Link>
        <h1 className="min-w-0 truncate text-xl font-bold">{username}</h1>
      </header>
      {error && <p role="alert" className="p-5">{error}</p>}
      {!profile && !error && <p role="status" className="p-5">Загрузка…</p>}
      {profile && (
        <>
          <section className="px-4 pt-3 pb-4 md:mx-auto md:max-w-3xl md:pt-10 md:pb-8">
            <div className="grid grid-cols-[80px_minmax(0,1fr)] items-center gap-x-6 gap-y-2 md:grid-cols-[150px_minmax(0,1fr)] md:gap-x-14">
              <div className="row-span-2">
                {profile.avatarUrl ? (
                  <Image src={profile.avatarUrl} alt="" width={150} height={150} unoptimized className="size-20 rounded-full object-cover md:size-[150px]" />
                ) : (
                  <span className="grid size-20 place-items-center rounded-full bg-[#25282d] text-[#a8afb8] md:size-[150px] md:bg-[#efefef]">
                    <UserRound size={40} aria-hidden="true" />
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <h1 className="hidden truncate text-xl md:block">{profile.username}</h1>
                {profile.fullName && <p className="truncate text-base font-semibold">{profile.fullName}</p>}
              </div>
              <dl className="grid grid-cols-3 gap-2 text-sm md:flex md:gap-8 md:text-base">
                <div><dd className="font-semibold">{profile.postsCount}</dd><dt>публикации</dt></div>
                <div><dd className="font-semibold">{profile.followersCount}</dd><dt>подписчики</dt></div>
                <div><dd className="font-semibold">{profile.followingCount}</dd><dt>подписки</dt></div>
              </dl>
            </div>
            {profile.bio && <p className="mt-3 whitespace-pre-wrap break-words text-sm">{profile.bio}</p>}
            {user && user.id !== profile.id && (
              <button type="button" disabled={saving} onClick={handleFollow} className={`mt-4 w-full rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-60 md:w-auto ${profile.isFollowing ? "bg-[#25282d] md:bg-[#efefef]" : "bg-[#4a5df9] text-white"}`}>
                {profile.isFollowing ? "Подписки" : "Подписаться"}
              </button>
            )}
            {followError && <p role="alert" className="mt-2 text-sm">{followError}</p>}
          </section>
          <ProfileGrid path={path} />
        </>
      )}
    </>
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
      <div className="grid h-12 place-items-center border-b border-[#25282d] md:border-t md:border-[#dbdbdb]">
        <Grid3X3 size={23} aria-hidden="true" />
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
              <Link href={`/posts/${el.id}`} className="relative block aspect-[3/4] bg-[#25282d] md:aspect-square md:bg-[#efefef]">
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