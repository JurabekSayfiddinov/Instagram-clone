"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, Camera, ChevronDown, Heart, House, Menu, MessageCircle, Search, SquarePen, SquarePlus } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthProvider";
import Avatar from "@/components/posts/Avatar";
import MomentsRow from "@/components/chat/MomentsRow";
import NewMessageModal from "@/components/chat/NewMessageModal";
import { DirectContext, formatTime } from "@/components/chat/DirectContext";
import type { ConversationPreview } from "@/types/chat";

const TABS = ["Основные", "Общие", "Запросы"] as const;

export default function DirectLayout({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const pathname = usePathname();
  const inChat = pathname !== "/direct";
  const [conversations, setConversations] = useState<ConversationPreview[]>([]);
  const [loading, setLoading] = useState(true);
  const [composeOpen, setComposeOpen] = useState(false);
  const [filter, setFilter] = useState("");
  const [tab, setTab] = useState<(typeof TABS)[number]>("Основные");

  const reload = useCallback(async () => {
    try {
      const { data } = await api.get<{ data: { conversations: ConversationPreview[] } }>("/chat");
      setConversations(data.data.conversations);
    } catch {} finally {
      setLoading(false);
    }
  }, []);

  // Initial load + refresh every 5s so new messages appear in the list
  useEffect(() => {
    void reload();
    const id = setInterval(() => void reload(), 5000);
    return () => clearInterval(id);
  }, [reload]);

  const ctx = useMemo(
    () => ({ conversations, loading, reload: () => void reload(), openCompose: () => setComposeOpen(true) }),
    [conversations, loading, reload],
  );

  if (!user) return null;

  const q = filter.trim().toLowerCase();
  const visible = tab === "Основные"
    ? conversations.filter((c) => !q || c.participants.some((p) => p.username.toLowerCase().includes(q) || (p.fullName ?? "").toLowerCase().includes(q)))
    : [];

  return (
    <DirectContext.Provider value={ctx}>
      <div className="flex h-dvh overflow-hidden bg-[#0c1014] text-[#f5f5f5]">
        {/* Desktop icon rail */}
        <nav aria-label="Основная навигация" className="hidden w-[73px] shrink-0 flex-col items-center gap-2 border-r border-[#25292e] py-6 md:flex">
          <Link href="/" aria-label="Moments" className="mb-6 grid size-12 place-items-center"><Camera size={26} /></Link>
          <RailLink href="/" label="Главная"><House size={26} /></RailLink>
          <RailLink href="/search" label="Поиск"><Search size={26} /></RailLink>
          <RailLink href="/direct" label="Сообщения" active><MessageCircle size={26} className="fill-white" /></RailLink>
          <RailLink href="/" label="Уведомления"><Heart size={26} /></RailLink>
          <RailLink href="/posts/new" label="Создать"><SquarePlus size={26} /></RailLink>
          <Link href={`/${encodeURIComponent(user.username)}`} aria-label="Профиль" className="grid size-12 place-items-center rounded-lg hover:bg-[#1a1e23]">
            <span className="size-7 overflow-hidden rounded-full [&>*]:size-7 [&>*]:text-xs"><Avatar author={user} /></span>
          </Link>
          <RailLink href="/" label="Ещё" className="mt-auto"><Menu size={26} /></RailLink>
        </nav>

        {/* Conversation list */}
        <aside className={`${inChat ? "hidden md:flex" : "flex"} w-full shrink-0 flex-col border-r border-[#25292e] md:w-[397px]`}>
          <header className="flex h-[75px] shrink-0 items-center gap-2 px-4 pt-3 md:px-6 md:pt-9 md:pb-3 md:h-auto">
            <Link href="/" aria-label="Назад" className="grid size-10 place-items-center md:hidden"><ArrowLeft size={26} /></Link>
            <h1 className="flex items-center gap-1 text-xl font-bold">{user.username}<ChevronDown size={18} /></h1>
            <button type="button" onClick={() => setComposeOpen(true)} aria-label="Новое сообщение" className="ml-auto grid size-10 place-items-center">
              <SquarePen size={24} />
            </button>
          </header>

          <div className="flex shrink-0 border-b border-[#25292e]">
            {TABS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`flex-1 py-3 text-[15px] font-semibold ${tab === t ? "border-b border-white text-white" : "text-[#a8a8a8]"}`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto">
            <div className="px-4 pt-3 md:px-6">
              <label className="flex items-center gap-3 rounded-full bg-[#25292e] px-4 py-2.5">
                <Search size={18} className="text-[#a8a8a8]" />
                <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Поиск" className="flex-1 bg-transparent text-[15px] outline-none placeholder:text-[#a8a8a8]" />
              </label>
            </div>

            <MomentsRow />

            {loading ? (
              <p className="p-8 text-center text-sm text-[#a8a8a8]">Загрузка...</p>
            ) : visible.length === 0 ? (
              <p className="px-6 py-10 text-center text-sm text-[#a8a8a8]">{tab === "Запросы" ? "Нет запросов на переписку." : "Нет сообщений."}</p>
            ) : (
              <ul className="pb-[env(safe-area-inset-bottom)]">
                {visible.map((conv) => {
                  const other = conv.participants[0];
                  if (!other) return null;
                  const last = conv.lastMessage;
                  const active = pathname === `/direct/${conv.id}`;
                  return (
                    <li key={conv.id}>
                      <Link href={`/direct/${conv.id}`} className={`flex items-center gap-3 px-4 py-2 md:px-6 ${active ? "bg-[#25292e]" : "hover:bg-[#1a1e23]"}`}>
                        <span className="size-14 shrink-0 overflow-hidden rounded-full [&>*]:size-14 [&>*]:text-lg"><Avatar author={other} /></span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[15px]">{other.fullName || other.username}</span>
                          <span className="block truncate text-[13px] text-[#a8a8a8]">
                            {last ? `${last.sender.id === user.id ? "Вы: " : ""}${last.imageUrl ? "фото" : last.content} · ${formatTime(last.createdAt)}` : "Начните переписку"}
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>

        {/* Right pane: chat or empty state */}
        <main className={`${inChat ? "flex" : "hidden md:flex"} min-w-0 flex-1 flex-col`}>{children}</main>
      </div>

      {composeOpen && <NewMessageModal onClose={() => setComposeOpen(false)} onCreated={() => void reload()} />}
    </DirectContext.Provider>
  );
}

function RailLink({ href, label, active, className = "", children }: { href: string; label: string; active?: boolean; className?: string; children: ReactNode }) {
  return (
    <Link href={href} aria-label={label} aria-current={active ? "page" : undefined} className={`grid size-12 place-items-center rounded-lg hover:bg-[#1a1e23] ${className}`}>
      {children}
    </Link>
  );
}
