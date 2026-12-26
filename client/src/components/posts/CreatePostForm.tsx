"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { DragEvent, FormEvent } from "react";
import { ArrowLeft, Images, SquarePlay } from "lucide-react";
import { createPost, getErrorMessage } from "@/lib/post-api";
import type { Post } from "@/types/post";

type Props = {
  onCreated: (post: Post) => void;
  reel?: boolean;
};

const allowedTypes = ["image/jpeg", "image/png", "image/webp", "video/mp4"];

export default function CreatePostForm({ onCreated, reel = false }: Props) {
  const mediaTypes = reel ? ["video/mp4"] : allowedTypes;
  const [image, setImage] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [caption, setCaption] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    return () => URL.revokeObjectURL(preview);
  }, [preview]);

  const selectImage = (file: File | undefined) => {
    setImage(null);
    setPreview("");
    setError("");

    if (!file) {
      return;
    }

    if (!mediaTypes.includes(file.type)) {
      setError(reel ? "Для Reels выберите MP4." : "Выбери JPEG, PNG, WEBP или MP4.");
      return;
    }

    const sizeLimit = file.type === "video/mp4" ? 20 : 5;
    if (file.size > sizeLimit * 1024 * 1024) {
      setError(`Максимальный размер файла — ${sizeLimit} МиБ.`);
      return;
    }

    setImage(file);
    setPreview(URL.createObjectURL(file));
  };

  const handleDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    if (!isLoading) selectImage(event.dataTransfer.files[0]);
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
      const post = await createPost(image, caption, reel);
      onCreated(post);
    } catch (error) {
      setError(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="mx-auto w-full md:max-w-[760px] overflow-hidden bg-[#181c20] text-white md:rounded-2xl">
      <header className="relative grid min-h-14 place-items-center border-b border-white/10 px-24 md:min-h-14">
        <Link href="/" aria-label="Назад" className="absolute left-2 grid size-10 place-items-center md:hidden"><ArrowLeft size={24} /></Link>
        <h1 className="text-center text-base font-semibold">{reel ? "Создание Reel" : "Создание публикации"}</h1>
        {image && (
          <button type="submit" disabled={isLoading} className="absolute inset-y-0 right-2 px-2 text-sm font-semibold text-[#8da4ff] disabled:opacity-50">
            {isLoading ? "Загрузка…" : "Поделиться"}
          </button>
        )}
      </header>

      <label onDragOver={(event) => event.preventDefault()} onDrop={handleDrop} className={`grid cursor-pointer justify-items-center gap-4 text-center focus-within:outline focus-within:outline-1 focus-within:outline-[#8da4ff] ${preview ? "px-4 pt-4 pb-3" : "min-h-[380px] content-center px-4 py-10 md:min-h-[min(620px,calc(100dvh-12rem))]"}`}>
        {preview ? image?.type === "video/mp4" ? (
          <video src={preview} muted controls playsInline className="max-h-80 w-full rounded-lg bg-black object-contain" />
        ) : (
          <Image src={preview} alt="Предпросмотр публикации" width={600} height={600} unoptimized className="h-auto max-h-80 w-full rounded-lg bg-black object-contain" />
        ) : (
          <>
            <span aria-hidden="true" className="relative mb-1 block h-16 w-20">
              <Images size={52} strokeWidth={1.35} />
              <SquarePlay size={42} strokeWidth={1.35} className="absolute right-0 bottom-0 bg-[#181c20]" />
            </span>
            <span className="text-lg">{reel ? "Перетащите видео сюда" : "Перетащите фото или видео сюда"}</span>
          </>
        )}
        <span className="rounded-lg bg-[#4a5df9] px-4 py-2 text-sm font-semibold">{image ? "Выбрать другой файл" : "Выбрать на компьютере"}</span>
        <input type="file" accept={mediaTypes.join(",")} onChange={(event) => selectImage(event.target.files?.[0])} disabled={isLoading} className="sr-only" />
      </label>

      {image && (
        <label className="flex flex-col gap-2 border-t border-white/10 px-4 py-3 text-sm font-medium">
          Подпись
          <textarea value={caption} onChange={(event) => setCaption(event.target.value)} maxLength={1000} rows={3} disabled={isLoading} className="rounded-lg border border-white/15 bg-transparent p-3 text-base outline-offset-2" />
        </label>
      )}

      {error && <p role="alert" className="border-t border-white/10 px-4 py-3 text-sm text-red-400">{error}</p>}
    </form>
  );
}
