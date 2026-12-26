"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthProvider";
import Avatar from "@/components/posts/Avatar";
import StoryViewer from "./StoryViewer";
import type { StoryGroup } from "@/types/chat";

export default function StoriesBar() {
  const { user } = useAuth();
  const [groups, setGroups] = useState<StoryGroup[]>([]);
  const [viewing, setViewing] = useState<{ groupIndex: number; storyIndex: number } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    api
      .get<{ data: { stories: StoryGroup[] } }>("/stories", { signal: controller.signal })
      .then(({ data }) => setGroups(data.data.stories))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  if (!user) return null;

  const hasOwnStory = groups.length > 0 && groups[0].user.id === user.id;

  return (
    <>
      <div className="flex gap-3 overflow-x-auto px-3 py-3 scrollbar-none md:px-0">
        {/* Your Story button */}
        {!hasOwnStory && (
          <button
            className="flex shrink-0 flex-col items-center gap-1"
            onClick={() => {/* TODO: open story creation */}}
          >
            <div className="relative flex size-16 items-center justify-center rounded-full bg-[#1a1d29] ring-1 ring-[#363940] md:bg-[#efefef] md:ring-[#dbdbdb]">
              <Avatar author={user} />
              <span className="absolute -right-0.5 -bottom-0.5 flex size-5 items-center justify-center rounded-full bg-[#0095f6] text-white ring-2 ring-[#0e1116] md:ring-white">
                <Plus size={14} strokeWidth={3} />
              </span>
            </div>
            <span className="max-w-16 truncate text-[11px]">Вы</span>
          </button>
        )}

        {groups.map((group, gi) => (
          <button
            key={group.user.id}
            className="flex shrink-0 flex-col items-center gap-1"
            onClick={() => setViewing({ groupIndex: gi, storyIndex: 0 })}
          >
            <div
              className={`flex size-16 items-center justify-center rounded-full p-[3px] ${
                group.hasUnviewed
                  ? "bg-gradient-to-tr from-[#f9ce34] via-[#ee2a7b] to-[#6228d7]"
                  : "bg-[#363940] md:bg-[#dbdbdb]"
              }`}
            >
              <div className="flex size-full items-center justify-center overflow-hidden rounded-full bg-[#0e1116] ring-2 ring-[#0e1116] md:bg-white md:ring-white">
                <span className="[&>*]:size-[56px] [&>*]:text-sm">
                  <Avatar author={group.user} />
                </span>
              </div>
            </div>
            <span className="max-w-16 truncate text-[11px]">
              {group.user.id === user.id ? "Вы" : group.user.username}
            </span>
          </button>
        ))}
      </div>

      {viewing && (
        <StoryViewer
          groups={groups}
          startGroup={viewing.groupIndex}
          startStory={viewing.storyIndex}
          onClose={() => setViewing(null)}
          onViewed={(storyId) => {
            api.post(`/stories/${storyId}/view`).catch(() => {});
            setGroups((prev) =>
              prev.map((g) => ({
                ...g,
                stories: g.stories.map((s) =>
                  s.id === storyId ? { ...s, viewed: true } : s,
                ),
                hasUnviewed: g.stories.some((s) => s.id !== storyId && !s.viewed),
              })),
            );
          }}
        />
      )}
    </>
  );
}
