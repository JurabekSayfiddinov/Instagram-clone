"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthProvider";
import Avatar from "@/components/posts/Avatar";
import type { Author } from "@/types/post";

type Note = { id: string; text: string; createdAt: string; user: Author };
const MAX = 60;

/** Instagram-style notes row at the top of Direct ("Ваша заметка"). */
export default function NotesRow() {
  const { user } = useAuth();
  const [notes, setNotes] = useState<Note[]>([]);
  const [editorOpen, setEditorOpen] = useState(false);
  const [openNote, setOpenNote] = useState<Note | null>(null);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get<{ data: Note[] }>("/notes");
      setNotes(data.data);
    } catch {}
  }, []);

  useEffect(() => {
    const id = setTimeout(() => void load(), 0);
    return () => clearTimeout(id);
  }, [load]);

  if (!user) return null;

  const mine = notes.find((n) => n.user.id === user.id) ?? null;
  const others = notes.filter((n) => n.user.id !== user.id);

  return (
    <>
      <div className="flex gap-2 overflow-x-auto px-3 pt-16 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <NoteItem
          author={user}
          label="Ваша заметка"
          muted={!mine}
          onClick={() => setEditorOpen(true)}
        >
          {mine ? mine.text : "Пусть здесь будет комфортно..."}
        </NoteItem>
        {others.map((n) => (
          <NoteItem key={n.id} author={n.user} label={n.user.fullName || n.user.username} onClick={() => setOpenNote(n)}>
            {n.text}
          </NoteItem>
        ))}
      </div>

      {editorOpen && (
        <NoteEditor
          initial={mine?.text ?? ""}
          hasNote={!!mine}
          onClose={() => setEditorOpen(false)}
          onSaved={() => { setEditorOpen(false); void load(); }}
        />
      )}

      {openNote && (
        <div className="fixed inset-0 z-50 grid place-items-end bg-black/60 md:place-items-center" onClick={() => setOpenNote(null)}>
          <div className="grid w-full justify-items-center gap-3 rounded-t-3xl bg-[#25292e] px-6 pt-14 pb-10 md:max-w-sm md:rounded-3xl" onClick={(e) => e.stopPropagation()}>
            <div className="relative">
              <span className="absolute -top-12 left-1/2 max-w-[220px] -translate-x-1/2 rounded-2xl bg-[#363a40] px-4 py-2 text-center text-sm">{openNote.text}</span>
              <span className="block size-24 overflow-hidden rounded-full [&>*]:size-24 [&>*]:text-3xl"><Avatar author={openNote.user} /></span>
            </div>
            <p className="font-semibold">{openNote.user.username}</p>
            <p className="text-xs text-[#a8a8a8]">{ago(openNote.createdAt)}</p>
          </div>
        </div>
      )}
    </>
  );
}

function NoteItem({ author, label, muted = false, onClick, children }: { author: Author; label: string; muted?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="relative flex w-[106px] shrink-0 flex-col items-center gap-1.5">
      <span className={`absolute -top-14 z-[1] line-clamp-3 w-[104px] rounded-[20px] bg-[#25292e] px-2.5 py-2 text-center text-[13px] leading-4 shadow-md ${muted ? "text-[#a8a8a8]" : "text-white"}`}>
        {children}
        <span className="absolute -bottom-1.5 left-7 size-3 rounded-full bg-[#25292e]" />
        <span className="absolute -bottom-3 left-5 size-1.5 rounded-full bg-[#25292e]" />
      </span>
      <span className="mt-2 block size-[72px] overflow-hidden rounded-full [&>*]:size-[72px] [&>*]:text-2xl"><Avatar author={author} /></span>
      <span className="w-full truncate text-center text-xs text-[#a8a8a8]">{label}</span>
    </button>
  );
}

function NoteEditor({ initial, hasNote, onClose, onSaved }: { initial: string; hasNote: boolean; onClose: () => void; onSaved: () => void }) {
  const { user } = useAuth();
  const [text, setText] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    if (!text.trim() || busy) return;
    setBusy(true);
    try {
      await api.put("/notes", { text: text.trim() });
      onSaved();
    } catch {
      setError("Не удалось сохранить.");
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    try {
      await api.delete("/notes");
      onSaved();
    } catch {
      setError("Не удалось удалить.");
      setBusy(false);
    }
  }

  if (!user) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#0c1014] text-white md:items-center md:justify-center md:bg-black/70" onClick={onClose}>
      <div className="flex flex-1 flex-col md:h-[520px] md:w-[420px] md:flex-none md:rounded-2xl md:bg-[#0c1014]" onClick={(e) => e.stopPropagation()}>
        <header className="grid h-14 grid-cols-[48px_1fr_auto] items-center px-2">
          <button type="button" onClick={onClose} aria-label="Закрыть" className="grid size-12 place-items-center"><X size={26} /></button>
          <h2 className="text-center font-bold">Новая заметка</h2>
          <button type="button" onClick={() => void save()} disabled={!text.trim() || busy} className="px-3 font-semibold text-[#4a5df9] disabled:opacity-40">
            Поделиться
          </button>
        </header>

        <div className="grid flex-1 place-items-center px-6">
          <div className="grid justify-items-center gap-2">
            <div className="relative mb-2 w-[230px] rounded-[26px] bg-[#25292e] px-4 py-3">
              <textarea
                autoFocus
                value={text}
                maxLength={MAX}
                onChange={(e) => setText(e.target.value)}
                placeholder="Чем делитесь?"
                rows={3}
                className="w-full resize-none bg-transparent text-center text-[15px] outline-none placeholder:text-[#a8a8a8]"
              />
              <span className="absolute -bottom-2 left-12 size-4 rounded-full bg-[#25292e]" />
              <span className="absolute -bottom-5 left-9 size-2 rounded-full bg-[#25292e]" />
            </div>
            <span className="mt-4 block size-28 overflow-hidden rounded-full [&>*]:size-28 [&>*]:text-4xl"><Avatar author={user} /></span>
            <p className="text-xs text-[#a8a8a8]">{text.length}/{MAX} · Видна подписчикам 24 часа</p>
            {error && <p role="alert" className="text-sm text-[#ed4956]">{error}</p>}
          </div>
        </div>

        {hasNote && (
          <button type="button" onClick={() => void remove()} disabled={busy} className="m-4 rounded-lg py-3 font-semibold text-[#ed4956] disabled:opacity-40">
            Удалить заметку
          </button>
        )}
      </div>
    </div>
  );
}

function ago(date: string) {
  const mins = Math.floor((Date.now() - new Date(date).getTime()) / 60000);
  if (mins < 60) return `${Math.max(mins, 1)} мин.`;
  return `${Math.floor(mins / 60)} ч.`;
}
