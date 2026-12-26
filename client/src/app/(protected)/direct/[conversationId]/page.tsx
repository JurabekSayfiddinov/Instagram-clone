"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Image as ImageIcon, Send, Phone, Video, Info } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthProvider";
import Avatar from "@/components/posts/Avatar";
import type { ChatMessage, MessagesPage, ConversationPreview } from "@/types/chat";

export default function ChatPage() {
  const params = useParams();
  const conversationId = params.conversationId as string;
  const { user } = useAuth();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [otherUser, setOtherUser] = useState<ConversationPreview["participants"][0] | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const bottomRef = useRef<HTMLDivElement>(null);
  const pollRef = useRef<ReturnType<typeof setInterval>>();

  // Load conversation info and messages
  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        // Get conversations to find other user info
        const [convRes, msgRes] = await Promise.all([
          api.get<{ data: { conversations: ConversationPreview[] } }>("/chat", {
            signal: controller.signal,
          }),
          api.get<{ status: string; data: ChatMessage[]; pagination: any }>(
            `/chat/${conversationId}/messages`,
            { signal: controller.signal },
          ),
        ]);

        const conv = convRes.data.data.conversations.find((c) => c.id === conversationId);
        if (conv) setOtherUser(conv.participants[0] || null);
        setMessages(msgRes.data.data);
        setLoading(false);
      } catch {
        setLoading(false);
      }
    }

    void load();
    return () => controller.abort();
  }, [conversationId]);

  // Poll for new messages every 3 seconds
  useEffect(() => {
    pollRef.current = setInterval(async () => {
      try {
        const { data } = await api.get<{ status: string; data: ChatMessage[] }>(
          `/chat/${conversationId}/messages`,
        );
        setMessages(data.data);
      } catch {}
    }, 3000);
    return () => clearInterval(pollRef.current);
  }, [conversationId]);

  // Scroll to bottom on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const handleSend = useCallback(async () => {
    if (!text.trim() || sending) return;
    setSending(true);
    try {
      const { data } = await api.post<{ data: { message: ChatMessage } }>(
        `/chat/${conversationId}/messages`,
        { content: text.trim() },
      );
      setMessages((prev) => [...prev, data.data.message]);
      setText("");
    } catch {}
    setSending(false);
  }, [text, sending, conversationId]);

  if (!user) return null;

  return (
    <div className="flex min-h-dvh flex-col bg-[#0e1116] text-[#f5f5f5]">
      {/* Header */}
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-[#26292e] px-2">
        <Link href="/direct" aria-label="Back" className="grid size-10 place-items-center">
          <ArrowLeft size={24} />
        </Link>
        {otherUser && (
          <Link href={`/${otherUser.username}`} className="flex items-center gap-3">
            <div className="size-9 overflow-hidden rounded-full [&>*]:size-9 [&>*]:text-xs">
              <Avatar author={otherUser} />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold">{otherUser.username}</p>
              <p className="text-xs text-[#737373]">Активен(а)</p>
            </div>
          </Link>
        )}
        <div className="ml-auto flex items-center gap-1">
          <button className="grid size-10 place-items-center" aria-label="Audio call">
            <Phone size={22} />
          </button>
          <button className="grid size-10 place-items-center" aria-label="Video call">
            <Video size={22} />
          </button>
          <button className="grid size-10 place-items-center" aria-label="Info">
            <Info size={22} />
          </button>
        </div>
      </header>

      {/* Messages */}
      <div className="flex flex-1 flex-col gap-1 overflow-y-auto px-4 py-4">
        {loading && (
          <p className="text-center text-sm text-[#737373]">Загрузка...</p>
        )}

        {!loading && messages.length === 0 && otherUser && (
          <div className="mt-16 flex flex-col items-center gap-3 text-center">
            <div className="size-20 overflow-hidden rounded-full [&>*]:size-20 [&>*]:text-xl">
              <Avatar author={otherUser} />
            </div>
            <p className="text-lg font-bold">{otherUser.username}</p>
            {otherUser.fullName && (
              <p className="text-sm text-[#737373]">{otherUser.fullName}</p>
            )}
            <p className="text-xs text-[#737373]">Начните переписку</p>
          </div>
        )}

        {messages.map((msg) => {
          const isMine = msg.sender.id === user.id;
          return (
            <div
              key={msg.id}
              className={`flex ${isMine ? "justify-end" : "justify-start"}`}
            >
              {!isMine && (
                <div className="mr-2 mt-auto size-7 shrink-0 overflow-hidden rounded-full [&>*]:size-7 [&>*]:text-[10px]">
                  <Avatar author={msg.sender} />
                </div>
              )}
              <div
                className={`max-w-[70%] rounded-3xl px-4 py-2.5 text-sm ${
                  isMine
                    ? "bg-[#3797f0] text-white"
                    : "bg-[#262626] text-[#f5f5f5]"
                }`}
              >
                {msg.imageUrl && (
                  <img
                    src={msg.imageUrl}
                    alt=""
                    className="mb-1 max-h-60 rounded-2xl object-cover"
                  />
                )}
                {msg.content && <p>{msg.content}</p>}
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="shrink-0 border-t border-[#26292e] px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center gap-2 rounded-full border border-[#363940] px-4 py-2">
          <button className="shrink-0 text-[#0095f6]" aria-label="Add photo">
            <ImageIcon size={24} />
          </button>
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void handleSend(); } }}
            placeholder="Сообщение..."
            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[#737373]"
          />
          {text.trim() && (
            <button
              onClick={() => void handleSend()}
              disabled={sending}
              className="shrink-0 font-semibold text-[#0095f6] disabled:opacity-50"
            >
              <Send size={20} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
