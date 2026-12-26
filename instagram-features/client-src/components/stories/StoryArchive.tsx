"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, Eye, Trash2, X } from "lucide-react";
import { api } from "@/lib/api";

type ArchivedStory = { id: string; imageUrl: string; createdAt: string; expiresAt: string; viewsCount: number };

const SHAPE = "rounded-[38%/30%]";
const DAY = 24 * 60 * 60 * 1000;

/** "Ваши моментальные снимки" — archive of all own moments, grouped like Instagram. */
export default function StoryArchive({ onClose }: { onClose: () => void }) {
  const [stories, setStories] = useState<ArchivedStory[] | null>(null);
  const [error, setError] = useState(false);
  const [open, setOpen] = useState<ArchivedStory | null>(null);

  useEffect(() => {
    const c = new AbortController();
    api
      .get<{ data: { stories: ArchivedStory[] } }>("/stories/archive", { signal: c.signal })
      .then(({ data }) => setStories(data.data.stories))
      .catch(() => { if (!c.signal.aborted) setError(true); });
    return () => c.abort();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") (open ? setOpen(null) : onClose()); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  async function remove(id: string) {
    try {
      await api.delete(`/stories/${id}`);
      setStories((prev) => prev?.filter((s) => s.id !== id) ?? null);
      setOpen(null);
    } catch {}
  }

  const now = Date.now();
  const sections: { title: string; items: ArchivedStory[] }[] = [
    { title: "На этой неделе", items: [] },
    { title: "В этом месяце", items: [] },
    { title: "Раньше", items: [] },
  ];
  for (const s of stories ?? []) {
    const age = now - new Date(s.createdAt).getTime();
    sections[age < 7 * DAY ? 0 : age < 30 * DAY ? 1 : 2].items.push(s);
  }

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-[#0c1014] text-white">
      <header className="grid h-14 shrink-0 grid-cols-[48px_1fr_48px] items-center px-2 pt-[env(safe-area-inset-top)]">
        <button type="button" onClick={onClose} aria-label="Назад" className="grid size-12 place-items-center"><ChevronLeft size={30} /></button>
        <h2 className="text-center text-lg font-bold">Ваши моментальные снимки</h2>
        <span />
      </header>

      <div className="flex-1 overflow-y-auto px-4 pb-10">
        {!stories && !error && <p className="p-10 text-center text-sm text-[#a8a8a8]">Загрузка...</p>}
        {error && <p className="p-10 text-center text-sm text-[#ed4956]">Не удалось загрузить архив.</p>}
        {stories?.length === 0 && (
          <p className="p-10 text-center text-sm text-[#a8a8a8]">У вас пока нет моментальных снимков.</p>
        )}

        {sections.map(({ title, items }) =>
          items.length ? (
            <section key={title} className="mx-auto max-w-[560px] pt-6">
              <h3 className="pb-3 text-lg font-bold">{title}</h3>
              <div className="grid grid-cols-3 gap-3">
                {items.map((s, i) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setOpen(s)}
                    className={`relative aspect-[3/4] overflow-hidden ${SHAPE} ${i % 3 === 0 ? "-rotate-2" : i % 3 === 1 ? "rotate-1" : "rotate-2"}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={s.imageUrl} alt="" className="size-full object-cover" />
                    <span className="absolute top-2 right-3 flex items-center gap-1 text-sm font-semibold drop-shadow-[0_1px_2px_rgba(0,0,0,.8)]">
                      <Eye size={15} /> {s.viewsCount}
                    </span>
                    {new Date(s.expiresAt).getTime() > now && (
                      <span className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-2 py-0.5 text-[10px]">активен</span>
                    )}
                  </button>
                ))}
              </div>
            </section>
          ) : null,
        )}
      </div>

      {open && (
        <div className="fixed inset-0 z-[70] flex flex-col bg-black/95" onClick={() => setOpen(null)}>
          <header className="flex h-14 items-center justify-between px-3 pt-[env(safe-area-inset-top)]">
            <button type="button" aria-label="Закрыть" className="grid size-12 place-items-center"><X size={28} /></button>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); void remove(open.id); }}
              aria-label="Удалить снимок"
              className="grid size-12 place-items-center text-[#ed4956]"
            >
              <Trash2 size={24} />
            </button>
          </header>
          <div className="flex flex-1 items-center justify-center px-6" onClick={(e) => e.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={open.imageUrl} alt="" className={`aspect-[3/4] w-full max-w-[420px] object-cover ${SHAPE}`} />
          </div>
          <p className="pb-[max(2rem,env(safe-area-inset-bottom))] text-center text-sm text-[#a8a8a8]">
            {new Date(open.createdAt).toLocaleString("ru-RU", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}
            {" · "}Просмотры: {open.viewsCount}
          </p>
        </div>
      )}
    </div>
  );
}
