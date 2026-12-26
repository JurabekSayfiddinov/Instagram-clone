"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Heart } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthProvider";
import Avatar from "@/components/posts/Avatar";
import { markNotificationsSeen } from "@/components/AppNav";
import type { Author } from "@/types/post";

type Item = {
  id: string;
  type: "like" | "comment" | "follow";
  createdAt: string;
  actor: Author;
  post?: { id: string; imageUrl: string };
  text?: string;
  isFollowing?: boolean;
};

const DAY = 24 * 60 * 60 * 1000;

function sectionOf(date: string) {
  const age = Date.now() - new Date(date).getTime();
  if (age < DAY) return "Сегодня";
  if (age < 7 * DAY) return "На этой неделе";
  if (age < 30 * DAY) return "В этом месяце";
  return "Ранее";
}

function ago(date: string) {
  const mins = Math.floor((Date.now() - new Date(date).getTime()) / 60000);
  if (mins < 1) return "сейчас";
  if (mins < 60) return `${mins} мин.`;
  const h = Math.floor(mins / 60);
  if (h < 24) return `${h} ч.`;
  const d = Math.floor(h / 24);
  return d < 7 ? `${d} д.` : `${Math.floor(d / 7)} нед.`;
}

export default function NotificationsPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    api
      .get<{ data: Item[] }>("/notifications", { signal: controller.signal })
      .then(({ data }) => {
        setItems(data.data);
        if (user) markNotificationsSeen(user.id);
      })
      .catch(() => { if (!controller.signal.aborted) setError("Не удалось загрузить уведомления."); });
    return () => controller.abort();
  }, [user]);

  async function toggleFollow(item: Item) {
    if (busy) return;
    setBusy(item.id);
    try {
      if (item.isFollowing) await api.delete(`/users/${item.actor.id}/follow`);
      else await api.post(`/users/${item.actor.id}/follow`);
      setItems((cur) => cur?.map((i) => (i.type === "follow" && i.actor.id === item.actor.id ? { ...i, isFollowing: !i.isFollowing } : i)) ?? null);
    } catch {
      setError("Не удалось обновить подписку.");
    } finally {
      setBusy(null);
    }
  }

  const sections: { title: string; list: Item[] }[] = [];
  for (const item of items ?? []) {
    const title = sectionOf(item.createdAt);
    const last = sections[sections.length - 1];
    if (last?.title === title) last.list.push(item);
    else sections.push({ title, list: [item] });
  }

  return (
    <div className="mx-auto min-h-dvh max-w-[600px] text-[#f5f5f5]">
      <header className="flex h-[60px] items-center gap-3 px-4 md:pt-8 md:pb-4 md:h-auto">
        <Link href="/" aria-label="Назад" className="grid size-10 place-items-center md:hidden"><ArrowLeft size={26} /></Link>
        <h1 className="text-2xl font-bold">Уведомления</h1>
      </header>

      {!items && !error && <p className="p-8 text-center text-sm text-[#a8a8a8]">Загрузка…</p>}
      {error && <p role="alert" className="p-4 text-center text-sm text-[#ed4956]">{error}</p>}

      {items?.length === 0 && (
        <div className="grid justify-items-center gap-3 px-6 py-20 text-center">
          <span className="grid size-24 place-items-center rounded-full border-2 border-white"><Heart size={44} strokeWidth={1.4} /></span>
          <p className="text-lg">Действия с вашими публикациями</p>
          <p className="text-sm text-[#a8a8a8]">Здесь появятся отметки «Нравится», комментарии и новые подписчики.</p>
        </div>
      )}

      {sections.map(({ title, list }) => (
        <section key={title} className="border-b border-[#262626] pb-2 last:border-0">
          <h2 className="px-4 pt-4 pb-2 font-bold">{title}</h2>
          <ul>
            {list.map((item) => {
              const profile = `/${encodeURIComponent(item.actor.username)}`;
              return (
                <li key={item.id} className="flex items-center gap-3 px-4 py-2 hover:bg-[#1a1e23]">
                  <Link href={profile} className="size-11 shrink-0 overflow-hidden rounded-full [&>*]:size-11"><Avatar author={item.actor} /></Link>
                  <p className="min-w-0 flex-1 text-sm leading-5">
                    <Link href={profile} className="font-semibold">{item.actor.username}</Link>{" "}
                    {item.type === "like" && "отметил(-а) вашу публикацию как понравившуюся."}
                    {item.type === "comment" && <>прокомментировал(-а): <span className="break-words">{item.text}</span></>}
                    {item.type === "follow" && "подписался(-ась) на ваши обновления."}{" "}
                    <span className="text-[#a8a8a8]">{ago(item.createdAt)}</span>
                  </p>
                  {item.post && (
                    <Link href={`/posts/${item.post.id}`} className="size-11 shrink-0 overflow-hidden rounded-md">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={item.post.imageUrl} alt="" className="size-full object-cover" />
                    </Link>
                  )}
                  {item.type === "follow" && (
                    <button
                      type="button"
                      disabled={busy === item.id}
                      onClick={() => void toggleFollow(item)}
                      className={`h-8 shrink-0 rounded-lg px-4 text-sm font-semibold disabled:opacity-50 ${item.isFollowing ? "bg-[#363636] hover:bg-[#404040]" : "bg-[#4a5df9] text-white hover:bg-[#3b4ee0]"}`}
                    >
                      {item.isFollowing ? "Вы подписаны" : "Подписаться"}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
