"use client";

import { useEffect, useRef, useState, type DragEvent } from "react";
import { ArrowLeft, CircleCheck, X } from "lucide-react";
import { createPost, getErrorMessage } from "@/lib/post-api";
import { useAuth } from "@/context/AuthProvider";
import Avatar from "@/components/posts/Avatar";
import type { Post } from "@/types/post";

const ALLOWED = ["image/jpeg", "image/png", "image/webp"];
const MAX_SIZE = 5 * 1024 * 1024;
const MAX_CAPTION = 1000;

type Step = "pick" | "caption" | "sharing" | "done";

function MediaIcon() {
  return (
    <svg width="96" height="77" viewBox="0 0 97 77" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" aria-hidden>
      <path d="M16.7 9.2 52.6 4.4a6 6 0 0 1 6.7 5.1l1.2 9" />
      <rect x="4" y="18" width="52" height="40" rx="6" transform="rotate(-6 4 18)" />
      <circle cx="17" cy="29" r="4.5" />
      <path d="m7 50 12-12 10 9 9-8 18 16" />
      <rect x="42" y="27" width="50" height="44" rx="7" transform="rotate(5 42 27)" fill="#262626" />
      <path d="M61 41v20l17-10z" />
    </svg>
  );
}

/** Instagram-style "Создание публикации" dialog. */
export default function CreatePostModal({ onClose, onCreated }: { onClose: () => void; onCreated: (post: Post) => void }) {
  const { user } = useAuth();
  const inputRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>("pick");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [caption, setCaption] = useState("");
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState<Post | null>(null);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && step !== "sharing") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, step]);

  function choose(next: File | undefined) {
    setError("");
    if (!next) return;
    if (!ALLOWED.includes(next.type)) { setError("Этот файл не поддерживается. Выберите фото JPEG, PNG или WEBP."); return; }
    if (next.size > MAX_SIZE) { setError("Фото слишком большое. Максимум 5 МБ."); return; }
    setFile(next);
    setPreview(URL.createObjectURL(next));
    setStep("caption");
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    choose(e.dataTransfer.files?.[0]);
  }

  async function share() {
    if (!file || step === "sharing") return;
    setStep("sharing");
    setError("");
    try {
      const post = await createPost(file, caption.trim());
      setCreated(post);
      setStep("done");
    } catch (err) {
      setError(getErrorMessage(err));
      setStep("caption");
    }
  }

  function back() {
    setStep("pick");
    setFile(null);
    setPreview("");
    setError("");
  }

  const title = step === "done" ? "Публикация опубликована" : step === "sharing" ? "Публикация…" : "Создание публикации";
  const wide = step === "caption";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-0 md:p-6" onClick={() => step !== "sharing" && onClose()}>
      <button type="button" onClick={onClose} aria-label="Закрыть" className="absolute top-3 right-3 hidden size-10 place-items-center text-white md:grid">
        <X size={30} />
      </button>

      <div
        role="dialog"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className={`flex h-full w-full flex-col overflow-hidden bg-[#262626] text-[#f5f5f5] md:h-[min(80vh,750px)] md:rounded-xl ${wide ? "md:w-[min(92vw,1100px)]" : "md:w-[min(92vw,700px)]"}`}
      >
        <header className="grid h-[44px] shrink-0 grid-cols-[64px_1fr_64px] items-center border-b border-[#363636] px-2">
          {step === "caption" ? (
            <button type="button" onClick={back} aria-label="Назад" className="grid size-10 place-items-center"><ArrowLeft size={24} /></button>
          ) : (
            <button type="button" onClick={onClose} aria-label="Закрыть" className="grid size-10 place-items-center md:invisible"><X size={24} /></button>
          )}
          <h2 className="truncate text-center font-semibold">{title}</h2>
          {step === "caption" ? (
            <button type="button" onClick={() => void share()} className="justify-self-end px-2 text-sm font-semibold text-[#85a1ff] hover:text-white">Поделиться</button>
          ) : <span />}
        </header>

        {step === "pick" && (
          <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={`flex flex-1 flex-col items-center justify-center gap-5 p-6 text-center transition-colors ${dragging ? "bg-[#363636]" : ""}`}
          >
            <MediaIcon />
            <p className="text-xl">{dragging ? "Отпустите, чтобы загрузить" : "Перетащите сюда фото"}</p>
            <button type="button" onClick={() => inputRef.current?.click()} className="rounded-lg bg-[#4a5df9] px-4 py-2 text-sm font-semibold text-white hover:bg-[#3b4ee0]">
              <span className="md:hidden">Выбрать из галереи</span>
              <span className="hidden md:inline">Выбрать на компьютере</span>
            </button>
            {error && <p role="alert" className="max-w-sm text-sm text-[#ed4956]">{error}</p>}
            <input ref={inputRef} type="file" accept={ALLOWED.join(",")} hidden onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ""; }} />
          </div>
        )}

        {(step === "caption" || step === "sharing") && preview && (
          <div className="flex min-h-0 flex-1 flex-col md:flex-row">
            <div className="relative min-h-[45vh] flex-1 bg-black md:min-h-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={preview} alt="Предпросмотр" className="absolute inset-0 size-full object-contain" />
              {step === "sharing" && (
                <div className="absolute inset-0 grid place-items-center bg-black/50">
                  <span className="size-12 animate-spin rounded-full border-4 border-white/20 border-t-[#feda75]" />
                </div>
              )}
            </div>
            <div className="flex w-full shrink-0 flex-col border-t border-[#363636] md:w-[340px] md:border-t-0 md:border-l">
              {user && (
                <div className="flex items-center gap-3 px-4 py-4">
                  <span className="size-7 overflow-hidden rounded-full [&>*]:size-7 [&>*]:text-xs"><Avatar author={user} /></span>
                  <span className="text-sm font-semibold">{user.username}</span>
                </div>
              )}
              <textarea
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                maxLength={MAX_CAPTION}
                disabled={step === "sharing"}
                placeholder="Добавьте подпись…"
                rows={6}
                className="min-h-32 flex-1 resize-none bg-transparent px-4 text-[15px] outline-none placeholder:text-[#a8a8a8] md:min-h-0"
              />
              <p className="border-b border-[#363636] px-4 py-2 text-right text-xs text-[#a8a8a8]">{caption.length.toLocaleString("ru-RU")}/{MAX_CAPTION.toLocaleString("ru-RU")}</p>
              {error && <p role="alert" className="px-4 py-3 text-sm text-[#ed4956]">{error}</p>}
            </div>
          </div>
        )}

        {step === "done" && (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
            <span className="grid size-24 place-items-center rounded-full bg-gradient-to-tr from-[#feda75] via-[#d62976] to-[#4f5bd5]">
              <span className="grid size-[88px] place-items-center rounded-full bg-[#262626]"><CircleCheck size={48} strokeWidth={1.5} /></span>
            </span>
            <p className="text-xl">Ваша публикация опубликована.</p>
            <button type="button" onClick={() => created && onCreated(created)} className="rounded-lg bg-[#4a5df9] px-4 py-2 text-sm font-semibold text-white hover:bg-[#3b4ee0]">
              Посмотреть публикацию
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
