"use client";

import { useCallback, useEffect, useState } from "react";
import { Camera, LayoutGrid, Send, X } from "lucide-react";
import { FloatingEmoji, ReactionBar } from "@/components/chat/EmojiReactions";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthProvider";
import Avatar from "@/components/posts/Avatar";
import type { StoryGroup } from "@/types/chat";
import StoryArchive from "./StoryArchive";

type Props = {
  groups: StoryGroup[];
  startGroup: number;
  startStory: number;
  onClose: () => void;
  onViewed: (storyId: string) => void;
  onOpenCamera?: () => void;
};

const SHAPE = "rounded-[38%/30%]";

export default function StoryViewer({ groups, startGroup, startStory, onClose, onViewed, onOpenCamera }: Props) {
  const { user } = useAuth();
  const [groupIdx, setGroupIdx] = useState(startGroup);
  const [storyIdx, setStoryIdx] = useState(startStory);
  const [reply, setReply] = useState("");
  const [toast, setToast] = useState("");
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [floating, setFloating] = useState<{ emoji: string; key: number } | null>(null);

  const group = groups[groupIdx];
  const story = group?.stories[storyIdx];
  const isOwn = group?.user.id === user?.id;

  const goNext = useCallback(() => {
    if (!group) return;
    if (storyIdx < group.stories.length - 1) setStoryIdx((i) => i + 1);
    else if (groupIdx < groups.length - 1) { setGroupIdx((i) => i + 1); setStoryIdx(0); }
    else onClose();
  }, [group, storyIdx, groupIdx, groups.length, onClose]);

  const goPrev = useCallback(() => {
    if (storyIdx > 0) setStoryIdx((i) => i - 1);
    else if (groupIdx > 0) { setGroupIdx((i) => i - 1); setStoryIdx(groups[groupIdx - 1].stories.length - 1); }
  }, [storyIdx, groupIdx, groups]);

  // Mark viewed (no timer: like Instagram snapshots, you tap to go on)
  useEffect(() => {
    if (story && !story.viewed) onViewed(story.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [story?.id]);

  // Keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") goNext();
      if (e.key === "ArrowLeft") goPrev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, goNext, goPrev]);

  async function sendToAuthor(text: string, reaction = false) {
    if (!group || !story || isOwn || !text.trim()) return;
    if (reaction) {
      setFloating({ emoji: text, key: Date.now() });
      setTimeout(() => setFloating(null), 1100);
    }
    try {
      const { data } = await api.post<{ data: { conversation: { id: string } } }>("/chat", { userId: group.user.id });
      // like Instagram: the message carries the snapshot so the author sees what you reacted to
      await api.post(`/chat/${data.data.conversation.id}/messages`, {
        content: reaction ? `Отреагировал(а) на ваш снимок ${text}` : text.trim(),
        imageUrl: story.imageUrl,
      });
      setToast("Отправлено");
    } catch {
      setToast("Не удалось отправить");
    }
    setTimeout(() => setToast(""), 1500);
  }

  if (!group || !story) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#121212] text-white">
      {/* Top bar */}
      <header className="flex h-14 items-center justify-between px-4 pt-[env(safe-area-inset-top)]">
        <button type="button" onClick={onClose} aria-label="Закрыть" className="grid size-10 place-items-center">
          <X size={30} strokeWidth={1.8} />
        </button>
        <div className="flex items-center gap-4">
          <button type="button" onClick={() => setArchiveOpen(true)} aria-label="Ваши моментальные снимки" className="grid size-10 place-items-center">
            <LayoutGrid size={28} strokeWidth={1.8} />
          </button>
          {onOpenCamera && (
            <button type="button" onClick={onOpenCamera} aria-label="Новый снимок" className="grid size-10 place-items-center">
              <Camera size={28} strokeWidth={1.8} />
            </button>
          )}
        </div>
      </header>

      {/* Stacked card */}
      <div className="relative flex min-h-0 flex-1 items-center justify-center px-6 py-4">
        <div className="relative aspect-[3/4] h-full max-h-[560px] max-w-full">
          {group.stories.length - storyIdx > 2 && (
            <div className={`absolute inset-0 -translate-y-5 scale-[0.9] bg-[#e8dccb]/80 ${SHAPE}`} />
          )}
          {group.stories.length - storyIdx > 1 && (
            <div className={`absolute inset-0 -translate-y-2.5 scale-[0.95] bg-[#efe6d8] ${SHAPE}`} />
          )}
          <div
            className={`absolute inset-0 overflow-hidden bg-black ${SHAPE}`}
            onPointerUp={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              if (e.clientX - r.left < r.width / 3) goPrev(); else goNext();
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={story.imageUrl} alt="" draggable={false} className="size-full select-none object-cover" />
          </div>
          <span className="absolute -bottom-9 left-0 -rotate-[20deg] text-sm text-white/80">
            {storyIdx + 1} из {group.stories.length}
          </span>
        </div>
      </div>

      {/* Author */}
      <div className="flex items-center justify-center gap-3 pt-10">
        <span className="size-11 overflow-hidden rounded-full [&>*]:size-11"><Avatar author={group.user} /></span>
        <span className="text-base">
          <span className="font-semibold">{group.user.username}</span>
          <span className="text-white/70"> · {timeAgo(story.createdAt)}</span>
          {isOwn && <span className="block text-sm text-white/60">Просмотры: {story.viewsCount}</span>}
        </span>
      </div>

      {/* Reactions + reply */}
      {!isOwn ? (
        <div className="grid gap-4 px-6 pt-6 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <div className="flex justify-center">
            <ReactionBar onPick={(emoji) => void sendToAuthor(emoji, true)} />
          </div>
          <form
            onSubmit={(e) => { e.preventDefault(); void sendToAuthor(reply); setReply(""); }}
            className="flex items-center gap-2 rounded-full bg-[#2a2a2a] px-5 py-3"
          >
            <input
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              placeholder={`Ответьте ${group.user.username}...`}
              className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-white/60"
            />
            {reply.trim() && (
              <button type="submit" aria-label="Отправить" className="text-[#4a5df9]"><Send size={20} /></button>
            )}
          </form>
        </div>
      ) : (
        <div className="pb-[max(2rem,env(safe-area-inset-bottom))]" />
      )}

      {floating && <FloatingEmoji key={floating.key} emoji={floating.emoji} />}

      {archiveOpen && <StoryArchive onClose={() => setArchiveOpen(false)} />}

      {toast && (
        <div className="pointer-events-none fixed inset-x-0 bottom-28 flex justify-center">
          <span className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-black">{toast}</span>
        </div>
      )}
    </div>
  );
}

function timeAgo(date: string) {
  const mins = Math.floor((Date.now() - new Date(date).getTime()) / 60000);
  if (mins < 1) return "сейчас";
  if (mins < 60) return `${mins} мин.`;
  return `${Math.floor(mins / 60)} ч.`;
}
