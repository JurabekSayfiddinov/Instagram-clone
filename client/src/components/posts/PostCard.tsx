"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Ellipsis, MessageCircle, Plus, Send } from "lucide-react";
import { useState } from "react";
import Avatar from "./Avatar";
import CommentSection from "./CommentSection";
import LikeButton from "./LikeButton";
import PostActions from "./PostActions";
import RepostButton from "./RepostButton";
import SavePostButton from "./SavePostButton";
import feedStyles from "@/components/feed/Feed.module.css";
import type { Post } from "@/types/post";

type Props = {
  post: Post;
  currentUserId: string;
  onChange: (update: (post: Post) => Post) => void;
  onCountChange: (amount: number) => void;
  onDelete: (postId: string) => void;
};

export default function PostCard({
  post,
  currentUserId,
  onChange,
  onCountChange,
  onDelete,
}: Props) {
  const { author } = post;
  const authorHref = `/${encodeURIComponent(author.username)}`;
  const [shareStatus, setShareStatus] = useState("");

  const handleShare = async () => {
    setShareStatus("");
    try {
      if (navigator.share) {
        await navigator.share({ url: window.location.href });
      } else {
        await navigator.clipboard.writeText(window.location.href);
        setShareStatus("Ссылка скопирована.");
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setShareStatus("Не удалось поделиться публикацией.");
    }
  };

  return (
    <>
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-white/10 bg-[#0c1014] px-3 md:hidden">
        <Link href="/" aria-label="Назад" className="grid size-10 place-items-center"><ArrowLeft size={24} /></Link>
        <span className="font-semibold">Публикация</span>
        <Link href="/posts/new" aria-label="Создать публикацию" className="grid size-10 place-items-center"><Plus size={22} /></Link>
      </header>
      <article className="mx-auto grid w-full max-w-[1160px] bg-[#0c1014] md:max-h-[calc(100dvh-6rem)] md:min-h-[480px] md:grid-cols-[minmax(0,1.4fr)_minmax(280px,1fr)] md:grid-rows-[auto_minmax(0,1fr)] md:overflow-hidden md:rounded-lg md:border md:border-white/10">
        <div className="flex min-h-0 items-center justify-center bg-black md:row-span-2">
          {post.videoUrl ? <video src={post.videoUrl} poster={post.imageUrl} className="h-full w-full object-contain" controls playsInline preload="metadata" /> : <Image
            src={post.imageUrl}
            alt={post.caption || `Фото автора ${author.username}`}
            width={680}
            height={680}
            unoptimized
            className="h-auto max-h-[68dvh] w-full object-contain md:max-h-[calc(100dvh-6rem)]"
          />}
        </div>

        <header className="order-first flex min-h-14 items-center gap-3 border-b border-white/10 px-4 md:order-none md:col-start-2 md:row-start-1">
          <Avatar author={author} />
          <Link href={authorHref} className="min-w-0 truncate text-sm font-semibold hover:underline">{author.username}</Link>
          <details className="relative ml-auto shrink-0">
            <summary aria-label="Действия с публикацией" className="grid size-10 cursor-pointer list-none place-items-center [&::-webkit-details-marker]:hidden"><Ellipsis size={23} /></summary>
            <div className="absolute top-full right-0 z-10 grid w-48 gap-2 rounded-xl border border-white/10 bg-[#212328] p-2 text-sm">
              <button type="button" onClick={handleShare} className="rounded px-2 py-2 text-left hover:bg-white/5">Поделиться публикацией</button>
              {author.id === currentUserId && (
                <PostActions
                  post={post}
                  onChange={(changed) => onChange((current) => ({ ...current, caption: changed.caption, updatedAt: changed.updatedAt, taggedUsernames: changed.taggedUsernames }))}
                  onDelete={onDelete}
                />
              )}
            </div>
          </details>
        </header>

        <CommentSection
          postId={post.id}
          currentUserId={currentUserId}
          onCountChange={onCountChange}
          caption={post.caption}
          author={author}
          actions={(
            <>
              <div className="flex min-h-11 items-center gap-3">
                <div className={feedStyles.like}>
                  <LikeButton post={post} onChange={(changed) => onChange((current) => ({ ...current, likedByMe: changed.likedByMe, likesCount: changed.likesCount }))} />
                </div>
                <a href="#post-comment" aria-label="Комментировать" className="grid size-9 place-items-center"><MessageCircle size={23} /></a>
                <RepostButton post={post} onChange={(changed) => onChange((current) => ({ ...current, ...changed }))} />
                <button type="button" aria-label="Поделиться" onClick={handleShare} className="grid size-9 place-items-center"><Send size={22} /></button>
                <SavePostButton postId={post.id} saved={post.savedByMe} onChange={(savedByMe) => onChange((current) => ({ ...current, savedByMe }))} />
              </div>
              {!!post.taggedUsernames?.length && <ul aria-label="Отмеченные пользователи" className="flex flex-wrap gap-2 text-sm">{post.taggedUsernames.map((username) => <li key={username}><Link href={"/" + encodeURIComponent(username)} className="hover:underline">@{username}</Link></li>)}</ul>}
              <p className="text-sm font-semibold">Отметки «Нравится» · {post.likesCount.toLocaleString("ru-RU")}</p>
              <time dateTime={post.createdAt} className="text-xs text-[#a8afb8]">{new Date(post.createdAt).toLocaleDateString("ru-RU")}</time>
              {shareStatus && <p role="status" className="text-xs">{shareStatus}</p>}
            </>
          )}
        />
      </article>
    </>
  );
}
