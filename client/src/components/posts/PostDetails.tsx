"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthProvider";
import { getErrorMessage, getPost } from "@/lib/post-api";
import type { Post } from "@/types/post";
import PostCard from "./PostCard";

export default function PostDetails() {
  const { postId } = useParams<{ postId: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [post, setPost] = useState<Post | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getPost(postId)
      .then(setPost)
      .catch((error) => setError(getErrorMessage(error)));
  }, [postId]);

  const handleCountChange = (change: number) => {
    setPost(
      (current) =>
        current && {
          ...current,
          commentsCount: current.commentsCount + change,
        }
    );
  };

  if (error) {
    return (
      <p role="alert" className="p-4 text-center text-red-400">
        {error}
      </p>
    );
  }

  if (!post || !user) {
    return <p className="p-4 text-center">Loading...</p>;
  }

  return (
    <PostCard
      post={post}
      currentUserId={user.id}
      onChange={(update) => setPost((current) => current && update(current))}
      onCountChange={handleCountChange}
      onDelete={() => router.replace("/")}
    />
  );
}
