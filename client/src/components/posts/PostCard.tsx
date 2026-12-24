"use client";

import Image from "next/image";
import Link from "next/link";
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
    <article className="mx-auto w-full max-w-lg overflow-hidden rounded-lg border border-neutral-300">
      <header className="flex items-center gap-3 p-4">
        {author.avatarUrl ? (
          <Image
            src={author.avatarUrl}
            alt=""
            width={40}
            height={40}
            unoptimized
            className="size-10 rounded-full object-cover"
          />
        ) : (
          <span className="flex size-10 items-center justify-center rounded-full bg-neutral-300 font-semibold text-neutral-800 uppercase">
            {author.username[0]}
          </span>
        )}

        <Link href={`/${author.username}`} className="font-semibold">
          {author.username}
        </Link>

        <time dateTime={post.createdAt} className="ml-auto text-sm">
          {new Date(post.createdAt).toLocaleDateString("en-GB")}
        </time>
      </header>

      <Image
        src={post.imageUrl}
        alt={post.caption || `Photo by ${author.username}`}
        width={600}
        height={600}
        unoptimized
        className="h-auto w-full"
      />

      <div className="flex flex-col gap-3 p-4">
        <div className="flex gap-6">
          <LikeButton post={post} onChange={onChange} />
          <Link href={`/posts/${post.id}`} className="font-medium">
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