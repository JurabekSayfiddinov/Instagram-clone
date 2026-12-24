"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { createPost, getErrorMessage } from "@/lib/post-api";
import type { Post } from "@/types/post";

type Props = {
  onCreated: (post: Post) => void;
};

const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
const maxSize = 5 * 1024 * 1024;

export default function CreatePostForm({ onCreated }: Props) {
  const [image, setImage] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [caption, setCaption] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    return () => URL.revokeObjectURL(preview);
  }, [preview]);

  const handleImage = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    setImage(null);
    setPreview("");
    setError("");

    if (!file) {
      return;
    }

    if (!allowedTypes.includes(file.type)) {
      setError("Only JPEG, PNG and WEBP are allowed");
      return;
    }

    if (file.size > maxSize) {
      setError("Image must not exceed 5 MiB");
      return;
    }

    setImage(file);
    setPreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();

    if (!image) {
      setError("Image is required");
      return;
    }

    setIsLoading(true);
    setError("");

    try {
      const post = await createPost(image, caption);
      onCreated(post);
    } catch (error) {
      setError(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto flex w-full max-w-lg flex-col gap-4 rounded-lg border border-neutral-300 p-4"
    >
      <h2 className="text-lg font-semibold">New post</h2>

      <label className="flex flex-col gap-1 text-sm">
        Photo (JPEG, PNG or WEBP, up to 5 MiB)
        <input
          type="file"
          accept={allowedTypes.join(",")}
          onChange={handleImage}
          disabled={isLoading}
          className="w-full rounded border border-neutral-300 p-2"
        />
      </label>

      {preview && (
        <Image
          src={preview}
          alt="Preview"
          width={600}
          height={600}
          unoptimized
          className="h-auto max-h-96 w-full rounded object-contain"
        />
      )}

      <label className="flex flex-col gap-1 text-sm">
        Caption
        <textarea
          value={caption}
          onChange={(event) => setCaption(event.target.value)}
          maxLength={1000}
          rows={3}
          disabled={isLoading}
          className="rounded border border-neutral-300 p-2"
        />
      </label>

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={isLoading}
        className="rounded bg-blue-600 px-4 py-2 font-medium text-white disabled:opacity-50"
      >
        {isLoading ? "Uploading..." : "Share"}
      </button>
    </form>
  );
}