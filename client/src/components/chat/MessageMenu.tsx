"use client";

import { useEffect, type ReactNode } from "react";
import { Copy, Reply, Trash2, Undo2 } from "lucide-react";
import { ReactionBar } from "./EmojiReactions";

/** Long-press / right-click menu for a message, like Instagram: emoji row above, actions below. */
export default function MessageMenu({ preview, mine, time, myReaction, canCopy, onReact, onReply, onCopy, onUnsend, onClose }: {
  preview: ReactNode;
  mine: boolean;
  time: string;
  myReaction: string | null;
  canCopy: boolean;
  onReact: (emoji: string) => void;
  onReply: () => void;
  onCopy: () => void;
  onUnsend: () => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const item = "flex w-full items-center gap-4 px-5 py-3.5 text-left text-[17px] hover:bg-white/5";
  const act = (fn: () => void) => () => { fn(); onClose(); };

  return (
    <div
      className="fixed inset-0 z-[200] flex flex-col justify-center bg-black/55 px-4 backdrop-blur-xl"
      onClick={onClose}
      role="dialog"
      aria-label="Действия с сообщением"
    >
      <div className={`mx-auto flex w-full max-w-md flex-col gap-3 ${mine ? "items-end" : "items-start"}`} onClick={(e) => e.stopPropagation()}>
        <ReactionBar selected={myReaction} onPick={(e) => { onReact(e); onClose(); }} />
        <div className="pointer-events-none max-w-full">{preview}</div>
        <div className="w-64 overflow-hidden rounded-3xl bg-[#2c2f34]/95 py-1 text-white shadow-2xl">
          <p className="px-5 pt-3 pb-1 text-sm text-[#a8a8a8]">{time}</p>
          <button type="button" className={item} onClick={act(onReply)}><Reply size={22} /> Ответить</button>
          {canCopy && <button type="button" className={item} onClick={act(onCopy)}><Copy size={22} /> Копировать</button>}
          {myReaction && (
            <button type="button" className={item} onClick={act(() => onReact(myReaction))}><Trash2 size={22} /> Убрать реакцию</button>
          )}
          {mine && (
            <button type="button" className={`${item} text-[#ff6b81]`} onClick={act(onUnsend)}><Undo2 size={22} /> Отменить отправку</button>
          )}
        </div>
      </div>
    </div>
  );
}
