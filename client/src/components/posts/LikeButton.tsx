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
        className="font-medium disabled:opacity-50"
      >
        {post.likedByMe ? "❤️" : "🤍"} Like · {post.likesCount}
      </button>

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}