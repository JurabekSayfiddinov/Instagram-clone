"use client"

import { Suspense, useEffect, useState } from "react"
import { isAxiosError } from "axios"
import Link from "next/link"
import { ArrowLeft, AtSign, Bell, Bookmark, Camera, ContactRound, Grid3X3, Menu, Plus, Repeat2, Settings, SquarePlay, UserRoundPlus } from "lucide-react"
import { useParams, useRouter, useSearchParams } from "next/navigation"
import { useAuth } from "@/context/AuthProvider"
import { usePreferences } from "@/context/PreferencesProvider"
import { api } from "@/lib/api"
import type { MessageKey } from "@/lib/interface-messages"
import type { Author, Post } from "@/types/post"
import { FeedNavigation } from "@/components/feed/Feed"
import Recommendations from "@/components/feed/Recommendations"
import PostThumbnail from "@/components/posts/PostThumbnail"
import ProfileStory from "./ProfileStory"
import MutualFollowers from "./MutualFollowers"
import ProfileActions from "./ProfileActions"
import ProfileHighlights from "./ProfileHighlights"

type Profile = Author & {
  bio: string | null
  joinedMonth?: string | null
  postsCount: number
  followersCount: number
  followingCount: number
  isFollowing: boolean
  isRestricted?: boolean
  isBlocked?: boolean
}

type GridResponse = {
  data: Post[]
  pagination: { page: number; hasMore: boolean }
}

export default function ProfilePage() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <Suspense fallback={<p role="status" className="p-5">Загрузка…</p>}>
        <ProfileRoute />
      </Suspense>
    </div>
  )
}

function ProfileRoute() {
  const { user } = useAuth()
  const { username } = useParams<{ username: string }>()
  const ownsProfile = user?.username === username

  return (
    <>
      {user && <FeedNavigation user={user} active={ownsProfile ? "profile" : undefined} showMobile={ownsProfile} />}
      <main className="pb-16 md:mx-[72px] md:pb-10">
        <div className="mx-auto max-w-[1126px]">
          <ProfileDetails key={username} username={username} />
        </div>
      </main>
    </>
  )
}

function ProfileDetails({ username }: { username: string }) {
  const { user } = useAuth()
  const { t, preferences } = usePreferences()
  const router = useRouter()
  const searchParams = useSearchParams()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [error, setError] = useState<MessageKey | "">("")
  const [followError, setFollowError] = useState("")
  const [saving, setSaving] = useState(false)
  const [openingChat, setOpeningChat] = useState(false)
  const [chatError, setChatError] = useState("")
  const [shareLink, setShareLink] = useState("")
  const [shareMessage, setShareMessage] = useState("")
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [showSuggestions, setShowSuggestions] = useState(false)
  const path = `/users/${encodeURIComponent(username)}`
  const profileHref = `/${encodeURIComponent(username)}`
  const ownsProfile = user?.username === username
  const savedView = ownsProfile && searchParams.get("tab") === "saved"
  const tab = searchParams.get("tab")
  const media = tab === "reels" || tab === "reposts" || tab === "tagged" ? tab : null
  const gridPath = savedView ? "/posts/saved" : `${path}/posts${media ? "?media=" + media : ""}`

  useEffect(() => {
    const controller = new AbortController()
    async function loadProfile() {
      try {
        const { data } = await api.get<{ data: Profile }>(path, { params: { view: "summary" }, signal: controller.signal })
        if (!controller.signal.aborted) setProfile(data.data)
      } catch (error) {
        if (controller.signal.aborted) return
        const missing = isAxiosError(error) && error.response?.status === 404
        setError(missing ? "profileMissing" : "profileError")
      }
    }

    void loadProfile()
    return () => controller.abort()
  }, [path, loadAttempt])

  async function handleUnblock() {
    if (!profile || saving) return
    setSaving(true)
    setFollowError("")
    try {
      await api.delete("/users/" + profile.id + "/block")
      setLoadAttempt((current) => current + 1)
    } catch {
      setFollowError("Не удалось разблокировать аккаунт.")
    } finally {
      setSaving(false)
    }
  }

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
      const { data } = await api.get<{ data: Profile }>(path, { params: { view: "summary" } })
      setProfile(data.data)
    } catch {
      setFollowError("Не удалось обновить подписку.")
    } finally {
      setSaving(false)
    }
  }

  async function handleMessage() {
    if (!user || !profile || user.id === profile.id || profile.isBlocked || openingChat) return
    setOpeningChat(true)
    setChatError("")
    try {
      const { data } = await api.post<{ data: { conversation: { id: string } } }>("/chat", { userId: profile.id })
      router.push(`/direct/${data.data.conversation.id}`)
    } catch {
      setChatError("Не удалось открыть чат. Попробуйте ещё раз.")
      setOpeningChat(false)
    }
  }

  async function handleShareOwnProfile() {
    const url = new URL(`/${encodeURIComponent(username)}`, window.location.origin).href
    setShareLink("")
    setShareMessage("")

    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: username, url })
        return
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return
      }
    }

    try {
      await navigator.clipboard.writeText(url)
      setShareMessage("Ссылка скопирована.")
    } catch {
      setShareLink(url)
    }
  }

  return (
    <div className="relative">
      <header className="flex min-h-14 items-center gap-3 px-3 md:hidden">
        {ownsProfile ? (
          <Link href="/posts/new" aria-label="Создать публикацию" className="grid size-10 shrink-0 place-items-center"><Plus size={25} /></Link>
        ) : (
          <Link href="/search" aria-label="Назад" className="grid size-10 shrink-0 place-items-center"><ArrowLeft size={24} /></Link>
        )}
        <h1 className={`min-w-0 flex-1 truncate text-xl font-bold ${ownsProfile ? "text-center" : ""}`}>{profile?.username ?? username}</h1>
        {ownsProfile ? (
          <>
            <button type="button" disabled aria-label="Threads" className="grid size-9 place-items-center"><AtSign size={23} /></button>
            <Link href="/settings/profile" aria-label="Настройки" className="grid size-9 place-items-center"><Menu size={24} /></Link>
          </>
        ) : (
          <button type="button" disabled aria-label="Уведомления о публикациях" className="mr-9 grid size-9 place-items-center"><Bell size={22} /></button>
        )}
      </header>
      {error && <div className="p-5"><p role="alert">{t(error)}</p><button type="button" className="mt-3 rounded-lg border border-stroke px-4 py-2" onClick={() => { setError(""); setLoadAttempt((current) => current + 1) }}>{t("retry")}</button></div>}
      {!profile && !error && <p role="status" className="p-5">{t("loading")}</p>}
      {profile?.isBlocked && <div className="grid justify-items-center gap-4 p-8"><p>Вы заблокировали этот аккаунт.</p><button type="button" disabled={saving} onClick={handleUnblock} className="rounded-lg bg-white/10 px-4 py-2">Разблокировать</button>{followError && <p role="alert">{followError}</p>}</div>}
      {profile && !profile.isBlocked && (
        <>
          <section className="grid grid-cols-[72px_minmax(0,1fr)] items-center gap-x-5 gap-y-2 px-4 pt-3 pb-4 min-[380px]:grid-cols-[86px_minmax(0,1fr)] md:mx-auto md:max-w-[680px] md:grid-cols-[150px_minmax(0,1fr)] md:gap-x-7 md:gap-y-3 md:px-0 md:pt-[60px] md:pb-10">
            <div className="relative col-start-1 row-span-2 row-start-1 md:row-span-3 md:row-start-1 md:w-[150px] md:self-start">
              {user && <ProfileStory username={profile.username} avatarUrl={profile.avatarUrl} viewerId={user.id} ownsProfile={ownsProfile} />}
              {ownsProfile && (
                <>
                  <button type="button" disabled className="absolute -top-1 left-1/2 hidden -translate-x-1/2 rounded-xl bg-surface px-3 py-2 text-xs text-muted md:block">Заметка...</button>
                </>
              )}
            </div>
            <div className="hidden min-w-0 items-center gap-2 md:col-start-2 md:row-start-1 md:flex">
              <h1 className="min-w-0 truncate text-2xl font-bold">{profile.username}</h1>
              {ownsProfile && <Link href="/settings/profile" aria-label="Настройки" className="grid size-9 shrink-0 place-items-center"><Settings size={23} /></Link>}
            </div>
            {profile.fullName && (
              <p className="col-start-2 row-start-1 min-w-0 truncate text-sm font-semibold md:col-start-2 md:row-start-3 md:self-start md:text-base">{profile.fullName}</p>
            )}
            <dl className={`col-start-2 flex flex-wrap justify-between gap-x-2 gap-y-1 leading-tight md:col-start-2 md:row-start-2 md:justify-start md:gap-x-4 ${profile.fullName ? "row-start-2" : "row-span-2 row-start-1 md:row-span-1"}`}>
              <ProfileStat label={t("posts")} count={profile.postsCount} />
              <div><dt className="sr-only">{t("followers")}</dt><dd><MutualFollowers path={path} direction="followers" count={profile.followersCount}><strong>{profile.followersCount.toLocaleString(preferences.locale)}</strong> {t("followers")}</MutualFollowers></dd></div>
              <div><dt className="sr-only">{t("following")}</dt><dd><MutualFollowers path={path} direction="following" count={profile.followingCount}><strong>{profile.followingCount.toLocaleString(preferences.locale)}</strong> {t("following")}</MutualFollowers></dd></div>
            </dl>
            {profile.bio && <p className="col-span-2 mt-1 whitespace-pre-wrap break-words text-sm md:col-span-1 md:col-start-2 md:mt-0">{profile.bio}</p>}
            {user && user.id !== profile.id && profile.followersCount > 0 && <ProfileMutualPreview path={path} />}
            {ownsProfile && (
              <div className="col-span-2 mt-2 grid grid-cols-2 gap-2 md:mt-3">
                <Link href="/settings/profile" className="grid min-h-9 place-items-center rounded-lg bg-surface px-2 text-center text-sm font-semibold md:min-h-11">{t("editProfile")}</Link>
                <button type="button" onClick={handleShareOwnProfile} className="min-h-9 rounded-lg bg-surface px-2 text-sm font-semibold md:hidden">
                  Поделиться профилем
                </button>
                <button type="button" disabled className="hidden min-h-11 rounded-lg bg-surface px-2 text-sm font-semibold md:block">
                  Посмотреть архив
                </button>
                {shareMessage && <p role="status" className="col-span-2 text-sm text-muted">{shareMessage}</p>}
                {shareLink && (
                  <input
                    type="url"
                    readOnly
                    aria-label="URL профиля"
                    value={shareLink}
                    onFocus={(event) => event.currentTarget.select()}
                    className="col-span-2 min-h-10 min-w-0 rounded-lg border border-white/20 px-2 text-sm"
                  />
                )}
              </div>
            )}
            {user && user.id !== profile.id && (
              <div className="col-span-2 mt-2 flex items-center gap-2 md:mt-3">
                <button type="button" disabled={saving} onClick={handleFollow} className={`min-h-9 flex-1 rounded-lg px-2 py-2 text-sm font-semibold disabled:opacity-60 md:min-h-11 ${profile.isFollowing ? "bg-surface" : "bg-[#4a5df9] text-white"}`}>
                  {t(profile.isFollowing ? "followed" : "follow")}
                </button>
                <button type="button" disabled={openingChat} onClick={handleMessage} className="min-h-9 flex-1 rounded-lg bg-surface px-2 text-sm font-semibold disabled:opacity-60 md:min-h-11">
                  {t(openingChat ? "openingChat" : "messageAction")}
                </button>
                <button type="button" aria-expanded={showSuggestions} aria-label="Похожие аккаунты" onClick={() => setShowSuggestions(!showSuggestions)} className="grid size-9 place-items-center rounded-lg bg-surface md:size-11"><UserRoundPlus size={21} /></button>
                <ProfileActions
                  userId={profile.id}
                  username={profile.username}
                  joinedMonth={profile.joinedMonth}
                  isRestricted={profile.isRestricted}
                  onBlock={() => setLoadAttempt((current) => current + 1)}
                />
              </div>
            )}
            {followError && <p role="alert" className="col-span-full text-sm md:col-start-2">{followError}</p>}
            {chatError && <p role="alert" className="col-span-full text-sm md:col-start-2">{chatError}</p>}
          </section>
          <ProfileHighlights key={profile.id} username={profile.username} owner={ownsProfile} />
          {showSuggestions && user && <div className="mx-auto mb-6 max-w-[680px] px-4"><Recommendations viewerId={user.id} /></div>}
        </>
      )}
      {!error && profile && !profile.isBlocked && (
        <ProfileGrid key={gridPath} path={gridPath} profileHref={profileHref} ownsProfile={ownsProfile} savedView={savedView} media={media} />
      )}
    </div>
  )
}

function ProfileMutualPreview({ path }: { path: string }) {
  const [preview, setPreview] = useState<{ data: Author[]; pagination: { total: number } } | null>(null)

  useEffect(() => {
    const request = new AbortController()
    void api.get<NonNullable<typeof preview>>(path + "/mutual-followers", { params: { limit: 2 }, signal: request.signal })
      .then(({ data }) => { if (!request.signal.aborted) setPreview(data) })
      .catch(() => {})
    return () => request.abort()
  }, [path])

  if (!preview?.data.length) return null
  return (
    <div className="col-span-2 md:col-span-1 md:col-start-2">
      <MutualFollowers path={path} preview={preview.data} count={preview.pagination.total} />
    </div>
  )
}

function ProfileStat({ label, count }: { label: string; count: number }) {
  const { preferences } = usePreferences()
  return (
    <div className="flex flex-col md:flex-row md:items-baseline md:gap-1">
      <dt className="text-[11px] text-muted min-[380px]:text-xs md:text-sm">{label}</dt>
      <dd className="order-first text-base font-semibold">{count.toLocaleString(preferences.locale)}</dd>
    </div>
  )
}

function ProfileGrid({ path, profileHref, ownsProfile, savedView, media }: { path: string; profileHref: string; ownsProfile: boolean; savedView: boolean; media: string | null }) {
  const photoPrompt = ownsProfile && !media
  const emptyTitles: Record<string, string> = { reels: "Пока нет Reels", reposts: "Пока нет репостов", tagged: ownsProfile ? "Фото с вами" : "Пока нет отметок" }
  const emptyTitle = media ? emptyTitles[media] : photoPrompt ? "Поделиться фото" : "Пока нет публикаций"
  const [grid, setGrid] = useState<GridResponse | null>(null)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    async function loadPosts() {
      try {
        const { data } = await api.get<GridResponse>(path, { signal: controller.signal })
        if (!controller.signal.aborted) setGrid(data)
      } catch {
        if (!controller.signal.aborted) setError("Не удалось загрузить публикации.")
      }
    }

    void loadPosts()
    return () => controller.abort()
  }, [path, attempt])

  async function handleMore() {
    if (!grid || loading) return
    setLoading(true)
    setError("")

    try {
      const { data } = await api.get<GridResponse>(path, { params: { page: grid.pagination.page + 1 } })
      setGrid({ ...data, data: [...grid.data, ...data.data.filter((el) => !grid.data.some((post) => post.id === el.id))] })
    } catch {
      setError("Не удалось загрузить публикации.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <section aria-label={savedView ? "Сохранённое" : "Публикации"}>
      <div aria-label="Разделы профиля" className="mx-auto flex h-12 max-w-[780px] justify-around">
        <Link href={profileHref} scroll={false} aria-label="Публикации" aria-current={savedView || media ? undefined : "page"} className="grid w-14 place-items-center text-muted aria-[current=page]:border-b-2 aria-[current=page]:border-current aria-[current=page]:text-white">
          <Grid3X3 size={23} aria-hidden="true" />
        </Link>
        {ownsProfile ? (
          <Link href={`${profileHref}?tab=saved`} scroll={false} aria-label="Сохранённое" aria-current={savedView ? "page" : undefined} className="grid w-14 place-items-center text-muted aria-[current=page]:border-b-2 aria-[current=page]:border-current aria-[current=page]:text-white">
            <Bookmark size={22} />
          </Link>
        ) : null}
        <Link href={`${profileHref}?tab=reels`} scroll={false} aria-label="Reels" aria-current={media === "reels" ? "page" : undefined} className="grid w-14 place-items-center text-muted aria-[current=page]:border-b-2 aria-[current=page]:text-white"><SquarePlay size={22} /></Link>
        <Link href={profileHref + "?tab=reposts"} scroll={false} aria-label="Репосты" aria-current={media === "reposts" ? "page" : undefined} className="grid w-14 place-items-center text-muted aria-[current=page]:border-b-2 aria-[current=page]:text-white"><Repeat2 size={23} /></Link>
        <Link href={profileHref + "?tab=tagged"} scroll={false} aria-label="Отметки" aria-current={media === "tagged" ? "page" : undefined} className="grid w-14 place-items-center text-muted aria-[current=page]:border-b-2 aria-[current=page]:text-white"><ContactRound size={23} /></Link>
      </div>
      <div className="border-t border-[#25282d]" />
      {error && <div role="alert" className="p-4">{error} <button type="button" className="ml-2 underline" onClick={() => {
        if (grid) void handleMore()
        else { setError(""); setAttempt((value) => value + 1) }
      }}>Повторить</button></div>}
      {!grid && !error && <p role="status" className="p-4">Загрузка публикаций…</p>}
      {grid?.data.length === 0 && savedView && (
        <div className="grid justify-items-center gap-4 px-4 py-20">
          <div className="grid size-16 place-items-center rounded-full border"><Bookmark size={30} aria-hidden="true" /></div>
          <h2 className="text-center text-2xl font-bold">Пока нет сохранённых публикаций</h2>
        </div>
      )}
      {grid?.data.length === 0 && !savedView && (
        <div className="grid justify-items-center gap-4 px-4 py-20">
          <div className="grid size-16 place-items-center rounded-full border">
            {media === "tagged" ? <ContactRound size={32} /> : media === "reposts" ? <Repeat2 size={32} /> : media === "reels" ? <SquarePlay size={32} /> : <Camera size={32} />}
          </div>
          <h2 className="text-center text-2xl font-bold">{emptyTitle}</h2>
          {ownsProfile && media === "tagged" && <p className="max-w-sm text-center text-sm">Здесь появятся публикации, в которых вас отметили.</p>}
          {photoPrompt && (
            <>
              <p className="max-w-xs text-center text-sm">Фото, которыми вы делитесь, будут показываться в вашем профиле.</p>
              <Link href="/posts/new" className="text-center text-sm font-semibold text-accent">Поделитесь своим первым фото</Link>
            </>
          )}
        </div>
      )}
      {grid && grid.data.length > 0 && (
        <ul className="grid grid-cols-3 gap-0.5 md:gap-1">
          {grid.data.map((el) => (
            <li key={el.id}>
              <Link href={el.videoUrl && media === "reels" ? `/reels?v=${el.id}` : `/posts/${el.id}`} prefetch={false} className="relative block aspect-[3/4] overflow-hidden bg-[#25282d]">
                <PostThumbnail key={el.imageUrl} post={el} />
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
