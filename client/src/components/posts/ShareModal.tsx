"use client";

import { useEffect, useState } from "react";
import { Check, Link2, Search, X } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthProvider";
import Avatar from "@/components/posts/Avatar";
import type { Author, Post } from "@/types/post";
import type { ConversationPreview } from "@/types/chat";

/** Instagram-style "Поделиться": send the post to people in Direct, or copy its link. */
export default function ShareModal({ post, onClose }: { post: Post; onClose: () => void }) {
  const { user } = useAuth();
  const [recent, setRecent] = useState<Author[]>([]);
  const [results, setResults] = useState<Author[] | null>(null);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Author[]>([]);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState("");

  // People from recent chats
  useEffect(() => {
    api.get<{ data: { conversations: ConversationPreview[] } }>("/chat")
      .then(({ data }) => setRecent(data.data.conversations.map((c) => c.participants[0]).filter(Boolean)))
      .catch(() => {});
  }, []);

  // Search
  useEffect(() => {
    const q = query.trim();
    if (!q) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      api.get<{ data: Author[] }>("/users/search", { params: { q }, signal: controller.signal })
        .then(({ data }) => setResults(data.data.filter((u) => u.id !== user?.id)))
        .catch(() => {});
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, user?.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const people = query.trim() ? results ?? [] : recent;
  const isSelected = (id: string) => selected.some((s) => s.id === id);
  const toggle = (person: Author) =>
    setSelected((cur) => (cur.some((s) => s.id === person.id) ? cur.filter((s) => s.id !== person.id) : [...cur, person]));

  async function send() {
    if (!selected.length || sending) return;
    setSending(true);
    setStatus("");
    try {
      for (const person of selected) {
        const { data } = await api.post<{ data: { conversation: { id: string } } }>("/chat", { userId: person.id });
        const id = data.data.conversation.id;
        await api.post(`/chat/${id}/messages`, { content: `/posts/${post.id}`, imageUrl: post.imageUrl });
        if (message.trim()) await api.post(`/chat/${id}/messages`, { content: message.trim() });
      }
      setStatus("Отправлено");
      setTimeout(onClose, 700);
    } catch {
      setStatus("Не удалось отправить");
      setSending(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/posts/${post.id}`);
      setStatus("Ссылка скопирована");
    } catch {
      setStatus("Не удалось скопировать");
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 md:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-label="Поделиться"
        onClick={(e) => e.stopPropagation()}
        className="flex h-[80dvh] w-full flex-col rounded-t-2xl bg-[#262626] text-[#f5f5f5] md:h-[min(560px,85vh)] md:max-w-[548px] md:rounded-xl"
      >
        <header className="grid h-[48px] shrink-0 grid-cols-[44px_1fr_44px] items-center border-b border-[#363636]">
          <span />
          <h2 className="text-center font-bold">Поделиться</h2>
          <button type="button" onClick={onClose} aria-label="Закрыть" className="grid size-11 place-items-center"><X size={24} /></button>
        </header>

        <div className="shrink-0 px-4 py-2">
          <label className="flex h-10 items-center gap-2 rounded-lg bg-[#363636] px-3">
            <Search size={16} className="text-[#a8a8a8]" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Поиск" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[#a8a8a8]" />
          </label>
        </div>

        <ul className="grid flex-1 grid-cols-3 content-start gap-y-4 overflow-y-auto px-2 py-3 sm:grid-cols-4">
          {people.length === 0 && (
            <li className="col-span-full p-6 text-center text-sm text-[#a8a8a8]">{query.trim() ? "Аккаунт не найден." : "Найдите человека через поиск."}</li>
          )}
          {people.map((person) => (
            <li key={person.id}>
              <button type="button" onClick={() => toggle(person)} className="flex w-full flex-col items-center gap-1.5 px-1">
                <span className="relative">
                  <span className="block size-[72px] overflow-hidden rounded-full [&>*]:size-[72px] [&>*]:text-2xl"><Avatar author={person} /></span>
                  {isSelected(person.id) && (
                    <span className="absolute right-0 bottom-0 grid size-6 place-items-center rounded-full bg-[#4a5df9] ring-2 ring-[#262626]"><Check size={15} strokeWidth={3} /></span>
                  )}
                </span>
                <span className="w-full truncate text-center text-xs">{person.fullName || person.username}</span>
              </button>
            </li>
          ))}
        </ul>

        <div className="shrink-0 border-t border-[#363636] p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {selected.length > 0 ? (
            <div className="grid gap-3">
              <input value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Напишите сообщение…" className="bg-transparent text-sm outline-none placeholder:text-[#a8a8a8]" />
              <button type="button" onClick={() => void send()} disabled={sending} className="h-11 rounded-lg bg-[#4a5df9] text-sm font-semibold text-white hover:bg-[#3b4ee0] disabled:opacity-50">
                {sending ? "Отправка…" : selected.length > 1 ? "Отправить по отдельности" : "Отправить"}
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => void copyLink()} className="flex flex-col items-center gap-1.5 text-xs">
              <span className="grid size-12 place-items-center rounded-full bg-[#363636]"><Link2 size={22} /></span>
              Копировать ссылку
            </button>
          )}
          {status && <p role="status" className="pt-2 text-center text-sm text-[#a8a8a8]">{status}</p>}
        </div>
      </div>
    </div>
  );
}
