"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { X, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import Avatar from "@/components/posts/Avatar";
import type { StoryGroup } from "@/types/chat";

interface Props {
  groups: StoryGroup[];
  startGroup: number;
  startStory: number;
  onClose: () => void;
  onViewed: (storyId: string) => void;
}

const STORY_DURATION = 5000; // 5 seconds per story

export default function StoryViewer({ groups, startGroup, startStory, onClose, onViewed }: Props) {
  const [groupIdx, setGroupIdx] = useState(startGroup);
  const [storyIdx, setStoryIdx] = useState(startStory);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval>>();
  const startTimeRef = useRef(Date.now());

  const group = groups[groupIdx];
  const story = group?.stories[storyIdx];

  const goNext = useCallback(() => {
    if (!group) return;
    if (storyIdx < group.stories.length - 1) {
      setStoryIdx(storyIdx + 1);
      setProgress(0);
    } else if (groupIdx < groups.length - 1) {
      setGroupIdx(groupIdx + 1);
      setStoryIdx(0);
      setProgress(0);
    } else {
      onClose();
    }
  }, [group, storyIdx, groupIdx, groups.length, onClose]);

  const goPrev = useCallback(() => {
    if (storyIdx > 0) {
      setStoryIdx(storyIdx - 1);
      setProgress(0);
    } else if (groupIdx > 0) {
      const prevGroup = groups[groupIdx - 1];
      setGroupIdx(groupIdx - 1);
      setStoryIdx(prevGroup.stories.length - 1);
      setProgress(0);
    }
  }, [storyIdx, groupIdx, groups]);

  // Mark as viewed
  useEffect(() => {
    if (story && !story.viewed) {
      onViewed(story.id);
    }
  }, [story?.id]);

  // Auto-advance timer
  useEffect(() => {
    if (paused || !story) return;

    startTimeRef.current = Date.now() - progress * STORY_DURATION;

    timerRef.current = setInterval(() => {
      const elapsed = Date.now() - startTimeRef.current;
      const p = Math.min(elapsed / STORY_DURATION, 1);
      setProgress(p);
      if (p >= 1) {
        clearInterval(timerRef.current);
        goNext();
      }
    }, 50);

    return () => clearInterval(timerRef.current);
  }, [groupIdx, storyIdx, paused, goNext]);

  // Reset progress on story change
  useEffect(() => {
    setProgress(0);
    startTimeRef.current = Date.now();
  }, [groupIdx, storyIdx]);

  // Keyboard
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") goNext();
      if (e.key === "ArrowLeft") goPrev();
      if (e.key === " ") { e.preventDefault(); setPaused((p) => !p); }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose, goNext, goPrev]);

  if (!group || !story) return null;

  const timeAgo = getTimeAgo(story.createdAt);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/95">
      {/* Close */}
      <button onClick={onClose} className="absolute top-4 right-4 z-10 text-white" aria-label="Close">
        <X size={28} />
      </button>

      {/* Previous */}
      {(groupIdx > 0 || storyIdx > 0) && (
        <button
          onClick={goPrev}
          className="absolute left-2 z-10 flex size-10 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-sm md:left-6"
          aria-label="Previous"
        >
          <ChevronLeft size={24} />
        </button>
      )}

      {/* Next */}
      {(groupIdx < groups.length - 1 || storyIdx < group.stories.length - 1) && (
        <button
          onClick={goNext}
          className="absolute right-2 z-10 flex size-10 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-sm md:right-6"
          aria-label="Next"
        >
          <ChevronRight size={24} />
        </button>
      )}

      {/* Story card */}
      <div className="relative flex h-full max-h-[920px] w-full max-w-[420px] flex-col overflow-hidden rounded-none bg-black md:rounded-2xl">
        {/* Progress bars */}
        <div className="absolute inset-x-0 top-0 z-10 flex gap-1 px-2 pt-2">
          {group.stories.map((s, i) => (
            <div key={s.id} className="h-[2px] flex-1 rounded-full bg-white/30">
              <div
                className="h-full rounded-full bg-white transition-[width] duration-100"
                style={{
                  width:
                    i < storyIdx
                      ? "100%"
                      : i === storyIdx
                      ? `${progress * 100}%`
                      : "0%",
                }}
              />
            </div>
          ))}
        </div>

        {/* Header */}
        <div className="absolute inset-x-0 top-0 z-10 flex items-center gap-3 bg-gradient-to-b from-black/60 to-transparent px-4 pt-6 pb-8">
          <div className="size-9 overflow-hidden rounded-full [&>*]:size-9 [&>*]:text-xs">
            <Avatar author={group.user} />
          </div>
          <span className="text-sm font-semibold text-white">{group.user.username}</span>
          <span className="text-xs text-white/60">{timeAgo}</span>
          <button
            onClick={() => setPaused((p) => !p)}
            className="ml-auto text-white"
            aria-label={paused ? "Play" : "Pause"}
          >
            {paused ? <Play size={18} /> : <Pause size={18} />}
          </button>
        </div>

        {/* Image */}
        <img
          src={story.imageUrl}
          alt=""
          className="size-full object-contain"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const x = e.clientX - rect.left;
            if (x < rect.width / 3) goPrev();
            else goNext();
          }}
          draggable={false}
        />
      </div>
    </div>
  );
}

function getTimeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "только что";
  if (mins < 60) return `${mins} мин.`;
  const hours = Math.floor(mins / 60);
  return `${hours} ч.`;
}
