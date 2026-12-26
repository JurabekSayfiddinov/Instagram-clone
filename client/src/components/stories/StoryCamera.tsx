"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Image as ImageIcon, RefreshCcw, Users, X, ZapOff, Zap, ChevronDown, LayoutGrid } from "lucide-react";
import { api } from "@/lib/api";
import StoryArchive from "./StoryArchive";

type Props = {
  onClose: () => void;
  onPublished: () => void;
};

// Squircle shape like Instagram "moment" snapshots
const SHAPE = "rounded-[38%/30%]";

export default function StoryCamera({ onClose, onPublished }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [facing, setFacing] = useState<"user" | "environment">("user");
  const [flash, setFlash] = useState(false);
  const [cameraError, setCameraError] = useState(false);
  const [shot, setShot] = useState<{ blob: Blob; url: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [archiveOpen, setArchiveOpen] = useState(false);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  // Start camera
  useEffect(() => {
    if (shot) return;
    let cancelled = false;
    setCameraError(false);

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(true);
      return;
    }

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: facing, width: { ideal: 1080 }, height: { ideal: 1440 } }, audio: false })
      .then((stream) => {
        if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return; }
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
      })
      .catch(() => !cancelled && setCameraError(true));

    return () => { cancelled = true; stopCamera(); };
  }, [facing, shot, stopCamera]);

  // Free preview URL
  useEffect(() => () => { if (shot) URL.revokeObjectURL(shot.url); }, [shot]);

  // Esc closes
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function capture() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d")!;
    if (facing === "user") { ctx.translate(canvas.width, 0); ctx.scale(-1, 1); }
    ctx.drawImage(video, 0, 0);
    if (flash) { ctx.fillStyle = "rgba(255,255,255,0.12)"; ctx.fillRect(0, 0, canvas.width, canvas.height); }
    canvas.toBlob((blob) => {
      if (!blob) return;
      stopCamera();
      setShot({ blob, url: URL.createObjectURL(blob) });
    }, "image/jpeg", 0.9);
  }

  function pickFile(file: File | undefined) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { setError("Фото должно быть меньше 5 МБ."); return; }
    stopCamera();
    setShot({ blob: file, url: URL.createObjectURL(file) });
  }

  async function publish() {
    if (!shot || sending) return;
    setSending(true);
    setError("");
    try {
      const form = new FormData();
      form.append("image", shot.blob, "story.jpg");
      await api.post("/stories", form);
      onPublished();
      onClose();
    } catch {
      setError("Не удалось опубликовать. Попробуйте ещё раз.");
      setSending(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black text-white">
      {/* Flash overlay while shooting */}
      {flash && !shot && <div className="pointer-events-none absolute inset-0 z-0 bg-white/5" />}

      <header className="relative z-10 flex h-14 items-center gap-3 px-4 pt-[env(safe-area-inset-top)]">
        <button type="button" onClick={shot ? () => setShot(null) : onClose} aria-label="Закрыть" className="grid size-10 place-items-center">
          <X size={30} strokeWidth={1.8} />
        </button>
        <h2 className="text-lg font-bold">Новый моментальный снимок</h2>
        <button type="button" onClick={() => setArchiveOpen(true)} aria-label="Ваши моментальные снимки" className="ml-auto grid size-10 place-items-center">
          <LayoutGrid size={28} strokeWidth={1.8} />
        </button>
      </header>

      <div className="flex flex-1 items-center justify-center px-6">
        <div className={`relative aspect-[3/4] w-full max-w-[420px] overflow-hidden bg-[#1c1c1c] ${SHAPE}`}>
          {shot ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={shot.url} alt="Снимок" className="size-full object-cover" />
          ) : cameraError ? (
            <div className="grid size-full place-items-center p-6 text-center text-sm text-white/70">
              <div className="grid justify-items-center gap-3">
                <p>Нет доступа к камере.</p>
                <button type="button" onClick={() => fileRef.current?.click()} className="rounded-lg bg-white/15 px-4 py-2 font-semibold text-white">
                  Выбрать из галереи
                </button>
              </div>
            </div>
          ) : (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`size-full object-cover ${facing === "user" ? "-scale-x-100" : ""}`}
            />
          )}
        </div>
      </div>

      {error && <p role="alert" className="px-6 pb-2 text-center text-sm text-red-400">{error}</p>}

      {shot ? (
        <div className="flex items-center justify-between gap-4 px-6 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <button type="button" onClick={() => setShot(null)} className="rounded-full bg-white/15 px-5 py-3 text-sm font-semibold">
            Переснять
          </button>
          <button
            type="button"
            onClick={() => void publish()}
            disabled={sending}
            className="flex items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-semibold text-black disabled:opacity-50"
          >
            <span className="grid size-6 place-items-center rounded-full bg-[#4a5df9] text-white"><Users size={14} /></span>
            {sending ? "Публикация..." : "Друзья"}
          </button>
        </div>
      ) : (
        <div className="grid gap-6 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center justify-center gap-12">
            <button type="button" onClick={() => setFlash((f) => !f)} aria-label="Вспышка" className="grid size-12 place-items-center">
              {flash ? <Zap size={28} /> : <ZapOff size={28} />}
            </button>
            <button
              type="button"
              onClick={cameraError ? () => fileRef.current?.click() : capture}
              aria-label="Сделать снимок"
              className="grid size-[84px] place-items-center rounded-full border-4 border-white"
            >
              <span className="size-[68px] rounded-full bg-white/90 active:scale-90 transition-transform" />
            </button>
            <button type="button" onClick={() => setFacing((f) => (f === "user" ? "environment" : "user"))} aria-label="Сменить камеру" className="grid size-12 place-items-center">
              <RefreshCcw size={28} />
            </button>
          </div>
          <div className="flex items-center justify-center gap-4">
            <button type="button" onClick={() => fileRef.current?.click()} aria-label="Галерея" className="grid size-10 place-items-center rounded-lg bg-white/10">
              <ImageIcon size={20} />
            </button>
            <span className="flex items-center gap-2 text-base font-semibold">
              <span className="grid size-7 place-items-center rounded-full bg-[#4a5df9]"><Users size={15} /></span>
              Друзья <ChevronDown size={18} />
            </span>
          </div>
        </div>
      )}

      {archiveOpen && <StoryArchive onClose={() => setArchiveOpen(false)} />}

      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={(e) => { pickFile(e.target.files?.[0]); e.target.value = ""; }}
      />
    </div>
  );
}
