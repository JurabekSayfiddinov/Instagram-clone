"use client";

import { useRouter } from "next/navigation";
import CreatePostForm from "@/components/posts/CreatePostForm";

export default function NewPostPage() {
  const router = useRouter();

  return (
    <CreatePostForm onCreated={(post) => router.push(`/posts/${post.id}`)} />
  );
}
