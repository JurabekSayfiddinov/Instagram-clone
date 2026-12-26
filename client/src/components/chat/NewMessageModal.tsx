"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthProvider";
import Avatar from "@/components/posts/Avatar";
import type { Author } from "@/types/post";

export default function NewMessageModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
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
      onCreated();
      onClose();
      router.push(`/direct/${data.data.conversation.id}`);
    } catch {
      setError("Не удалось создать чат.");
      setStarting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-stretch justify-center bg-black/65 md:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-label="Новое сообщение"
        className="flex w-full flex-col bg-[#262626] text-white md:h-[min(620px,80vh)] md:max-w-[548px] md:rounded-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="grid h-[52px] grid-cols-[48px_1fr_48px] items-center border-b border-[#363636] px-1">
          <span />
          <h2 className="text-center font-bold">Новое сообщение</h2>
          <button type="button" onClick={onClose} aria-label="Закрыть" className="grid size-12 place-items-center"><X size={24} /></button>
        </header>

        <div className="flex flex-wrap items-center gap-2 border-b border-[#363636] px-4 py-1.5">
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
            className="min-w-24 flex-1 bg-transparent py-2 text-sm outline-none placeholder:text-[#a8a8a8]"
          />
        </div>

        <ul className="flex-1 overflow-y-auto py-2">
          {searching && <li className="px-6 py-3 text-sm text-[#a8a8a8]">Поиск...</li>}
          {!searching && query.trim() && users.length === 0 && <li className="px-6 py-3 text-sm text-[#a8a8a8]">Аккаунт не найден.</li>}
          {!query.trim() && <li className="px-6 py-3 text-sm text-[#a8a8a8]">Аккаунт не найден.</li>}
          {users.map((u) => (
            <li key={u.id}>
              <button type="button" onClick={() => setSelected(u)} className="flex w-full items-center gap-3 px-6 py-2 text-left hover:bg-[#363636]">
                <span className="size-11 shrink-0 overflow-hidden rounded-full [&>*]:size-11"><Avatar author={u} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{u.fullName || u.username}</span>
                  <span className="block truncate text-sm text-[#a8a8a8]">{u.username}</span>
                </span>
                <span className={`grid size-6 place-items-center rounded-full border-2 ${selected?.id === u.id ? "border-white bg-white" : "border-[#a8a8a8]"}`}>
                  {selected?.id === u.id && <span className="size-3 rounded-full bg-[#262626]" />}
                </span>
              </button>
            </li>
          ))}
        </ul>

        {error && <p role="alert" className="px-6 pb-2 text-sm text-[#ed4956]">{error}</p>}
        <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            disabled={!selected || starting}
            onClick={() => void startChat()}
            className="w-full rounded-lg bg-[#4a5df9] py-3 text-sm font-semibold text-white disabled:opacity-50"
          >
            {starting ? "Открываем..." : "Чат"}
          </button>
        </div>
      </div>
    </div>
  );
}
