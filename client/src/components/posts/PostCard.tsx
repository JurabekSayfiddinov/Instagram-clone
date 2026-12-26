"use client";

import { useState } from "react";
import Link from "next/link";
import { Bookmark, Ellipsis, Heart, MessageCircle, Repeat2 } from "lucide-react";
import Avatar from "./Avatar";
import ConfirmDialog from "./ConfirmDialog";
import ShareModal from "./ShareModal";
import { DirectIcon } from "@/components/AppNav";
import { deletePost, getErrorMessage, likePost, repostPost, unlikePost, unrepostPost, updatePost } from "@/lib/post-api";
import type { Post } from "@/types/post";

type Props = {
  post: Post;
  currentUserId: string;
  onChange: (post: Post) => void;
  onDelete: (postId: string) => void;
};

const CAPTION_PREVIEW = 120;

function ago(date: string) {
  const mins = Math.floor((Date.now() - new Date(date).getTime()) / 60000);
  if (mins < 1) return "сейчас";
  if (mins < 60) return `${mins} мин.`;
  const h = Math.floor(mins / 60);
  if (h < 24) return `${h} ч.`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d} дн.`;
  return new Date(date).toLocaleDateString("ru-RU", { day: "numeric", month: "long" });
}

const count = (n: number) => (n > 0 ? n.toLocaleString("ru-RU") : "");

export default function PostCard({ post, currentUserId, onChange, onDelete }: Props) {
  const { author } = post;
  const isOwn = author.id === currentUserId;
  const profile = `/${encodeURIComponent(author.username)}`;

  const [busy, setBusy] = useState<"like" | "repost" | null>(null);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [burst, setBurst] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [saved, setSaved] = useState(false);

  async function toggleLike(onlyLike = false) {
    if (busy) return;
    if (onlyLike && post.likedByMe) return;
    setBusy("like");
    setError("");
    try {
      if (post.likedByMe) {
        await unlikePost(post.id);
        onChange({ ...post, likedByMe: false, likesCount: post.likesCount - 1 });
      } else {
        await likePost(post.id);
        onChange({ ...post, likedByMe: true, likesCount: post.likesCount + 1 });
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  async function toggleRepost() {
    if (busy || isOwn) return;
    setBusy("repost");
    setError("");
    try {
      const state = post.repostedByMe ? await unrepostPost(post.id) : await repostPost(post.id);
      onChange({ ...post, ...state });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  function doubleTap() {
    setBurst(true);
    setTimeout(() => setBurst(false), 800);
    void toggleLike(true);
  }

  async function saveCaption() {
    setError("");
    try {
      onChange(await updatePost(post.id, draft));
      setEditing(false);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  async function remove() {
    setConfirmDelete(false);
    try {
      await deletePost(post.id);
      onDelete(post.id);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  async function copyLink() {
    setMenuOpen(false);
    try { await navigator.clipboard.writeText(`${window.location.origin}/posts/${post.id}`); } catch {}
  }

  const caption = post.caption ?? "";
  const long = caption.length > CAPTION_PREVIEW;

  return (
    <article className="mx-auto w-full max-w-[470px] border-b border-[#262626] pb-4 text-[#f5f5f5]">
      {post.repostedBy && (
        <p className="flex items-center gap-2 px-3 pt-3 text-xs font-semibold text-[#a8a8a8] md:px-0">
          <Repeat2 size={14} /> {post.repostedBy} сделал(-а) репост
        </p>
      )}

      <header className="flex items-center gap-3 px-3 py-3 md:px-0">
        <Link href={profile} className="grid size-[38px] shrink-0 place-items-center rounded-full bg-gradient-to-tr from-[#feda75] via-[#d62976] to-[#4f5bd5] p-[2px]">
          <span className="grid size-full place-items-center overflow-hidden rounded-full bg-[#0c1014] p-[2px] [&>*]:size-full [&>*]:text-xs"><Avatar author={author} /></span>
        </Link>
        <div className="min-w-0 flex-1 text-sm leading-4">
          <p className="truncate">
            <Link href={profile} className="font-semibold hover:text-[#a8a8a8]">{author.username}</Link>
            <span className="text-[#a8a8a8]"> • </span>
            <Link href={`/posts/${post.id}`} className="text-[#a8a8a8]"><time dateTime={post.createdAt}>{ago(post.createdAt)}</time></Link>
          </p>
          {author.fullName && <p className="truncate pt-0.5 text-xs text-[#a8a8a8]">{author.fullName}</p>}
        </div>
        <button type="button" onClick={() => setMenuOpen(true)} aria-label="Ещё" className="grid size-8 place-items-center"><Ellipsis size={22} /></button>
      </header>

      <div className="relative overflow-hidden bg-black md:rounded-[4px] md:border md:border-[#262626]" onDoubleClick={doubleTap}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={post.imageUrl} alt={caption || `Фото ${author.username}`} className="max-h-[585px] w-full object-cover select-none" draggable={false} />
        {burst && (
          <Heart size={110} className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-ping fill-white text-white drop-shadow-xl" />
        )}
      </div>

      <div className="flex items-center gap-4 px-3 pt-3 md:px-0">
        <button type="button" onClick={() => void toggleLike()} disabled={busy === "like"} aria-pressed={post.likedByMe} aria-label="Нравится" className="flex items-center gap-1.5 text-sm font-semibold transition-transform active:scale-90">
          <Heart size={26} className={post.likedByMe ? "fill-[#ff3040] text-[#ff3040]" : "hover:text-[#a8a8a8]"} />
          {count(post.likesCount)}
        </button>
        <Link href={`/posts/${post.id}`} aria-label="Комментировать" className="flex items-center gap-1.5 text-sm font-semibold">
          <MessageCircle size={26} className="-scale-x-100 hover:text-[#a8a8a8]" />
          {count(post.commentsCount)}
        </Link>
        <button
          type="button"
          onClick={() => void toggleRepost()}
          disabled={busy === "repost" || isOwn}
          aria-pressed={!!post.repostedByMe}
          aria-label="Репост"
          title={isOwn ? "Нельзя сделать репост своей публикации" : "Репост"}
          className="flex items-center gap-1.5 text-sm font-semibold disabled:cursor-default"
        >
          <Repeat2 size={26} className={post.repostedByMe ? "text-[#4ade80]" : isOwn ? "text-[#a8a8a8]" : "hover:text-[#a8a8a8]"} />
          {count(post.repostsCount ?? 0)}
        </button>
        <button type="button" onClick={() => setShareOpen(true)} aria-label="Поделиться" className="flex items-center hover:text-[#a8a8a8]">
          <DirectIcon size={25} />
        </button>
        <button type="button" onClick={() => setSaved((s) => !s)} aria-pressed={saved} aria-label="Сохранить" className="ml-auto">
          <Bookmark size={25} className={saved ? "fill-current" : "hover:text-[#a8a8a8]"} />
        </button>
      </div>

      <div className="grid gap-1 px-3 pt-2 text-sm md:px-0">
        {editing ? (
          <div className="grid gap-2">
            <textarea value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={1000} rows={3} className="resize-none rounded-lg border border-[#363636] bg-transparent p-2 outline-none focus:border-[#a8a8a8]" />
            <div className="flex gap-3 text-sm font-semibold">
              <button type="button" onClick={() => void saveCaption()} className="text-[#85a1ff]">Сохранить</button>
              <button type="button" onClick={() => setEditing(false)} className="text-[#a8a8a8]">Отмена</button>
            </div>
          </div>
        ) : caption ? (
          <p className="break-words whitespace-pre-wrap">
            <Link href={profile} className="font-semibold">{author.username}</Link>{" "}
            {long && !expanded ? <>{caption.slice(0, CAPTION_PREVIEW).trimEnd()}… <button type="button" onClick={() => setExpanded(true)} className="text-[#a8a8a8]">ещё</button></> : caption}
          </p>
        ) : null}
        {post.commentsCount > 0 && (
          <Link href={`/posts/${post.id}`} className="text-[#a8a8a8]">
            {post.commentsCount === 1 ? "Посмотреть 1 комментарий" : `Посмотреть все комментарии (${post.commentsCount})`}
          </Link>
        )}
        {error && <p role="alert" className="text-[#ed4956]">{error}</p>}
      </div>

      {menuOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/65 p-6" onClick={() => setMenuOpen(false)}>
          <div className="w-full max-w-[400px] overflow-hidden rounded-xl bg-[#262626] text-center text-sm" onClick={(e) => e.stopPropagation()}>
            {isOwn && (
              <>
                <button type="button" onClick={() => { setMenuOpen(false); setConfirmDelete(true); }} className="h-12 w-full border-b border-[#363636] font-bold text-[#ed4956]">Удалить</button>
                <button type="button" onClick={() => { setMenuOpen(false); setDraft(caption); setEditing(true); }} className="h-12 w-full border-b border-[#363636]">Редактировать</button>
              </>
            )}
            <Link href={`/posts/${post.id}`} onClick={() => setMenuOpen(false)} className="grid h-12 w-full place-items-center border-b border-[#363636]">Перейти к публикации</Link>
            <button type="button" onClick={() => { setMenuOpen(false); setShareOpen(true); }} className="h-12 w-full border-b border-[#363636]">Поделиться…</button>
            <button type="button" onClick={() => void copyLink()} className="h-12 w-full border-b border-[#363636]">Копировать ссылку</button>
            <button type="button" onClick={() => setMenuOpen(false)} className="h-12 w-full">Отмена</button>
          </div>
        </div>
      )}

      {confirmDelete && <ConfirmDialog title="Удалить публикацию?" onConfirm={() => void remove()} onCancel={() => setConfirmDelete(false)} />}
      {shareOpen && <ShareModal post={post} onClose={() => setShareOpen(false)} />}
    </article>
  );
}
