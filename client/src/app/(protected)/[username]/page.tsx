"use client"

import { Suspense, useEffect, useState } from "react"
import { isAxiosError } from "axios"
import Link from "next/link"
import { useParams } from "next/navigation"
import Avatar from "@/components/posts/Avatar"
import { api } from "@/lib/api"
import type { Author } from "@/types/post"

type Profile = Author & {
  bio: string | null
  postsCount: number
  followersCount: number
  followingCount: number
}

export default function ProfilePage() {
  return (
    <main className="min-h-dvh bg-[#11131b] px-4 py-6 text-white sm:px-6">
      <div className="mx-auto max-w-xl">
        <Link href="/search" className="mb-6 inline-block text-sm text-violet-200">← Search</Link>
        <Suspense fallback={<p role="status">Loading profile…</p>}>
          <ProfileDetails />
        </Suspense>
      </div>
    </main>
  )
}

function ProfileDetails() {
  const { username } = useParams<{ username: string }>()
  const [result, setResult] = useState<{ username: string; profile?: Profile; message?: string } | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    async function loadProfile() {
      try {
        const { data } = await api.get<{ data: Profile }>(`/users/${encodeURIComponent(username)}`, {
          signal: controller.signal,
        })
        if (!controller.signal.aborted) setResult({ username, profile: data.data })
      } catch (error) {
        const missing = isAxiosError(error) && error.response?.status === 404
        if (!controller.signal.aborted) {
          setResult({ username, message: missing ? "Profile not found." : "Profile is unavailable right now." })
        }
      }
    }

    void loadProfile()
    return () => controller.abort()
  }, [username])

  const current = result?.username === username ? result : null
  const profile = current?.profile

  return (
    <>
        {!current && <p role="status">Loading profile…</p>}
        {current?.message && <p role="alert">{current.message}</p>}
        {profile && (
          <>
            <div className="flex items-center gap-4">
              <Avatar author={profile} />
              <div className="min-w-0">
                <h1 className="break-all text-2xl font-bold">{profile.username}</h1>
                {profile.fullName && <p className="text-slate-300">{profile.fullName}</p>}
              </div>
            </div>
            {profile.bio && <p className="mt-4 whitespace-pre-wrap break-words">{profile.bio}</p>}
            <dl className="mt-5 grid grid-cols-3 gap-2 rounded-xl border border-slate-800 p-3 text-center text-sm">
              <div><dt>Posts</dt><dd className="font-semibold">{profile.postsCount}</dd></div>
              <div><dt>Followers</dt><dd className="font-semibold">{profile.followersCount}</dd></div>
              <div><dt>Following</dt><dd className="font-semibold">{profile.followingCount}</dd></div>
            </dl>
          </>
        )}
    </>
  )
}
