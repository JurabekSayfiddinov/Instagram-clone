"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Ellipsis, Search, SlidersHorizontal, SquarePen } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthProvider";
import Avatar from "@/components/posts/Avatar";
import { FeedNavigation } from "@/components/feed/Feed";
import NotesRow from "@/components/chat/NotesRow";
import MomentsFab from "@/components/chat/MomentsFab";
import NewMessageModal from "@/components/chat/NewMessageModal";
import { DirectContext, formatTime } from "@/components/chat/DirectContext";
import type { ConversationPreview } from "@/types/chat";

const TABS = ["Основные", "Запросы", "Общее"] as const;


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

  useEffect(() => {
    const first = setTimeout(() => void reload(), 0);
    const id = setInterval(() => void reload(), 5000);
    return () => { clearTimeout(first); clearInterval(id); };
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
      <FeedNavigation user={user} active="messages" showMobile={!inChat} />
      <div className="flex h-dvh overflow-hidden bg-[#0c1014] text-[#f5f5f5] md:pl-[72px]">

        {/* Inbox column */}
        <aside className={`${inChat ? "hidden md:flex" : "flex"} relative w-full shrink-0 flex-col md:w-[397px] md:border-r md:border-[#25292e]`}>
          <header className="grid h-[60px] shrink-0 grid-cols-[88px_1fr_88px] items-center px-3 pt-[env(safe-area-inset-top)] md:mt-6">
            <span />
            <h1 className="flex items-center justify-center gap-1 truncate text-[22px] font-bold">
              <span className="truncate">{user.username}</span><ChevronDown size={20} className="shrink-0" />
            </h1>
            <div className="flex items-center justify-end">
              <span className="grid size-11 place-items-center" aria-hidden><Ellipsis size={24} /></span>
              <button type="button" onClick={() => setComposeOpen(true)} aria-label="Новое сообщение" className="grid size-11 place-items-center">
                <SquarePen size={26} />
              </button>
            </div>
          </header>

          <div className="flex-1 overflow-y-auto pb-28 md:pb-24">
            <div className="px-3 pt-2">
              <label className="flex h-11 items-center gap-3 rounded-full bg-[#25292e] px-4">
                <Search size={20} className="text-[#a8a8a8]" />
                <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Поиск" className="min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-[#a8a8a8]" />
              </label>
            </div>

            <NotesRow />

            <div className="flex gap-2 overflow-x-auto px-3 py-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <span className="flex h-10 shrink-0 items-center gap-2 rounded-full border border-[#363a40] px-4" aria-hidden>
                <SlidersHorizontal size={18} /><ChevronDown size={16} />
              </span>
              {TABS.map((t) => t === "Общее" ? (
                <Link key={t} href="/messages" className="flex h-10 shrink-0 items-center rounded-full border border-[#363a40] px-4 text-[15px] font-semibold">Публикации</Link>
              ) : (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`h-10 shrink-0 rounded-full px-4 text-[15px] font-semibold ${tab === t ? "bg-[#25292e]" : "border border-[#363a40]"}`}
                >
                  {t}
                </button>
              ))}
            </div>

            {loading ? (
              <p className="p-8 text-center text-sm text-[#a8a8a8]">Загрузка...</p>
            ) : visible.length === 0 ? (
              <p className="px-6 py-10 text-center text-sm text-[#a8a8a8]">{tab === "Запросы" ? "Нет запросов на переписку." : "Нет сообщений."}</p>
            ) : (
              <ul>
                {visible.map((conv) => {
                  const other = conv.participants[0];
                  if (!other) return null;
                  const last = conv.lastMessage;
                  const mine = last?.sender.id === user.id;
                  const active = pathname === `/direct/${conv.id}`;
                  const unread = !active && (conv.unreadCount ?? 0) > 0;
                  return (
                    <li key={conv.id}>
                      <Link href={`/direct/${conv.id}`} className={`flex items-center gap-3.5 px-3 py-2.5 ${active ? "bg-[#25292e]" : "active:bg-[#1a1e23] md:hover:bg-[#1a1e23]"}`}>
                        <span className="size-16 shrink-0 overflow-hidden rounded-full [&>*]:size-16 [&>*]:text-xl"><Avatar author={other} /></span>
                        <span className="min-w-0 flex-1">
                          <span className={`block truncate text-[16px] ${unread ? "font-bold" : ""}`}>{other.fullName || other.username}</span>
                          <span className={`block truncate text-[15px] ${unread ? "font-semibold text-[#f5f5f5]" : "text-[#a8a8a8]"}`}>
                            {!last
                              ? "Начните переписку"
                              : unread && (conv.unreadCount ?? 0) > 1
                                ? `${conv.unreadCount} новых сообщений · ${formatTime(last.createdAt)}`
                                : mine
                                ? `Отправлено ${formatTime(last.createdAt)} назад`.replace("сейчас назад", "только что")
                                : `${last.content.startsWith("/posts/") ? "Отправил(-а) публикацию" : last.imageUrl ? "Отправил(-а) фото" : last.content} · ${formatTime(last.createdAt)}`}
                          </span>
                        </span>
                        {unread && <span className="size-2.5 shrink-0 rounded-full bg-[#4a5df9]" aria-label="Непрочитано" />}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <MomentsFab className="right-4 bottom-[104px] md:absolute md:right-5 md:bottom-6" />
        </aside>

        {/* Right pane */}
        <main className={`${inChat ? "flex" : "hidden md:flex"} min-w-0 flex-1 flex-col`}>{children}</main>

      </div>

      {composeOpen && <NewMessageModal onClose={() => setComposeOpen(false)} onCreated={() => void reload()} />}
    </DirectContext.Provider>
  );
}

