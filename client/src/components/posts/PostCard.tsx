"use client";

import Image from "next/image";
import Link from "next/link";
import Avatar from "./Avatar";
import LikeButton from "./LikeButton";
import PostActions from "./PostActions";
import type { Post } from "@/types/post";

type Props = {
  post: Post;
  currentUserId: string;
  onChange: (post: Post) => void;
  onDelete: (postId: string) => void;
};

export default function PostCard({
  post,
  currentUserId,
  onChange,
  onDelete,
}: Props) {
  const { author } = post;

  return (
    <article className="mx-auto w-full max-w-xl overflow-hidden rounded-2xl bg-[#1a1d29] text-white ring-1 ring-slate-700">
      <header className="flex items-center gap-3 p-4">
        <Avatar author={author} />

        <Link
          href={`/${author.username}`}
          className="font-semibold hover:underline"
        >
          {author.username}
        </Link>

        <time
          dateTime={post.createdAt}
          className="ml-auto text-sm text-slate-400"
        >
          {new Date(post.createdAt).toLocaleDateString("en-GB")}
        </time>
      </header>

      <Image
        src={post.imageUrl}
        alt={post.caption || `Photo by ${author.username}`}
        width={600}
        height={600}
        unoptimized
        className="h-auto max-h-[80vh] w-full bg-slate-800 object-contain"
      />

      <div className="flex flex-col gap-4 p-4">
        <div className="flex flex-wrap items-start gap-2">
          <LikeButton post={post} onChange={onChange} />
          <Link
            href={`/posts/${post.id}`}
            className="rounded-full bg-slate-800 px-4 py-2 text-sm font-semibold transition hover:bg-slate-700"
          >
            💬 Comments · {post.commentsCount}
          </Link>
        </div>

        {post.caption && (
          <p className="break-words whitespace-pre-wrap">{post.caption}</p>
        )}

        {author.id === currentUserId && (
          <PostActions post={post} onChange={onChange} onDelete={onDelete} />
        )}
      </div>
    </article>
  );
}
