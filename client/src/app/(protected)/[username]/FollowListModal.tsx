"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Search, X } from "lucide-react";
import { api } from "@/lib/api";
import Avatar from "@/components/posts/Avatar";

type Kind = "followers" | "following";
type Person = { id: string; username: string; fullName: string | null; avatarUrl: string | null; isFollowing: boolean; isMe: boolean };
type ListPage = { data: Person[]; pagination: { page: number; limit: number; total: number; hasMore: boolean } };

const TITLES: Record<Kind, string> = { followers: "Подписчики", following: "Подписки" };

/** Instagram-style list of followers / following with search and follow buttons. */
export default function FollowListModal({ username, kind, onClose, onFollowChange }: {
  username: string;
  kind: Kind;
  onClose: () => void;
  onFollowChange?: (delta: number) => void;
}) {
  const [query, setQuery] = useState("");
  const [list, setList] = useState<ListPage | null>(null);
  const [error, setError] = useState("");
  const [loadingMore, setLoadingMore] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get<ListPage>(`/users/${encodeURIComponent(username)}/${kind}`, {
          params: { q: query.trim() || undefined },
          signal: controller.signal,
        });
        setList(data);
        setError("");
      } catch {
        if (!controller.signal.aborted) setError("Не удалось загрузить список.");
      }
    }, query ? 250 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [username, kind, query]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function loadMore() {
    if (!list?.pagination.hasMore || loadingMore) return;
    setLoadingMore(true);
    try {
      const { data } = await api.get<ListPage>(`/users/${encodeURIComponent(username)}/${kind}`, {
        params: { q: query.trim() || undefined, page: list.pagination.page + 1 },
      });
      setList((cur) => (cur ? { data: [...cur.data, ...data.data.filter((p) => !cur.data.some((c) => c.id === p.id))], pagination: data.pagination } : data));
    } catch {
      setError("Не удалось загрузить ещё.");
    } finally {
      setLoadingMore(false);
    }
  }

  async function toggle(person: Person) {
    if (busy) return;
    setBusy(person.id);
    try {
      if (person.isFollowing) await api.delete(`/users/${person.id}/follow`);
      else await api.post(`/users/${person.id}/follow`);
      setList((cur) => cur && { ...cur, data: cur.data.map((p) => (p.id === person.id ? { ...p, isFollowing: !p.isFollowing } : p)) });
      onFollowChange?.(person.isFollowing ? -1 : 1);
    } catch {
      setError("Не удалось обновить подписку.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 md:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-label={TITLES[kind]}
        className="flex h-[85dvh] w-full flex-col rounded-t-2xl bg-[#262626] text-[#f5f5f5] md:h-[min(480px,80vh)] md:max-w-[400px] md:rounded-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="grid h-[46px] shrink-0 grid-cols-[44px_1fr_44px] items-center border-b border-[#363636]">
          <span />
          <h2 className="text-center font-bold">{TITLES[kind]}</h2>
          <button type="button" onClick={onClose} aria-label="Закрыть" className="grid size-11 place-items-center"><X size={24} /></button>
        </header>

        <div className="shrink-0 px-4 py-2">
          <label className="flex h-9 items-center gap-2 rounded-lg bg-[#363636] px-3">
            <Search size={16} className="text-[#a8a8a8]" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Поиск" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[#a8a8a8]" />
          </label>
        </div>

        <ul className="flex-1 overflow-y-auto pb-2">
          {!list && !error && <li className="p-6 text-center text-sm text-[#a8a8a8]">Загрузка…</li>}
          {list?.data.length === 0 && (
            <li className="p-6 text-center text-sm text-[#a8a8a8]">{query ? "Ничего не найдено." : kind === "followers" ? "Пока нет подписчиков." : "Пока нет подписок."}</li>
          )}
          {list?.data.map((p) => (
            <li key={p.id} className="flex items-center gap-3 px-4 py-2">
              <Link href={`/${encodeURIComponent(p.username)}`} onClick={onClose} className="flex min-w-0 flex-1 items-center gap-3">
                <span className="size-11 shrink-0 overflow-hidden rounded-full [&>*]:size-11"><Avatar author={p} /></span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{p.username}</span>
                  {p.fullName && <span className="block truncate text-sm text-[#a8a8a8]">{p.fullName}</span>}
                </span>
              </Link>
              {!p.isMe && (
                <button
                  type="button"
                  disabled={busy === p.id}
                  onClick={() => void toggle(p)}
                  className={`h-8 shrink-0 rounded-lg px-4 text-sm font-semibold disabled:opacity-50 ${p.isFollowing ? "bg-[#363636] hover:bg-[#404040]" : "bg-[#4a5df9] text-white hover:bg-[#3b4ee0]"}`}
                >
                  {p.isFollowing ? "Вы подписаны" : "Подписаться"}
                </button>
              )}
            </li>
          ))}
          {list?.pagination.hasMore && (
            <li className="p-3 text-center">
              <button type="button" onClick={() => void loadMore()} disabled={loadingMore} className="text-sm font-semibold text-[#85a1ff] disabled:opacity-50">
                {loadingMore ? "Загрузка…" : "Показать ещё"}
              </button>
            </li>
          )}
        </ul>
        {error && <p role="alert" className="px-4 pb-3 text-center text-sm text-[#ed4956]">{error}</p>}
      </div>
    </div>
  );
}
