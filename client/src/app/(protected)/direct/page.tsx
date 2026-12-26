"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, PenSquare, Search, X } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthProvider";
import Avatar from "@/components/posts/Avatar";
import type { Author } from "@/types/post";
import type { ConversationPreview } from "@/types/chat";

export default function DirectInboxPage() {
  const { user } = useAuth();
  const [conversations, setConversations] = useState<ConversationPreview[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("");
  const [composeOpen, setComposeOpen] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    api
      .get<{ data: { conversations: ConversationPreview[] } }>("/chat", { signal: controller.signal })
      .then(({ data }) => setConversations(data.data.conversations))
      .catch(() => {})
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, []);

  if (!user) return null;

  const q = filter.trim().toLowerCase();
  const visible = conversations.filter((c) =>
    !q || c.participants.some((p) => p.username.toLowerCase().includes(q) || (p.fullName ?? "").toLowerCase().includes(q)),
  );

  return (
    <div className="mx-auto min-h-dvh max-w-[600px] bg-[#0e1116] text-[#f5f5f5] md:border-x md:border-[#26292e]">
      <header className="flex h-14 items-center gap-3 border-b border-[#26292e] px-4">
        <Link href="/" aria-label="Назад" className="grid size-10 place-items-center">
          <ArrowLeft size={24} />
        </Link>
        <h1 className="flex-1 text-center text-lg font-bold">{user.username}</h1>
        <button type="button" onClick={() => setComposeOpen(true)} aria-label="Новое сообщение" className="grid size-10 place-items-center">
          <PenSquare size={24} />
        </button>
      </header>

      <div className="flex border-b border-[#26292e]">
        <span className="flex-1 border-b-2 border-white py-3 text-center text-sm font-semibold">Основные</span>
        <span className="flex-1 py-3 text-center text-sm text-[#737373]">Общие</span>
        <span className="flex-1 py-3 text-center text-sm text-[#737373]">Запросы</span>
      </div>

      <div className="px-4 py-2">
        <label className="flex items-center gap-2 rounded-lg bg-[#1a1d29] px-3 py-2">
          <Search size={16} className="text-[#737373]" />
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Поиск"
            className="flex-1 bg-transparent text-sm outline-none placeholder:text-[#737373]"
          />
        </label>
      </div>

      {loading ? (
        <p className="p-8 text-center text-sm text-[#737373]">Загрузка...</p>
      ) : conversations.length === 0 ? (
        <div className="grid gap-4 px-4 py-16 text-center">
          <p className="text-xl font-bold">Ваши сообщения</p>
          <p className="text-sm text-[#737373]">Отправляйте личные фото и сообщения другу или группе.</p>
          <button type="button" onClick={() => setComposeOpen(true)} className="mx-auto rounded-lg bg-[#0095f6] px-5 py-2.5 text-sm font-semibold text-white">
            Отправить сообщение
          </button>
        </div>
      ) : (
        <ul>
          {visible.map((conv) => {
            const other = conv.participants[0];
            if (!other) return null;
            const last = conv.lastMessage;
            const mine = last?.sender.id === user.id;
            return (
              <li key={conv.id}>
                <Link href={`/direct/${conv.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-[#1a1d29]">
                  <span className="size-14 shrink-0 overflow-hidden rounded-full [&>*]:size-14 [&>*]:text-base">
                    <Avatar author={other} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm">{other.fullName || other.username}</span>
                    <span className="block truncate text-sm text-[#a8a8a8]">
                      {last ? `${mine ? "Вы: " : ""}${last.imageUrl ? "фото" : last.content} · ${formatTime(last.createdAt)}` : "Начните переписку"}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {composeOpen && <NewMessageModal onClose={() => setComposeOpen(false)} />}
    </div>
  );
}

function NewMessageModal({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const { user } = useAuth();
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState<Author[]>([]);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState<Author | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const q = query.trim();
    if (!q) { setUsers([]); return; }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const { data } = await api.get<{ data: Author[] }>("/users/search", { params: { q }, signal: controller.signal });
        setUsers(data.data.filter((u) => u.id !== user?.id));
      } catch {
        if (!controller.signal.aborted) setUsers([]);
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, user?.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function startChat() {
    if (!selected || starting) return;
    setStarting(true);
    setError("");
    try {
      const { data } = await api.post<{ data: { conversation: { id: string } } }>("/chat", { userId: selected.id });
      router.push(`/direct/${data.data.conversation.id}`);
    } catch {
      setError("Не удалось создать чат. Проверьте, что сервер запущен.");
      setStarting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-stretch justify-center bg-black/70 md:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-label="Новое сообщение"
        className="flex w-full flex-col bg-[#262626] md:h-[70vh] md:max-w-[550px] md:rounded-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="grid h-12 grid-cols-[44px_1fr_44px] items-center border-b border-[#363636] px-2">
          <button type="button" onClick={onClose} aria-label="Закрыть" className="grid size-10 place-items-center"><X size={22} /></button>
          <h2 className="text-center font-bold">Новое сообщение</h2>
          <span />
        </header>

        <div className="flex flex-wrap items-center gap-2 border-b border-[#363636] px-4 py-2">
          <span className="font-semibold">Кому:</span>
          {selected && (
            <button type="button" onClick={() => setSelected(null)} className="flex items-center gap-1 rounded-full bg-[#e0f1ff] px-3 py-1 text-sm font-semibold text-[#0095f6]">
              {selected.username} <X size={14} />
            </button>
          )}
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск..."
            className="min-w-24 flex-1 bg-transparent py-1 text-sm outline-none placeholder:text-[#a8a8a8]"
          />
        </div>

        <ul className="flex-1 overflow-y-auto py-2">
          {searching && <li className="px-4 py-3 text-sm text-[#a8a8a8]">Поиск...</li>}
          {!searching && query.trim() && users.length === 0 && (
            <li className="px-4 py-3 text-sm text-[#a8a8a8]">Аккаунт не найден.</li>
          )}
          {!query.trim() && <li className="px-4 py-3 text-sm text-[#a8a8a8]">Введите имя пользователя.</li>}
          {users.map((u) => (
            <li key={u.id}>
              <button type="button" onClick={() => setSelected(u)} className="flex w-full items-center gap-3 px-4 py-2 text-left hover:bg-[#363636]">
                <span className="size-11 shrink-0 overflow-hidden rounded-full [&>*]:size-11"><Avatar author={u} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{u.username}</span>
                  {u.fullName && <span className="block truncate text-sm text-[#a8a8a8]">{u.fullName}</span>}
                </span>
                <span className={`size-6 rounded-full border-2 ${selected?.id === u.id ? "border-[#0095f6] bg-[#0095f6]" : "border-[#a8a8a8]"}`} />
              </button>
            </li>
          ))}
        </ul>

        {error && <p role="alert" className="px-4 pb-2 text-sm text-red-400">{error}</p>}
        <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            disabled={!selected || starting}
            onClick={() => void startChat()}
            className="w-full rounded-lg bg-[#0095f6] py-3 text-sm font-semibold text-white disabled:opacity-40"
          >
            {starting ? "Открываем..." : "Чат"}
          </button>
        </div>
      </div>
    </div>
  );
}

function formatTime(dateStr: string): string {
  const mins = Math.floor((Date.now() - new Date(dateStr).getTime()) / 60000);
  if (mins < 1) return "сейчас";
  if (mins < 60) return `${mins} мин.`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} ч.`;
  const days = Math.floor(hours / 24);
  return days < 7 ? `${days} дн.` : `${Math.floor(days / 7)} нед.`;
}
