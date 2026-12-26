"use client";

import { createContext, useContext } from "react";
import type { ConversationPreview } from "@/types/chat";

export type DirectContextValue = {
  conversations: ConversationPreview[];
  loading: boolean;
  reload: () => void;
  openCompose: () => void;
};

export const DirectContext = createContext<DirectContextValue | null>(null);

export function useDirect() {
  const ctx = useContext(DirectContext);
  if (!ctx) throw new Error("useDirect must be used inside the Direct layout");
  return ctx;
}

// Instagram dark palette
export const IG = {
  bg: "bg-[#0c1014]",
  border: "border-[#25292e]",
  muted: "text-[#a8a8a8]",
  field: "bg-[#25292e]",
  blue: "bg-[#4a5df9]",
  hover: "hover:bg-[#1a1e23]",
};

export function formatTime(dateStr: string): string {
  const mins = Math.floor((Date.now() - new Date(dateStr).getTime()) / 60000);
  if (mins < 1) return "сейчас";
  if (mins < 60) return `${mins} мин.`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} ч.`;
  const days = Math.floor(hours / 24);
  return days < 7 ? `${days} дн.` : `${Math.floor(days / 7)} нед.`;
}
