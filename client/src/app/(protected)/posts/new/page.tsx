"use client";

import { useRouter } from "next/navigation";
import CreatePostModal from "@/components/posts/CreatePostModal";

export default function NewPostPage() {
  const router = useRouter();

  return (
    <CreatePostModal
      onClose={() => (window.history.length > 1 ? router.back() : router.push("/"))}
      onCreated={(post) => router.push(`/posts/${post.id}`)}
    />
  );
}
