"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getCurrentUserId, getErrorMessage, getPost } from "@/lib/post-api";
import type { Post } from "@/types/post";
import CommentSection from "./CommentSection";
import PostCard from "./PostCard";

export default function PostDetails() {
  const { postId } = useParams<{ postId: string }>();
  const router = useRouter();
  const [post, setPost] = useState<Post | null>(null);
  const [currentUserId, setCurrentUserId] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([getPost(postId), getCurrentUserId()])
      .then(([post, userId]) => {
        setPost(post);
        setCurrentUserId(userId);
      })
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
      <p role="alert" className="p-4 text-center text-red-600">
        {error}
      </p>
    );
  }

  if (!post) {
    return <p className="p-4 text-center">Loading...</p>;
  }

  return (
    <main className="flex flex-col gap-6 p-4">
      <PostCard
        post={post}
        currentUserId={currentUserId}
        onChange={setPost}
        onDelete={() => router.replace("/")}
      />
      <CommentSection
        postId={post.id}
        currentUserId={currentUserId}
        onCountChange={handleCountChange}
      />
    </main>
  );
}