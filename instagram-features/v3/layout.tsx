"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Camera, ChevronDown, Ellipsis, Heart, House, Menu, Search, SlidersHorizontal, SquarePen, SquarePlus } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthProvider";
import Avatar from "@/components/posts/Avatar";
import NotesRow from "@/components/chat/NotesRow";
import MomentsFab from "@/components/chat/MomentsFab";
import NewMessageModal from "@/components/chat/NewMessageModal";
import { DirectContext, formatTime } from "@/components/chat/DirectContext";
import type { ConversationPreview } from "@/types/chat";

const TABS = ["Основные", "Запросы", "Общее"] as const;

// Paper-plane icon like Instagram's Direct tab
function DirectIcon({ size = 26, filled = false }: { size?: number; filled?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth={filled ? 0 : 2} strokeLinejoin="round" aria-hidden>
      {filled ? (
        <path d="M22.5 3.2a1 1 0 0 0-1.1-1.1L2.4 7.6a1 1 0 0 0-.1 1.9l7.4 3.1 3.1 7.4a1 1 0 0 0 1.9-.1L22.5 3.2Zm-9 9.6-2.2-1.2 6.4-6.4-4.2 7.6Z" />
      ) : (
        <><path d="M22 3 9.2 10.3" /><path d="M22 3 15 21l-3.8-8.6L2 9.3 22 3Z" /></>
      )}
    </svg>
  );
}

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

  const profileHref = `/${encodeURIComponent(user.username)}`;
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
          <RailLink href="/direct" label="Сообщения" active><DirectIcon filled /></RailLink>
          <RailLink href="/" label="Уведомления"><Heart size={26} /></RailLink>
          <RailLink href="/posts/new" label="Создать"><SquarePlus size={26} /></RailLink>
          <Link href={profileHref} aria-label="Профиль" className="grid size-12 place-items-center rounded-lg hover:bg-[#1a1e23]">
            <span className="size-7 overflow-hidden rounded-full [&>*]:size-7 [&>*]:text-xs"><Avatar author={user} /></span>
          </Link>
          <RailLink href="/" label="Ещё" className="mt-auto"><Menu size={26} /></RailLink>
        </nav>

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
              {TABS.map((t) => (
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
                  return (
                    <li key={conv.id}>
                      <Link href={`/direct/${conv.id}`} className={`flex items-center gap-3.5 px-3 py-2.5 ${active ? "bg-[#25292e]" : "active:bg-[#1a1e23] md:hover:bg-[#1a1e23]"}`}>
                        <span className="size-16 shrink-0 overflow-hidden rounded-full [&>*]:size-16 [&>*]:text-xl"><Avatar author={other} /></span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[16px]">{other.fullName || other.username}</span>
                          <span className="block truncate text-[15px] text-[#a8a8a8]">
                            {!last
                              ? "Начните переписку"
                              : mine
                                ? `Отправлено ${formatTime(last.createdAt)} назад`.replace("сейчас назад", "только что")
                                : `${last.imageUrl ? "Отправил(-а) фото" : last.content} · ${formatTime(last.createdAt)}`}
                          </span>
                        </span>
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

        {/* Mobile floating tab bar */}
        {!inChat && (
          <nav aria-label="Навигация" className="fixed inset-x-4 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-10 flex h-[68px] items-center justify-around rounded-full border border-[#25292e] bg-[#15191e]/95 px-2 shadow-2xl backdrop-blur md:hidden">
            <Link href="/" aria-label="Главная" className="grid size-12 place-items-center"><House size={28} /></Link>
            <Link href="/posts/new" aria-label="Создать" className="grid size-12 place-items-center"><SquarePlus size={28} /></Link>
            <Link href="/direct" aria-label="Сообщения" aria-current="page" className="grid h-14 w-[104px] place-items-center rounded-full bg-[#2b3036]"><DirectIcon size={30} filled /></Link>
            <Link href="/search" aria-label="Поиск" className="grid size-12 place-items-center"><Search size={28} /></Link>
            <Link href={profileHref} aria-label="Профиль" className="grid size-12 place-items-center">
              <span className="size-8 overflow-hidden rounded-full [&>*]:size-8 [&>*]:text-xs"><Avatar author={user} /></span>
            </Link>
          </nav>
        )}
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
