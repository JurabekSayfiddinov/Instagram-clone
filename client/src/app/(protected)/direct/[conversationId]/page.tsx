"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Heart, Image as ImageIcon, Info, Mic, Phone, PhoneIncoming, PhoneMissed, Smile, Video } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthProvider";
import Avatar from "@/components/posts/Avatar";
import { useDirect } from "@/components/chat/DirectContext";
import type { ChatMessage } from "@/types/chat";
import { useCall } from "@/components/chat/CallProvider";
import { VoiceBubble, VoiceRecorder } from "@/components/chat/VoiceMessage";

const FIVE_MIN = 5 * 60 * 1000;

export default function ChatPage() {
  const { conversationId } = useParams<{ conversationId: string }>();
  const { user } = useAuth();
  const { conversations, reload } = useDirect();
  const other = conversations.find((c) => c.id === conversationId)?.participants[0] ?? null;

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [recording, setRecording] = useState(false);
  const { startCall, inCall } = useCall();
  const bottomRef = useRef<HTMLDivElement>(null);
  const countRef = useRef(-1);
  const reloadRef = useRef(reload);
  useEffect(() => { reloadRef.current = reload; }, [reload]);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get<{ data: ChatMessage[] }>(`/chat/${conversationId}/messages`);
      // first load or a new message → the server marked the chat read, refresh the inbox list
      if (data.data.length !== countRef.current) {
        countRef.current = data.data.length;
        reloadRef.current();
      }
      setMessages(data.data);
      setError("");
    } catch {
      setError("Не удалось загрузить сообщения.");
    } finally {
      setLoading(false);
    }
  }, [conversationId]);

  useEffect(() => {
    countRef.current = -1;
    setLoading(true);
    setMessages([]);
    void load();
    const id = setInterval(() => void load(), 3000);
    return () => clearInterval(id);
  }, [load]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  const send = useCallback(async (content: string) => {
    if (!content.trim() || sending) return;
    setSending(true);
    try {
      const { data } = await api.post<{ data: { message: ChatMessage } }>(`/chat/${conversationId}/messages`, { content: content.trim() });
      setMessages((prev) => [...prev, data.data.message]);
      setText("");
      reload();
    } catch {
      setError("Сообщение не отправлено.");
    } finally {
      setSending(false);
    }
  }, [conversationId, sending, reload]);

  const sendVoice = useCallback(async (blob: Blob, seconds: number) => {
    setRecording(false);
    setSending(true);
    try {
      const form = new FormData();
      const ext = blob.type.includes("mp4") ? "m4a" : blob.type.includes("ogg") ? "ogg" : "webm";
      form.append("audio", blob, `voice.${ext}`);
      form.append("duration", String(seconds));
      const { data } = await api.post<{ data: { message: ChatMessage } }>(`/chat/${conversationId}/voice`, form);
      setMessages((prev) => [...prev, data.data.message]);
      reload();
    } catch {
      setError("Голосовое сообщение не отправлено.");
    } finally {
      setSending(false);
    }
  }, [conversationId, reload]);

  const call = (video: boolean) => {
    if (other && !inCall) startCall(conversationId, other, video);
  };

  if (!user) return null;

  return (
    <div className="flex h-dvh min-h-0 flex-col">
      {/* Header */}
      <header className="flex h-[75px] shrink-0 items-center gap-3 border-b border-[#25292e] px-3 md:px-4">
        <Link href="/direct" aria-label="Назад" className="grid size-10 place-items-center md:hidden"><ArrowLeft size={26} /></Link>
        {other && (
          <Link href={`/${encodeURIComponent(other.username)}`} className="flex min-w-0 items-center gap-3">
            <span className="size-11 shrink-0 overflow-hidden rounded-full [&>*]:size-11"><Avatar author={other} /></span>
            <span className="min-w-0">
              <span className="block truncate font-semibold">{other.fullName || other.username}</span>
              <span className="block truncate text-xs text-[#a8a8a8]">{other.username}</span>
            </span>
          </Link>
        )}
        <div className="ml-auto flex items-center gap-2">
          <button type="button" onClick={() => call(false)} disabled={!other} aria-label="Аудиозвонок" className="grid size-10 place-items-center rounded-full hover:bg-white/10 disabled:opacity-40"><Phone size={24} /></button>
          <button type="button" onClick={() => call(true)} disabled={!other} aria-label="Видеозвонок" className="grid size-10 place-items-center rounded-full hover:bg-white/10 disabled:opacity-40"><Video size={26} /></button>
          <span className="grid size-10 place-items-center" aria-hidden><Info size={24} /></span>
        </div>
      </header>

      {/* Messages */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        {other && (
          <div className="flex flex-col items-center gap-1 pt-4 pb-10 text-center">
            <span className="size-24 overflow-hidden rounded-full [&>*]:size-24 [&>*]:text-3xl"><Avatar author={other} /></span>
            <p className="mt-3 text-xl font-semibold">{other.fullName || other.username}</p>
            <p className="text-sm text-[#a8a8a8]">{other.username} · Moments</p>
            <Link href={`/${encodeURIComponent(other.username)}`} className="mt-4 rounded-lg bg-[#25292e] px-4 py-2 text-sm font-semibold hover:bg-[#363636]">
              Смотреть профиль
            </Link>
          </div>
        )}

        {loading && <p className="text-center text-sm text-[#a8a8a8]">Загрузка...</p>}

        <div className="flex flex-col gap-0.5">
          {messages.map((msg, i) => {
            const mine = msg.sender.id === user.id;
            const prev = messages[i - 1];
            const next = messages[i + 1];
            const t = new Date(msg.createdAt).getTime();
            const showTime = !prev || t - new Date(prev.createdAt).getTime() > FIVE_MIN;
            const lastOfRun = !next || next.sender.id !== msg.sender.id || new Date(next.createdAt).getTime() - t > FIVE_MIN;
            const sharedPost = /^\/posts\/[\w-]+$/.test(msg.content) ? msg.content : null;
            const callInfo = msg.content.startsWith("📞 ") ? msg.content.slice(3) : null;
            const emojiOnly = /^\p{Extended_Pictographic}{1,3}$/u.test(msg.content.replace(/\s|\uFE0F/g, ""));

            return (
              <div key={msg.id}>
                {showTime && (
                  <p className="py-3 text-center text-xs font-semibold text-[#a8a8a8]">
                    {new Date(msg.createdAt).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                  </p>
                )}
                <div className={`flex items-end gap-2 ${mine ? "justify-end" : "justify-start"}`}>
                  {!mine && (
                    <span className={`size-7 shrink-0 overflow-hidden rounded-full [&>*]:size-7 [&>*]:text-[10px] ${lastOfRun ? "" : "invisible"}`}>
                      <Avatar author={msg.sender} />
                    </span>
                  )}
                  {msg.audioUrl ? (
                    <VoiceBubble id={msg.id} src={msg.audioUrl} duration={msg.audioDuration ?? 0} mine={mine} />
                  ) : callInfo ? (
                    <button
                      type="button"
                      onClick={() => call(callInfo.startsWith("Видео") || callInfo.includes("видео"))}
                      className="flex items-center gap-3 rounded-[22px] bg-[#25292e] px-4 py-2.5 text-left hover:bg-[#2f3338]"
                    >
                      <span className={`grid size-9 place-items-center rounded-full ${/Пропущ|отклон/.test(callInfo) ? "bg-[#ed4956]/20 text-[#ed4956]" : "bg-white/10"}`}>
                        {/Пропущ|отклон/.test(callInfo) ? <PhoneMissed size={18} /> : callInfo.includes("идео") ? <Video size={18} /> : <PhoneIncoming size={18} />}
                      </span>
                      <span>
                        <span className="block text-[15px] font-semibold">{callInfo.split(" · ")[0]}</span>
                        <span className="block text-xs text-[#a8a8a8]">{callInfo.split(" · ")[1] ?? "Нажмите, чтобы перезвонить"}</span>
                      </span>
                    </button>
                  ) : sharedPost ? (
                    <Link href={sharedPost} className="w-[220px] overflow-hidden rounded-2xl bg-[#25292e]">
                      {msg.imageUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={msg.imageUrl} alt="" className="aspect-square w-full object-cover" />
                      )}
                      <span className="block px-3 py-2 text-xs font-semibold">Публикация · Открыть</span>
                    </Link>
                  ) : emojiOnly ? (
                    <span className="px-1 text-5xl leading-tight">{msg.content}</span>
                  ) : (
                    <div className={`max-w-[75%] rounded-[22px] px-3.5 py-2 text-[15px] leading-5 break-words md:max-w-[60%] ${mine ? "bg-[#4a5df9] text-white" : "bg-[#25292e]"}`}>
                      {msg.imageUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={msg.imageUrl} alt="" className="mb-1 max-h-72 rounded-2xl object-cover" />
                      )}
                      {msg.content}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <div ref={bottomRef} />
      </div>

      {error && <p role="alert" className="px-4 pb-1 text-center text-xs text-[#ed4956]">{error}</p>}

      {/* Composer */}
      <form
        onSubmit={(e) => { e.preventDefault(); void send(text); }}
        className="shrink-0 px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]"
      >
        {recording ? (
          <VoiceRecorder
            onSend={(blob, secs) => void sendVoice(blob, secs)}
            onCancel={() => setRecording(false)}
            onError={(m) => { setRecording(false); setError(m); }}
          />
        ) : (
        <div className="flex min-h-11 items-center gap-3 rounded-full border border-[#363636] px-4">
          <Smile size={24} className="shrink-0" aria-hidden />
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Напишите сообщение..."
            className="min-w-0 flex-1 bg-transparent py-2.5 text-[15px] outline-none placeholder:text-[#a8a8a8]"
          />
          {text.trim() ? (
            <button type="submit" disabled={sending} className="shrink-0 font-semibold text-[#4a5df9] hover:text-white disabled:opacity-50">
              Отправить
            </button>
          ) : (
            <span className="flex shrink-0 items-center gap-3">
              <button type="button" onClick={() => { setError(""); setRecording(true); }} disabled={sending} aria-label="Записать голосовое" className="disabled:opacity-50"><Mic size={24} /></button>
              <ImageIcon size={24} aria-hidden />
              <button type="button" onClick={() => void send("❤️")} aria-label="Отправить сердечко"><Heart size={24} /></button>
            </span>
          )}
        </div>
        )}
      </form>
    </div>
  );
}
