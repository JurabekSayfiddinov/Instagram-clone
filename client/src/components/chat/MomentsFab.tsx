"use client";

import { useCallback, useEffect, useState } from "react";
import { Camera } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthProvider";
import StoryViewer from "@/components/stories/StoryViewer";
import StoryCamera from "@/components/stories/StoryCamera";
import type { StoryGroup } from "@/types/chat";

/** Floating "моментальные снимки" button at the bottom-right of Direct, like Instagram. */
export default function MomentsFab({ className = "" }: { className?: string }) {
  const { user } = useAuth();
  const [groups, setGroups] = useState<StoryGroup[]>([]);
  const [viewing, setViewing] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  // what the open viewer shows; fixed while it is open so a snapshot doesn't vanish mid-view
  const [session, setSession] = useState<StoryGroup[] | null>(null);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get<{ data: { stories: StoryGroup[] } }>("/stories");
      setGroups(data.data.stories);
    } catch {}
  }, []);

  useEffect(() => {
    const first = setTimeout(() => void load(), 0);
    const id = setInterval(() => void load(), 30000);
    return () => { clearTimeout(first); clearInterval(id); };
  }, [load]);

  // View once, like Instagram: only other people's snapshots you haven't seen yet.
  // Your own snapshots are not shown here, only in the archive (grid button in the camera).
  const visible = groups
    .filter((g) => g.user.id !== user?.id)
    .map((g) => ({ ...g, stories: g.stories.filter((s) => !s.viewed) }))
    .filter((g) => g.stories.length > 0);
  const ordered = visible;
  const unviewed = visible.reduce((n, g) => n + g.stories.length, 0);
  const thumbs = ordered.flatMap((g) => g.stories).slice(0, 2);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (ordered.length) { setSession(ordered); setViewing(true); } else setCameraOpen(true);
        }}
        aria-label="Моментальные снимки"
        className={`fixed z-20 grid size-[62px] place-items-center ${className}`}
      >
        {thumbs.length ? (
          <span className="relative block size-[54px]">
            {thumbs[1] && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={thumbs[1].imageUrl} alt="" className="absolute inset-0 size-full rotate-[10deg] rounded-[38%/32%] border-2 border-white object-cover opacity-80" />
            )}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={thumbs[0].imageUrl} alt="" className="absolute inset-0 size-full -rotate-[6deg] rounded-[38%/32%] border-2 border-white object-cover shadow-lg" />
          </span>
        ) : (
          <span className="grid size-[54px] -rotate-[6deg] place-items-center rounded-[38%/32%] border-2 border-white bg-[#25292e] shadow-lg">
            <Camera size={24} />
          </span>
        )}
        {unviewed > 0 && (
          <span className="absolute -top-1 -right-1 grid h-6 min-w-6 place-items-center rounded-full bg-[#ff3040] px-1.5 text-xs font-bold text-white ring-2 ring-[#0c1014]">
            {unviewed}
          </span>
        )}
      </button>

      {viewing && session && session.length > 0 && (
        <StoryViewer
          groups={session}
          startGroup={0}
          startStory={0}
          onClose={() => { setViewing(false); setSession(null); }}
          onOpenCamera={() => { setViewing(false); setSession(null); setCameraOpen(true); }}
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
