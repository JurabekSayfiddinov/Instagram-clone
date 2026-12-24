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
      className="mx-auto flex w-full max-w-xl flex-col gap-5 rounded-2xl bg-[#1a1d29] p-5 text-white ring-1 ring-slate-700"
    >
      <h2 className="text-xl font-bold">New post</h2>

      <label className="flex cursor-pointer flex-col items-center gap-1 rounded-xl border-2 border-dashed border-slate-700 bg-[#11131b] p-6 text-center transition focus-within:border-violet-500 hover:border-violet-500">
        <span className="font-semibold text-violet-400">
          {image ? "Change photo" : "Choose a photo"}
        </span>
        <span className="text-sm break-all text-slate-400">
          {image ? image.name : "JPEG, PNG or WEBP, up to 5 MiB"}
        </span>
        <input
          type="file"
          accept={allowedTypes.join(",")}
          onChange={handleImage}
          disabled={isLoading}
          className="sr-only"
        />
      </label>

      {preview && (
        <Image
          src={preview}
          alt="Preview"
          width={600}
          height={600}
          unoptimized
          className="h-auto max-h-96 w-full rounded-xl bg-slate-800 object-contain"
        />
      )}

      <label className="flex flex-col gap-2 text-sm font-medium">
        Caption
        <textarea
          value={caption}
          onChange={(event) => setCaption(event.target.value)}
          maxLength={1000}
          rows={3}
          disabled={isLoading}
          className="rounded-xl border border-slate-700 bg-[#11131b] p-3 text-base font-normal outline-none focus:border-violet-500"
        />
      </label>

      {error && (
        <p
          role="alert"
          className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-400"
        >
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={isLoading}
        className="rounded-xl bg-violet-600 px-4 py-3 font-semibold text-white transition hover:bg-violet-500 disabled:opacity-50"
      >
        {isLoading ? "Uploading..." : "Share"}
      </button>
    </form>
  );
}
