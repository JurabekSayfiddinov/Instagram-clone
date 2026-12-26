"use client";

import { useState } from "react";
import { Plus } from "lucide-react";

export const QUICK_REACTIONS = ["❤️", "😂", "😮", "😢", "😡", "👍"];

const ALL_EMOJI = [
  "❤️", "🧡", "💛", "💚", "💙", "💜", "🖤", "🤍", "💔", "❤️‍🔥", "💯", "✨",
  "😀", "😃", "😄", "😁", "😆", "😅", "🤣", "😂", "🙂", "😉", "😊", "😇",
  "🥰", "😍", "🤩", "😘", "😋", "😜", "🤪", "😎", "🤓", "🥳", "😏", "😌",
  "😮", "😯", "😲", "😳", "🥺", "😢", "😭", "😤", "😡", "🤬", "😱", "😨",
  "🤔", "🤫", "🤭", "🙄", "😬", "😴", "🤯", "🥶", "🥵", "🤢", "😷", "🤡",
  "👍", "👎", "👏", "🙌", "🙏", "💪", "👌", "✌️", "🤝", "👋", "🤞", "🫶",
  "🔥", "🎉", "🎊", "🎁", "🌹", "🌸", "☀️", "🌙", "⭐", "⚡", "🌈", "💐",
  "😺", "🐶", "🐱", "🦊", "🐼", "🦁", "🐵", "🦋", "🍕", "🍰", "☕", "⚽",
];

/** Emoji row like Instagram: 6 quick reactions + "+" for the full list. */
export function ReactionBar({ onPick, selected, className = "" }: {
  onPick: (emoji: string) => void;
  selected?: string | null;
  className?: string;
}) {
  const [all, setAll] = useState(false);

  return (
    <div className={`rounded-[28px] bg-[#1f2226] p-1.5 shadow-2xl ring-1 ring-white/5 ${className}`}>
      {all ? (
        <div className="grid max-h-64 w-[300px] grid-cols-8 gap-0.5 overflow-y-auto p-1">
          {ALL_EMOJI.map((e) => (
            <button key={e} type="button" onClick={() => onPick(e)}
              className={`grid size-9 place-items-center rounded-full text-2xl transition-transform hover:scale-125 ${selected === e ? "bg-white/15" : ""}`}>
              {e}
            </button>
          ))}
        </div>
      ) : (
        <div className="flex items-center gap-0.5">
          {QUICK_REACTIONS.map((e) => (
            <button key={e} type="button" onClick={() => onPick(e)} aria-label={`Реакция ${e}`}
              className={`grid size-11 place-items-center rounded-full text-[28px] transition-transform hover:scale-125 active:scale-95 ${selected === e ? "bg-white/15" : ""}`}>
              {e}
            </button>
          ))}
          <button type="button" onClick={() => setAll(true)} aria-label="Все эмодзи"
            className="grid size-11 place-items-center rounded-full text-[#a8a8a8] hover:bg-white/10 hover:text-white">
            <Plus size={26} />
          </button>
        </div>
      )}
    </div>
  );
}

/** A big emoji that floats up and fades, shown after reacting to a story/moment. */
export function FloatingEmoji({ emoji }: { emoji: string }) {
  return (
    <div className="pointer-events-none fixed inset-0 z-[400] grid place-items-center">
      <span className="animate-[reaction-pop_1.1s_ease-out_forwards] text-[96px] drop-shadow-2xl">{emoji}</span>
      <style>{`@keyframes reaction-pop{0%{transform:scale(.3) translateY(40px);opacity:0}25%{transform:scale(1.15) translateY(0);opacity:1}60%{transform:scale(1) translateY(-10px);opacity:1}100%{transform:scale(1) translateY(-120px);opacity:0}}`}</style>
    </div>
  );
}
