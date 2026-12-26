"use client";

import { Send } from "lucide-react";
import { useDirect } from "@/components/chat/DirectContext";

/** Right pane on desktop when no chat is open (on mobile the list from the layout is shown). */
export default function DirectEmptyPage() {
  const { openCompose } = useDirect();

  return (
    <div className="grid flex-1 place-items-center p-6">
      <div className="grid justify-items-center gap-3 text-center">
        <span className="grid size-24 place-items-center rounded-full border-2 border-white">
          <Send size={44} strokeWidth={1.4} className="-translate-x-0.5 translate-y-0.5" />
        </span>
        <h2 className="mt-1 text-xl">Ваши сообщения</h2>
        <p className="text-sm text-[#a8a8a8]">Отправляйте личные фото и сообщения другу или группе</p>
        <button type="button" onClick={openCompose} className="mt-2 rounded-lg bg-[#4a5df9] px-4 py-2 text-sm font-semibold text-white hover:bg-[#3b4ee0]">
          Отправить сообщение
        </button>
      </div>
    </div>
  );
}
