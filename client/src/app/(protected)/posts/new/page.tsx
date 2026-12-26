"use client";

import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import CreatePostForm from "@/components/posts/CreatePostForm";

export default function NewPostPage() {
  return <Suspense fallback={<p role="status">Загрузка…</p>}><PostComposer /></Suspense>;
}

function PostComposer() {
  const router = useRouter();
  const reel = useSearchParams().get("media") === "reel";

  return (
    <CreatePostForm key={String(reel)} reel={reel} onCreated={(post) => router.push(`/posts/${post.id}`)} />
  );
}
