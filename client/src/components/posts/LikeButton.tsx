"use client";

import { useState } from "react";
import { getErrorMessage, likePost, unlikePost } from "@/lib/post-api";
import type { Post } from "@/types/post";

type Props = {
  post: Post;
  onChange: (post: Post) => void;
};

export default function LikeButton({ post, onChange }: Props) {
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleClick = async () => {
    setIsLoading(true);
    setError("");

    try {
      if (post.likedByMe) {
        await unlikePost(post.id);
        onChange({ ...post, likedByMe: false, likesCount: post.likesCount - 1 });
      } else {
        await likePost(post.id);
        onChange({ ...post, likedByMe: true, likesCount: post.likesCount + 1 });
      }
    } catch (error) {
      setError(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div>
      <button
        type="button"
        onClick={handleClick}
        disabled={isLoading}
        aria-pressed={post.likedByMe}
        className="rounded-full bg-slate-800 px-4 py-2 text-sm font-semibold transition hover:bg-slate-700 disabled:opacity-50 aria-pressed:bg-rose-500/20 aria-pressed:text-rose-300"
      >
        {post.likedByMe ? "❤️" : "🤍"} Like · {post.likesCount}
      </button>

      {error && (
        <p role="alert" className="mt-2 text-sm text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
