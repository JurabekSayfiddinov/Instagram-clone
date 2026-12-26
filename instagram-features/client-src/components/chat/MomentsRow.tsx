"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Plus } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthProvider";
import Avatar from "@/components/posts/Avatar";
import StoryViewer from "@/components/stories/StoryViewer";
import StoryCamera from "@/components/stories/StoryCamera";
import type { StoryGroup } from "@/types/chat";

const RING_NEW = "bg-gradient-to-tr from-[#feda75] via-[#d62976] to-[#4f5bd5]";

/** Instagram-style row at the top of Direct: "Ваш снимок" + friends' moments, with note bubbles. */
export default function MomentsRow() {
  const { user } = useAuth();
  const [groups, setGroups] = useState<StoryGroup[]>([]);
  const [viewing, setViewing] = useState<number | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const { data } = await api.get<{ data: { stories: StoryGroup[] } }>("/stories", { signal });
      setGroups(data.data.stories);
    } catch {}
  }, []);

  useEffect(() => {
    const c = new AbortController();
    void load(c.signal);
    return () => c.abort();
  }, [load]);

  if (!user) return null;

  const ownIndex = groups.findIndex((g) => g.user.id === user.id);
  const own = ownIndex >= 0 ? groups[ownIndex] : null;

  return (
    <>
      <div className="flex gap-1 overflow-x-auto px-4 pt-9 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {/* Own */}
        <div className="relative flex w-[88px] shrink-0 flex-col items-center gap-1.5">
          <Bubble onClick={() => setCameraOpen(true)} muted>
            {own ? `${own.stories.length} ${own.stories.length === 1 ? "снимок" : "снимка"}` : "Новый снимок..."}
          </Bubble>
          <button
            type="button"
            onClick={() => (own ? setViewing(ownIndex) : setCameraOpen(true))}
            className={`relative grid size-[74px] place-items-center rounded-full ${own ? `${own.hasUnviewed ? RING_NEW : "bg-[#363636]"} p-[3px]` : ""}`}
            aria-label="Ваш снимок"
          >
            <span className="grid size-full place-items-center overflow-hidden rounded-full bg-[#0c1014] p-[2px] [&>*]:size-full [&>*]:text-2xl">
              <Avatar author={user} />
            </span>
          </button>
          <button
            type="button"
            onClick={() => setCameraOpen(true)}
            aria-label="Добавить снимок"
            className="absolute top-[86px] right-2 grid size-6 place-items-center rounded-full bg-white text-black ring-[3px] ring-[#0c1014]"
          >
            <Plus size={15} strokeWidth={3} />
          </button>
          <span className="w-full truncate text-center text-xs text-[#a8a8a8]">Ваш снимок</span>
        </div>

        {groups.map((g, i) =>
          g.user.id === user.id ? null : (
            <div key={g.user.id} className="relative flex w-[88px] shrink-0 flex-col items-center gap-1.5">
              <Bubble onClick={() => setViewing(i)}>📸 {g.stories.length}</Bubble>
              <button
                type="button"
                onClick={() => setViewing(i)}
                className={`grid size-[74px] place-items-center rounded-full p-[3px] ${g.hasUnviewed ? RING_NEW : "bg-[#363636]"}`}
                aria-label={`Снимки ${g.user.username}`}
              >
                <span className="grid size-full place-items-center overflow-hidden rounded-full bg-[#0c1014] p-[2px] [&>*]:size-full [&>*]:text-2xl">
                  <Avatar author={g.user} />
                </span>
              </button>
              <span className="w-full truncate text-center text-xs">{g.user.fullName || g.user.username}</span>
            </div>
          ),
        )}
      </div>

      {viewing !== null && (
        <StoryViewer
          groups={groups}
          startGroup={viewing}
          startStory={0}
          onClose={() => setViewing(null)}
          onViewed={(storyId) => {
            api.post(`/stories/${storyId}/view`).catch(() => {});
            setGroups((prev) =>
              prev.map((g) => {
                const stories = g.stories.map((s) => (s.id === storyId ? { ...s, viewed: true } : s));
                return { ...g, stories, hasUnviewed: stories.some((s) => !s.viewed) };
              }),
            );
          }}
        />
      )}
      {cameraOpen && <StoryCamera onClose={() => setCameraOpen(false)} onPublished={() => void load()} />}
    </>
  );
}

function Bubble({ children, onClick, muted = false }: { children: ReactNode; onClick: () => void; muted?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`absolute -top-7 z-[1] max-w-[96px] truncate rounded-2xl bg-[#363636] px-3 py-1.5 text-xs shadow-lg after:absolute after:-bottom-1 after:left-6 after:size-2.5 after:rounded-full after:bg-[#363636] ${muted ? "text-[#a8a8a8]" : "text-white"}`}
    >
      {children}
    </button>
  );
}
