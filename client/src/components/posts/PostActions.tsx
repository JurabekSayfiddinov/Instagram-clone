"use client";

import { Trash2 } from "lucide-react";
import { useState } from "react";
import type { FormEvent } from "react";
import { deletePost, getErrorMessage, updatePost } from "@/lib/post-api";
import type { Post } from "@/types/post";
import ConfirmDialog from "./ConfirmDialog";

type Props = {
  post: Post;
  onChange: (post: Post) => void;
  onDelete: (postId: string) => void;
};

export default function PostActions({ post, onChange, onDelete }: Props) {
  const [isEditing, setIsEditing] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [caption, setCaption] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const openEdit = () => {
    setCaption(post.caption || "");
    setError("");
    setIsEditing(true);
  };

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    setIsLoading(true);
    setError("");

    try {
      onChange(await updatePost(post.id, caption));
      setIsEditing(false);
    } catch (error) {
      setError(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async () => {
    setIsConfirming(false);
    setIsLoading(true);
    setError("");

    try {
      await deletePost(post.id);
      onDelete(post.id);
    } catch (error) {
      setError(getErrorMessage(error));
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-3 border-t border-slate-700 pt-4 text-sm">
      {isEditing ? (
        <form onSubmit={handleSave} className="flex flex-col gap-3">
          <label className="flex flex-col gap-2 font-medium">
            Edit caption
            <textarea
              value={caption}
              onChange={(event) => setCaption(event.target.value)}
              maxLength={1000}
              rows={3}
              disabled={isLoading}
              className="rounded-xl border border-slate-700 bg-[#11131b] p-3 text-base font-normal outline-none focus:border-violet-500"
            />
          </label>

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={isLoading}
              className="rounded-lg bg-violet-600 px-4 py-2 font-semibold text-white transition hover:bg-violet-500 disabled:opacity-50"
            >
              {isLoading ? "Saving..." : "Save"}
            </button>
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              disabled={isLoading}
              className="rounded-lg px-4 py-2 font-semibold transition hover:bg-slate-700 disabled:opacity-50"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={openEdit}
            disabled={isLoading}
            className="rounded-lg px-4 py-2 font-semibold text-violet-400 transition hover:bg-violet-500/10 disabled:opacity-50"
          >
            Edit
          </button>
          <button
            type="button"
            onClick={() => setIsConfirming(true)}
            disabled={isLoading}
            className="flex items-center gap-2 rounded-lg px-4 py-2 font-semibold text-red-400 transition hover:bg-red-500/10 disabled:opacity-50"
          >
            <Trash2 size={18} />
            {isLoading ? "Deleting..." : "Delete"}
          </button>
        </div>
      )}

      {isConfirming && (
        <ConfirmDialog
          title="Delete this post?"
          onConfirm={handleDelete}
          onCancel={() => setIsConfirming(false)}
        />
      )}

      {error && (
        <p
          role="alert"
          className="rounded-xl bg-red-500/10 px-3 py-2 text-red-400"
        >
          {error}
        </p>
      )}
    </div>
  );
}
