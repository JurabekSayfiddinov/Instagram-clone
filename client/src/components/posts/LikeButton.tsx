"use client";

import { useState } from "react";
import { Heart } from "lucide-react";
import { getErrorMessage, likePost, unlikePost } from "@/lib/post-api";
import type { Post } from "@/types/post";

type Props = {
  post: Post;
  onChange: (post: Post) => void;
  placement?: "feed" | "reel";
};

export default function LikeButton({ post, onChange, placement }: Props) {
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [pendingLike, setPendingLike] = useState<boolean | null>(null);
  const liked = pendingLike ?? post.likedByMe;
  const count = post.likesCount + (pendingLike === null || liked === post.likedByMe ? 0 : liked ? 1 : -1);

  const handleClick = async () => {
    setIsLoading(true);
    setError("");
    setPendingLike(!post.likedByMe);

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
      setPendingLike(null);
    }
  };

  return (
    <div>
      <button
        type="button"
        onClick={handleClick}
        aria-label={liked ? "Убрать отметку Нравится" : "Нравится"}
        disabled={isLoading}
        aria-pressed={liked}
        className={placement ? `${placement === "reel" ? "grid justify-items-center gap-1" : "flex items-center gap-1.5"} min-h-10 min-w-10 rounded-lg px-1 tabular-nums hover:bg-white/5` : "rounded-full bg-slate-800 px-4 py-2 text-sm font-semibold transition hover:bg-slate-700 aria-pressed:bg-rose-500/20 aria-pressed:text-rose-300"}
      >
        {placement ? <><Heart size={25} className={liked ? "fill-rose-500 text-rose-500" : undefined} /><span className="text-xs">{Math.max(0, count).toLocaleString("ru-RU")}</span></> : <>{liked ? "❤️" : "🤍"} Like · {Math.max(0, count)}</>}
      </button>

      {error && (
        <p role="alert" className="mt-2 text-sm text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
