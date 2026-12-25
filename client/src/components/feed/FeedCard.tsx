"use client"

import Image from "next/image"
import Link from "next/link"
import { Ellipsis, MessageCircle, Send } from "lucide-react"
import { useState, type FormEvent } from "react"
import Avatar from "@/components/posts/Avatar"
import LikeButton from "@/components/posts/LikeButton"
import PostActions from "@/components/posts/PostActions"
import RepostButton from "@/components/posts/RepostButton"
import SavePostButton from "@/components/posts/SavePostButton"
import { createComment, getErrorMessage } from "@/lib/post-api"
import { api } from "@/lib/api"
import type { Post } from "@/types/post"
import styles from "./Feed.module.css"

interface FeedCardProps {
  post: Post
  viewerId: string
  onChange: (update: (post: Post) => Post) => void
  onDelete: () => void
}

function formatPostAge(date: string) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 60_000))
  if (minutes === 0) return "только что"
  if (minutes < 60) return `${minutes} мин.`
  if (minutes < 1_440) return `${Math.floor(minutes / 60)} ч.`
  if (minutes < 10_080) return `${Math.floor(minutes / 1_440)} дн.`
  return `${Math.floor(minutes / 10_080)} нед.`
}

export default function FeedCard({ post, viewerId, onChange, onDelete }: FeedCardProps) {
  const [content, setContent] = useState("")
  const [saving, setSaving] = useState(false)
  const [commentError, setCommentError] = useState("")
  const [shareMessage, setShareMessage] = useState("")
  const [followingPending, setFollowingPending] = useState(false)
  const postHref = `/posts/${post.id}`
  const authorHref = `/${encodeURIComponent(post.author.username)}`
  const ownsPost = post.author.id === viewerId

  const handleFollow = async () => {
    setFollowingPending(true)
    setShareMessage("")
    try {
      if (post.followingAuthor) await api.delete(`/users/${post.author.id}/follow`)
      else await api.post(`/users/${post.author.id}/follow`)
      onChange((current) => ({ ...current, followingAuthor: !current.followingAuthor }))
    } catch {
      setShareMessage("Не удалось обновить подписку.")
    } finally {
      setFollowingPending(false)
    }
  }

  const handleShare = async () => {
    setShareMessage("")
    const url = new URL(postHref, window.location.origin).href

    try {
      if (navigator.share) {
        await navigator.share({ url })
      } else {
        await navigator.clipboard.writeText(url)
        setShareMessage("Link copied")
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return
      setShareMessage("Could not share this post")
    }
  }

  const handleComment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!content.trim() || saving) return

    setSaving(true)
    setCommentError("")
    try {
      await createComment(post.id, content.trim())
      onChange((current) => ({ ...current, commentsCount: current.commentsCount + 1 }))
      setContent("")
    } catch (error) {
      setCommentError(getErrorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  return (
    <article className="relative border-b border-[#26292e] pb-3">
      <header className="absolute inset-x-0 top-0 z-1 flex min-h-14 items-center gap-2 bg-gradient-to-b from-black/65 to-transparent px-3 text-white md:static md:min-h-12 md:bg-none">
        <Link href={authorHref} className={`${styles.accountAvatar} shrink-0 [&>*]:size-9 [&>*]:text-xs`} aria-label={post.author.username}>
          <Avatar author={post.author} />
        </Link>
        <div className="flex min-w-0 flex-1 flex-col gap-x-1 md:flex-row md:items-center">
          <Link href={authorHref} className="min-w-0 truncate text-sm font-semibold hover:underline">
            {post.author.username}
          </Link>
          <time dateTime={post.createdAt} className="shrink-0 text-xs text-white/85 md:text-[#a8a8a8]">
            <span className="mr-1 hidden md:inline" aria-hidden="true">·</span>
            {formatPostAge(post.createdAt)}
          </time>
        </div>
        {!ownsPost && <button type="button" disabled={followingPending} onClick={() => void handleFollow()} className="shrink-0 rounded-lg border border-white/90 px-3 py-1.5 text-xs font-semibold md:border-transparent md:bg-[#25292e]">{post.followingAuthor ? "Подписки" : "Подписаться"}</button>}
        <details className="relative ml-auto shrink-0">
          <summary aria-label="Post options" className="grid size-10 cursor-pointer list-none place-items-center [&::-webkit-details-marker]:hidden">
            <span aria-hidden="true" className="grid w-5 gap-1.5 md:hidden"><span className="h-0.5 rounded bg-current" /><span className="h-0.5 w-3 rounded bg-current" /></span>
            <Ellipsis size={23} className="hidden md:block" />
          </summary>
          <div className="absolute top-full right-0 grid w-48 gap-1 rounded-lg border border-[#303239] bg-[#212328] p-2 text-sm shadow-md">
            <Link href={postHref} className="rounded px-2 py-2 hover:bg-current/5">Open post</Link>
            <button type="button" onClick={handleShare} className="cursor-pointer rounded px-2 py-2 text-left hover:bg-current/5">Share post</button>
            {ownsPost && (
              <PostActions
                post={post}
                onChange={(changed) => onChange((current) => ({ ...current, caption: changed.caption, updatedAt: changed.updatedAt, taggedUsernames: changed.taggedUsernames }))}
                onDelete={onDelete}
              />
            )}
          </div>
        </details>
      </header>

      <div className="relative">
        {post.videoUrl ? (
          <video src={post.videoUrl} poster={post.imageUrl} controls playsInline preload="metadata" className={styles.media} />
        ) : (
          <Image src={post.imageUrl} alt={post.caption || `Photo by ${post.author.username}`} width={470} height={588} unoptimized className={styles.media} />
        )}
      </div>

      <div className="px-3 md:px-0">
        <div className="flex min-h-12 items-center gap-3">
          <div className="flex items-center gap-1">
            <div className={styles.like}>
              <LikeButton
                post={post}
                onChange={(changed) => onChange((current) => ({ ...current, likedByMe: changed.likedByMe, likesCount: changed.likesCount }))}
              />
            </div>
            <span className="text-sm font-semibold md:hidden">{post.likesCount.toLocaleString("en-US")}</span>
          </div>
          <Link href={postHref} aria-label={`Comments · ${post.commentsCount}`} className="flex min-h-10 items-center gap-1 hover:opacity-65">
            <MessageCircle size={24} strokeWidth={1.8} />
            <span className="text-sm font-semibold md:hidden">{post.commentsCount.toLocaleString("en-US")}</span>
          </Link>
          <button type="button" aria-label="Share post" onClick={handleShare} className="grid size-10 cursor-pointer place-items-center hover:opacity-65">
            <Send size={23} strokeWidth={1.8} />
          </button>
          <RepostButton post={post} onChange={(changed) => onChange((current) => ({ ...current, ...changed }))} />
          <SavePostButton postId={post.id} saved={post.savedByMe} onChange={(savedByMe) => onChange((current) => ({ ...current, savedByMe }))} />
        </div>
        <p className="hidden text-sm font-semibold md:block">{post.likesCount.toLocaleString("en-US")} likes</p>
        {shareMessage && <p role="status" className="my-1 text-sm">{shareMessage}</p>}
        {post.caption && (
          <p className="mt-1.5 text-sm wrap-break-word whitespace-pre-wrap">
            <Link href={authorHref} className="mr-1 font-semibold hover:underline">{post.author.username}</Link>
            {post.caption}
          </p>
        )}
        {post.commentsCount > 0 && (
          <Link href={postHref} className="mt-1.5 block text-sm text-[#a8a8a8] hover:underline">
            View all {post.commentsCount.toLocaleString("en-US")} comments
          </Link>
        )}
        <form onSubmit={handleComment} className="mt-1 hidden items-center gap-2 md:flex">
          <input
            aria-label="Add a comment"
            placeholder="Add a comment..."
            maxLength={500}
            value={content}
            onChange={(event) => setContent(event.target.value)}
            className="min-h-9 min-w-0 flex-1 text-sm outline-offset-2 placeholder:text-[#a8a8a8]"
          />
          {content.trim() && (
            <button type="submit" disabled={saving} className="min-h-9 cursor-pointer text-sm font-semibold text-[#8da4ff] disabled:opacity-50">
              {saving ? "Posting…" : "Post"}
            </button>
          )}
        </form>
        {commentError && <p role="alert" className="text-sm text-red-600">{commentError}</p>}
      </div>
    </article>
  )
}
