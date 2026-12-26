"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, SendHorizontal, Trash2 } from "lucide-react";

const MAX_SECONDS = 60;

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

function pickMime() {
  if (typeof MediaRecorder === "undefined") return "";
  for (const m of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"]) {
    if (MediaRecorder.isTypeSupported(m)) return m;
  }
  return "";
}

/** Recording bar that replaces the composer while recording, like Instagram. */
export function VoiceRecorder({ onSend, onCancel, onError }: {
  onSend: (blob: Blob, seconds: number) => void;
  onCancel: () => void;
  onError: (message: string) => void;
}) {
  const [seconds, setSeconds] = useState(0);
  const [level, setLevel] = useState<number[]>(Array(24).fill(0.15));
  const recRef = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const sendOnStop = useRef(false);
  const startedAt = useRef(0);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let ctx: AudioContext | null = null;
    let raf = 0;
    let tick: ReturnType<typeof setInterval> | null = null;
    let cancelled = false;

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return; }
        const mime = pickMime();
        const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
        recRef.current = rec;
        rec.ondataavailable = (e) => { if (e.data.size) chunks.current.push(e.data); };
        rec.onstop = () => {
          const secs = Math.max(1, Math.round((Date.now() - startedAt.current) / 1000));
          if (sendOnStop.current && chunks.current.length) {
            onSend(new Blob(chunks.current, { type: rec.mimeType || "audio/webm" }), secs);
          }
        };
        startedAt.current = Date.now();
        rec.start(250);
        tick = setInterval(() => {
          const s = (Date.now() - startedAt.current) / 1000;
          setSeconds(s);
          if (s >= MAX_SECONDS) { sendOnStop.current = true; if (rec.state !== "inactive") rec.stop(); }
        }, 200);

        // live level meter
        ctx = new AudioContext();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        ctx.createMediaStreamSource(stream).connect(analyser);
        const buf = new Uint8Array(analyser.frequencyBinCount);
        const draw = () => {
          analyser.getByteTimeDomainData(buf);
          let peak = 0;
          for (const v of buf) peak = Math.max(peak, Math.abs(v - 128) / 128);
          setLevel((prev) => [...prev.slice(1), Math.min(1, 0.12 + peak * 1.8)]);
          raf = requestAnimationFrame(draw);
        };
        draw();
      } catch {
        onError("Разрешите доступ к микрофону.");
      }
    })();

    return () => {
      cancelled = true;
      if (tick) clearInterval(tick);
      cancelAnimationFrame(raf);
      if (recRef.current && recRef.current.state !== "inactive") recRef.current.stop();
      stream?.getTracks().forEach((t) => t.stop());
      void ctx?.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const finish = (send: boolean) => {
    sendOnStop.current = send;
    const rec = recRef.current;
    if (rec && rec.state !== "inactive") rec.stop();
    if (!send) onCancel();
  };

  return (
    <div className="flex min-h-11 items-center gap-3 rounded-full bg-[#4a5df9] px-2 text-white">
      <button type="button" onClick={() => finish(false)} aria-label="Удалить запись"
        className="grid size-8 shrink-0 place-items-center rounded-full bg-white/20 hover:bg-white/30">
        <Trash2 size={17} />
      </button>
      <span className="size-2.5 shrink-0 animate-pulse rounded-full bg-[#ff3040]" aria-hidden />
      <div className="flex h-7 min-w-0 flex-1 items-center gap-[3px] overflow-hidden" aria-hidden>
        {level.map((v, i) => (
          <span key={i} className="w-[3px] shrink-0 rounded-full bg-white" style={{ height: `${Math.round(v * 100)}%` }} />
        ))}
      </div>
      <span className="shrink-0 text-sm font-semibold tabular-nums">{fmt(seconds)}</span>
      <button type="button" onClick={() => finish(true)} aria-label="Отправить голосовое"
        className="grid size-8 shrink-0 place-items-center rounded-full bg-white text-[#4a5df9] hover:brightness-95">
        <SendHorizontal size={17} />
      </button>
    </div>
  );
}

/** Voice message bubble with play/pause and a waveform that fills while playing. */
export function VoiceBubble({ src, duration, mine, id }: { src: string; duration: number; mine: boolean; id: string }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [failed, setFailed] = useState(false);

  // stable pseudo-random waveform per message
  const bars = useMemo(() => {
    let h = 0;
    for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const out: number[] = [];
    for (let i = 0; i < 28; i++) {
      h = (h * 1103515245 + 12345) >>> 0;
      out.push(0.25 + ((h >>> 16) % 100) / 133);
    }
    return out;
  }, [id]);

  const toggle = () => {
    const a = audio.current;
    if (!a) return;
    if (a.paused) {
      // pause any other voice message that is playing
      document.querySelectorAll<HTMLAudioElement>("audio[data-voice]").forEach((o) => o !== a && o.pause());
      void a.play().catch(() => setFailed(true));
    } else a.pause();
  };

  const total = duration || 1;
  const shown = playing || progress > 0 ? progress * total : total;

  return (
    <div className={`flex w-[230px] items-center gap-2.5 rounded-[22px] px-3 py-2 ${mine ? "bg-[#4a5df9] text-white" : "bg-[#25292e]"}`}>
      <audio
        ref={audio}
        data-voice
        src={src}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => { setPlaying(false); setProgress(0); }}
        onError={() => setFailed(true)}
        onTimeUpdate={(e) => setProgress(Math.min(1, e.currentTarget.currentTime / total))}
      />
      <button type="button" onClick={toggle} aria-label={playing ? "Пауза" : "Слушать"} className="grid size-8 shrink-0 place-items-center">
        {playing ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" />}
      </button>
      <div className="flex h-7 flex-1 items-center gap-[2px]" aria-hidden>
        {bars.map((v, i) => (
          <span key={i} className={`w-[3px] rounded-full ${i / bars.length < progress ? "bg-current" : "bg-current opacity-40"}`}
            style={{ height: `${Math.round(v * 100)}%` }} />
        ))}
      </div>
      <span className="shrink-0 text-xs tabular-nums opacity-90">{failed ? "Ошибка" : fmt(shown)}</span>
    </div>
  );
}
