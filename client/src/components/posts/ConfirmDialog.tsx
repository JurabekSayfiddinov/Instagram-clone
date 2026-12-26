"use client";

import { useEffect, useRef } from "react";
import { closeOnBackdrop } from "@/lib/dialog";

type Props = {
  title: string;
  onConfirm: () => void;
  onCancel: () => void;
};

export default function ConfirmDialog({ title, onConfirm, onCancel }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();

    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      onCancel={onCancel}
      onClick={closeOnBackdrop}
      onClose={onCancel}
      aria-label={title}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl bg-[#1a1d29] p-6 text-center text-white ring-1 ring-slate-700 backdrop:bg-black/70"
    >
      <h2 className="text-lg font-bold">{title}</h2>
      <p className="mt-2 text-sm text-slate-400">
        This action cannot be undone.
      </p>

      <div className="mt-6 flex gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 rounded-xl bg-slate-800 px-4 py-3 text-sm font-semibold transition hover:bg-slate-700"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="flex-1 rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold transition hover:bg-red-500"
        >
          Delete
        </button>
      </div>
    </dialog>
  );
}
