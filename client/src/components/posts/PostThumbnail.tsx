"use client"

import { useState } from "react"
import Image from "next/image"
import { ImageOff, SquarePlay } from "lucide-react"
import type { Post } from "@/types/post"

export default function PostThumbnail({ post }: { post: Pick<Post, "imageUrl" | "videoUrl" | "caption"> }) {
  const [imageFailed, setImageFailed] = useState(false)
  const [videoFailed, setVideoFailed] = useState(false)
  const title = post.caption?.split("\n")[0]?.trim() || (post.videoUrl ? "Видео" : "Публикация")

  return (
    <>
      {!imageFailed ? (
        <Image src={post.imageUrl} alt={title} fill unoptimized className="object-cover" onError={() => setImageFailed(true)} />
      ) : post.videoUrl && !videoFailed ? (
        <video aria-label={title} src={post.videoUrl} muted playsInline preload="metadata" className="absolute inset-0 size-full object-cover"
          onError={() => setVideoFailed(true)} />
      ) : (
        <span className="absolute inset-0 grid place-items-center text-white/50" role="img" aria-label={title}><ImageOff size={24} /></span>
      )}
      {post.videoUrl && <SquarePlay aria-hidden="true" size={21} className="absolute top-2 right-2 rounded bg-black/60 p-0.5 text-white" />}
    </>
  )
}
