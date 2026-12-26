"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthProvider";
import Avatar from "@/components/posts/Avatar";
import StoryViewer from "./StoryViewer";
import StoryCamera from "./StoryCamera";
import type { StoryGroup } from "@/types/chat";

const RING_NEW = "bg-gradient-to-tr from-[#f9ce34] via-[#ee2a7b] to-[#6228d7]";
const RING_SEEN = "bg-[#363940] md:bg-[#363636]";

export default function StoriesBar() {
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
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  if (!user) return null;

  const ownIndex = groups.findIndex((g) => g.user.id === user.id);
  const own = ownIndex >= 0 ? groups[ownIndex] : null;
  const others = groups.map((g, i) => ({ g, i })).filter(({ g }) => g.user.id !== user.id);

  return (
    <>
      <div className="flex gap-4 overflow-x-auto px-3 py-3 [scrollbar-width:none] md:px-0 [&::-webkit-scrollbar]:hidden">
        {/* Own story */}
        <div className="flex w-[72px] shrink-0 flex-col items-center gap-1">
          <div className="relative">
            <button
              type="button"
              onClick={() => (own ? setViewing(ownIndex) : setCameraOpen(true))}
              aria-label={own ? "Ваш снимок" : "Новый снимок"}
              className={`grid size-[68px] place-items-center rounded-full p-[3px] ${own ? (own.hasUnviewed ? RING_NEW : RING_SEEN) : ""}`}
            >
              <span className="grid size-full place-items-center overflow-hidden rounded-full bg-[#0c1014] p-[2px] md:bg-[#0c1014] [&>*]:size-full [&>*]:text-lg">
                <Avatar author={user} />
              </span>
            </button>
            <button
              type="button"
              onClick={() => setCameraOpen(true)}
              aria-label="Добавить снимок"
              className="absolute -right-0.5 -bottom-0.5 grid size-6 place-items-center rounded-full bg-white text-black ring-[3px] ring-[#0c1014] md:bg-[#4a5df9] md:text-white md:ring-[#0c1014]"
            >
              <Plus size={15} strokeWidth={3} />
            </button>
          </div>
          <span className="w-full truncate text-center text-xs text-[#a8a8a8] md:text-[#a8a8a8]">Ваш снимок</span>
        </div>

        {others.map(({ g, i }) => (
          <button
            key={g.user.id}
            type="button"
            onClick={() => setViewing(i)}
            className="flex w-[72px] shrink-0 flex-col items-center gap-1"
          >
            <span className={`grid size-[68px] place-items-center rounded-full p-[3px] ${g.hasUnviewed ? RING_NEW : RING_SEEN}`}>
              <span className="grid size-full place-items-center overflow-hidden rounded-full bg-[#0c1014] p-[2px] md:bg-[#0c1014] [&>*]:size-full [&>*]:text-lg">
                <Avatar author={g.user} />
              </span>
            </span>
            <span className="w-full truncate text-center text-xs">{g.user.username}</span>
          </button>
        ))}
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
