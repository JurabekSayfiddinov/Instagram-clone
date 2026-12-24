"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import CreatePostForm from "@/components/posts/CreatePostForm";

export default function Home() {
  const router = useRouter();
  const [message, setMessage] = useState("");

  const handleLogin = async () => {
    const response = await fetch("http://localhost:4000/api/auth/login", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "fotima@test.com",
        password: "Test12345",
      }),
    });

    setMessage(response.ok ? "OK" : "Error");
  };

  return (
    <main className="flex flex-col items-center gap-4 p-4">
      <button
        type="button"
        onClick={handleLogin}
        className="rounded bg-green-600 px-4 py-2 text-white"
      >
        Login {message}
      </button>
      <CreatePostForm onCreated={(post) => router.push(`/posts/${post.id}`)} />
    </main>
  );
}
