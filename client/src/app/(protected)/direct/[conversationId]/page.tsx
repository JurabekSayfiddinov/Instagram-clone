"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Heart, Image as ImageIcon, Info, Mic, MoreHorizontal, Phone, PhoneIncoming, PhoneMissed, Reply, Smile, Video, X } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthProvider";
import Avatar from "@/components/posts/Avatar";
import { useDirect } from "@/components/chat/DirectContext";
import type { ChatMessage } from "@/types/chat";
import { useCall } from "@/components/chat/CallProvider";
import { VoiceBubble, VoiceRecorder } from "@/components/chat/VoiceMessage";
import MessageMenu from "@/components/chat/MessageMenu";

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
  const [menuId, setMenuId] = useState<string | null>(null);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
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
      const { data } = await api.post<{ data: { message: ChatMessage } }>(`/chat/${conversationId}/messages`, {
        content: content.trim(),
        replyToId: replyTo?.id,
      });
      setMessages((prev) => [...prev, data.data.message]);
      setText("");
      setReplyTo(null);
      reload();
    } catch {
      setError("Сообщение не отправлено.");
    } finally {
      setSending(false);
    }
  }, [conversationId, sending, reload, replyTo]);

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

  /** Same emoji again removes it; optimistic, the 3 s poll confirms. */
  const react = async (messageId: string, emoji: string) => {
    if (!user) return;
    setMessages((prev) => prev.map((m) => {
      if (m.id !== messageId) return m;
      const others = (m.reactions ?? []).filter((r) => r.userId !== user.id);
      const mineNow = (m.reactions ?? []).find((r) => r.userId === user.id);
      return { ...m, reactions: mineNow?.emoji === emoji ? others : [...others, { emoji, userId: user.id }] };
    }));
    try {
      const { data } = await api.put<{ data: { reactions: ChatMessage["reactions"] } }>(`/chat/messages/${messageId}/reaction`, { emoji });
      setMessages((prev) => prev.map((m) => (m.id === messageId ? { ...m, reactions: data.data.reactions } : m)));
    } catch {
      setError("Не удалось поставить реакцию.");
    }
  };

  const unsend = async (messageId: string) => {
    const before = messages;
    setMessages((prev) => prev.filter((m) => m.id !== messageId));
    try {
      await api.delete(`/chat/messages/${messageId}`);
      countRef.current -= 1;
      reload();
    } catch {
      setMessages(before);
      setError("Не удалось удалить сообщение.");
    }
  };

  const startReply = (msg: ChatMessage) => {
    setReplyTo(msg);
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  // long-press on phones opens the menu
  const pressStart = (id: string) => {
    if (pressTimer.current) clearTimeout(pressTimer.current);
    pressTimer.current = setTimeout(() => { setMenuId(id); navigator.vibrate?.(15); }, 450);
  };
  const pressEnd = () => {
    if (pressTimer.current) clearTimeout(pressTimer.current);
    pressTimer.current = null;
  };

  const previewText = (m: { content: string; imageUrl: string | null; audioUrl?: string | null }) =>
    m.audioUrl ? "🎤 Голосовое сообщение" : m.content.startsWith("/posts/") ? "Публикация" : m.content || (m.imageUrl ? "Фото" : "");

  const call = (video: boolean) => {
    if (other && !inCall) startCall(conversationId, other, video);
  };

  const renderBubble = (msg: ChatMessage, mine: boolean) => {
    const sharedPost = /^\/posts\/[\w-]+$/.test(msg.content) ? msg.content : null;
    const callInfo = msg.content.startsWith("📞 ") ? msg.content.slice(3) : null;
    const snapReaction = /^Отреагировал\(а\) на /.test(msg.content) ? msg.content : null;
    const emojiOnly = /^\p{Extended_Pictographic}{1,3}$/u.test(msg.content.replace(/\s|\uFE0F|\u200D/g, ""));

    if (msg.audioUrl) return <VoiceBubble id={msg.id} src={msg.audioUrl} duration={msg.audioDuration ?? 0} mine={mine} />;
    if (callInfo) {
      const missed = /Пропущ|отклон/.test(callInfo);
      return (
        <button
          type="button"
          onClick={() => call(callInfo.includes("идео"))}
          className="flex items-center gap-3 rounded-[22px] bg-[#25292e] px-4 py-2.5 text-left hover:bg-[#2f3338]"
        >
          <span className={`grid size-9 place-items-center rounded-full ${missed ? "bg-[#ed4956]/20 text-[#ed4956]" : "bg-white/10"}`}>
            {missed ? <PhoneMissed size={18} /> : callInfo.includes("идео") ? <Video size={18} /> : <PhoneIncoming size={18} />}
          </span>
          <span>
            <span className="block text-[15px] font-semibold">{callInfo.split(" · ")[0]}</span>
            <span className="block text-xs text-[#a8a8a8]">{callInfo.split(" · ")[1] ?? "Нажмите, чтобы перезвонить"}</span>
          </span>
        </button>
      );
    }
    if (snapReaction) {
      const parts = snapReaction.split(" ");
      const emoji = parts.pop();
      return (
        <div className={`flex flex-col gap-1 ${mine ? "items-end" : "items-start"}`}>
          <span className="text-xs text-[#a8a8a8]">{parts.join(" ").replace("Отреагировал(а)", mine ? "Вы отреагировали" : "Отреагировал(а)")}</span>
          <div className="relative">
            {msg.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={msg.imageUrl} alt="" className="h-40 w-28 rounded-2xl object-cover" />
            ) : (
              <div className="h-14 w-14" />
            )}
            <span className={`absolute -bottom-2 text-4xl drop-shadow ${mine ? "-left-3" : "-right-3"} ${msg.imageUrl ? "" : "!static"}`}>{emoji}</span>
          </div>
        </div>
      );
    }
    if (sharedPost) {
      return (
        <Link href={sharedPost} className="w-[220px] overflow-hidden rounded-2xl bg-[#25292e]">
          {msg.imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={msg.imageUrl} alt="" className="aspect-square w-full object-cover" />
          )}
          <span className="block px-3 py-2 text-xs font-semibold">Публикация · Открыть</span>
        </Link>
      );
    }
    if (emojiOnly && !msg.imageUrl) return <span className="px-1 text-5xl leading-tight">{msg.content}</span>;
    return (
      <div className={`rounded-[22px] px-3.5 py-2 text-[15px] leading-5 break-words ${mine ? "bg-[#4a5df9] text-white" : "bg-[#25292e]"}`}>
        {msg.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={msg.imageUrl} alt="" className="mb-1 max-h-72 rounded-2xl object-cover" />
        )}
        {msg.content}
      </div>
    );
  };

  const menuMsg = menuId ? messages.find((m) => m.id === menuId) ?? null : null;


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
            const reactions = msg.reactions ?? [];
            const grouped = [...new Set(reactions.map((r) => r.emoji))];
            const myReaction = reactions.find((r) => r.userId === user.id)?.emoji ?? null;

            return (
              <div key={msg.id} className={reactions.length ? "mb-4" : ""}>
                {showTime && (
                  <p className="py-3 text-center text-xs font-semibold text-[#a8a8a8]">
                    {new Date(msg.createdAt).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                  </p>
                )}
                {msg.replyTo && (
                  <div className={`mt-2 flex flex-col ${mine ? "items-end pr-1" : "items-start pl-10"}`}>
                    <span className="mb-1 flex items-center gap-1 text-xs text-[#a8a8a8]">
                      <Reply size={12} />
                      {mine ? "Вы ответили" : `${msg.sender.username} ответил(а)`}
                    </span>
                    <span className={`max-w-[60%] truncate rounded-[18px] px-3 py-1.5 text-sm text-[#a8a8a8] ${mine ? "border-r-4" : "border-l-4"} border-[#363636] bg-[#1c1e22]`}>
                      {previewText(msg.replyTo)}
                    </span>
                  </div>
                )}
                <div className={`group flex items-end gap-2 ${mine ? "flex-row-reverse" : ""}`}>
                  {!mine && (
                    <span className={`size-7 shrink-0 overflow-hidden rounded-full [&>*]:size-7 [&>*]:text-[10px] ${lastOfRun ? "" : "invisible"}`}>
                      <Avatar author={msg.sender} />
                    </span>
                  )}
                  <div
                    className="relative max-w-[75%] select-none md:max-w-[60%] md:select-text"
                    onPointerDown={(e) => { if (e.pointerType !== "mouse") pressStart(msg.id); }}
                    onPointerUp={pressEnd}
                    onPointerLeave={pressEnd}
                    onPointerMove={pressEnd}
                    onContextMenu={(e) => { e.preventDefault(); setMenuId(msg.id); }}
                    onDoubleClick={() => void react(msg.id, "❤️")}
                  >
                    {renderBubble(msg, mine)}
                    {grouped.length > 0 && (
                      <button
                        type="button"
                        onClick={() => void react(msg.id, myReaction ?? grouped[0])}
                        aria-label="Реакции"
                        className={`absolute -bottom-4 flex items-center gap-0.5 rounded-full border-2 border-[#0c1014] bg-[#25292e] px-1.5 py-0.5 text-sm leading-none ${mine ? "right-2" : "left-2"}`}
                      >
                        {grouped.slice(0, 3).map((e) => <span key={e}>{e}</span>)}
                        {reactions.length > 1 && <span className="ml-0.5 text-xs text-[#a8a8a8]">{reactions.length}</span>}
                      </button>
                    )}
                  </div>
                  {/* Desktop hover actions, like instagram.com */}
                  <div className="hidden items-center gap-1 self-center text-[#a8a8a8] opacity-0 transition-opacity group-hover:opacity-100 md:flex">
                    <button type="button" onClick={() => setMenuId(msg.id)} aria-label="Реакция" className="grid size-7 place-items-center rounded-full hover:text-white"><Smile size={18} /></button>
                    <button type="button" onClick={() => startReply(msg)} aria-label="Ответить" className="grid size-7 place-items-center rounded-full hover:text-white"><Reply size={18} /></button>
                    <button type="button" onClick={() => setMenuId(msg.id)} aria-label="Ещё" className="grid size-7 place-items-center rounded-full hover:text-white"><MoreHorizontal size={18} /></button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <div ref={bottomRef} />
      </div>

      {error && <p role="alert" className="px-4 pb-1 text-center text-xs text-[#ed4956]">{error}</p>}

      {menuMsg && (
        <MessageMenu
          preview={<div className="max-w-[80vw] md:max-w-sm">{renderBubble(menuMsg, menuMsg.sender.id === user.id)}</div>}
          mine={menuMsg.sender.id === user.id}
          time={new Date(menuMsg.createdAt).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
          myReaction={menuMsg.reactions?.find((r) => r.userId === user.id)?.emoji ?? null}
          canCopy={Boolean(menuMsg.content) && !menuMsg.audioUrl}
          onReact={(e) => void react(menuMsg.id, e)}
          onReply={() => startReply(menuMsg)}
          onCopy={() => void navigator.clipboard?.writeText(menuMsg.content)}
          onUnsend={() => void unsend(menuMsg.id)}
          onClose={() => setMenuId(null)}
        />
      )}

      {replyTo && (
        <div className="mx-4 flex items-center gap-3 border-t border-[#25292e] pt-2">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold">Ответ {replyTo.sender.id === user.id ? "себе" : replyTo.sender.username}</p>
            <p className="truncate text-xs text-[#a8a8a8]">{previewText(replyTo)}</p>
          </div>
          <button type="button" onClick={() => setReplyTo(null)} aria-label="Отменить ответ" className="grid size-8 place-items-center text-[#a8a8a8] hover:text-white"><X size={18} /></button>
        </div>
      )}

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
            ref={inputRef}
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
