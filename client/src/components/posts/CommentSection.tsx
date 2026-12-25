"use client";

import { Smile, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import Link from "next/link";
import {
  approveComment,
  createComment,
  deleteComment,
  getComments,
  getErrorMessage,
} from "@/lib/post-api";
import type { Author, Comment, CommentsPage } from "@/types/post";
import Avatar from "./Avatar";
import ConfirmDialog from "./ConfirmDialog";

type Props = {
  postId: string;
  currentUserId: string;
  onCountChange: (change: number) => void;
  caption: string | null;
  author: Author;
  actions?: ReactNode;
};

export default function CommentSection({
  postId,
  currentUserId,
  onCountChange,
  caption,
  author,
  actions,
}: Props) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [content, setContent] = useState("");
  const [deleteId, setDeleteId] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  const showPage = (result: CommentsPage) => {
    const ids = result.data.map((comment) => comment.id);

    setComments((current) => [
      ...current.filter((comment) => !ids.includes(comment.id)),
      ...result.data,
    ]);
    setHasMore(result.pagination.hasMore);
  };

  useEffect(() => {
    getComments(postId, 1)
      .then(showPage)
      .catch((error) => setError(getErrorMessage(error)))
      .finally(() => setIsLoading(false));
  }, [postId]);

  const run = async (action: () => Promise<void>) => {
    setIsLoading(true);
    setError("");

    try {
      await action();
    } catch (error) {
      setError(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  };

  const handleMore = () => {
    const nextPage = Math.floor(comments.length / 20) + 1;
    run(async () => showPage(await getComments(postId, nextPage)));
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();

    run(async () => {
      const comment = await createComment(postId, content);
      setComments((current) => [...current, comment]);
      setContent("");
      onCountChange(1);
    });
  };

  const handleDelete = (commentId: string) => {
    setDeleteId("");

    run(async () => {
      await deleteComment(commentId);
      setComments((current) =>
        current.filter((comment) => comment.id !== commentId)
      );
      onCountChange(-1);
    });
  };

  const handleApprove = (commentId: string) => {
    run(async () => {
      await approveComment(commentId);
      setComments((current) => current.map((comment) => (
        comment.id === commentId ? { ...comment, pendingApproval: false } : comment
      )));
    });
  };

  return (
    <section aria-label="Комментарии" className={actions ? "flex min-h-0 min-w-0 flex-col md:col-start-2 md:row-start-2" : "flex h-[min(60dvh,460px)] min-h-0 flex-col"}>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
        <h2 className="sr-only">Комментарии</h2>

        {caption && (
          <div className="flex items-start gap-3 text-sm">
            <Avatar author={author} />
            <p className="min-w-0 pt-1 break-words whitespace-pre-wrap">
              <Link href={`/${encodeURIComponent(author.username)}`} className="mr-2 font-semibold hover:underline">{author.username}</Link>
              {caption}
            </p>
          </div>
        )}

        <ul className="flex flex-col gap-4">
          {comments.map((comment) => (
            <li key={comment.id} className="flex gap-3">
              <Avatar author={comment.author} />
              <div className="min-w-0 flex-1 pt-1 text-sm">
                <div className="flex flex-wrap gap-x-3 text-sm">
                  <Link href={`/${encodeURIComponent(comment.author.username)}`} className="font-semibold hover:underline">{comment.author.username}</Link>
                  <time dateTime={comment.createdAt} className="text-[#a8afb8]">
                    {new Date(comment.createdAt).toLocaleDateString("ru-RU")}
                  </time>

                  {comment.author.id === currentUserId && (
                    <button
                      type="button"
                      onClick={() => setDeleteId(comment.id)}
                      disabled={isLoading}
                      aria-label="Удалить комментарий"
                      className="ml-auto rounded-lg p-1 text-red-400 transition hover:bg-red-500/10 disabled:opacity-50"
                    >
                      <Trash2 size={18} />
                    </button>
                  )}
                </div>
                <p className="break-words whitespace-pre-wrap">
                  {comment.content}
                </p>
                {comment.pendingApproval && (
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 text-sm">
                    <span className="text-slate-300">Pending approval</span>
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={() => handleApprove(comment.id)}
                      className="min-h-9 font-semibold text-violet-300 hover:underline disabled:opacity-60"
                    >
                      Approve
                    </button>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>

        {deleteId && (
          <ConfirmDialog
            title="Delete this comment?"
            onConfirm={() => handleDelete(deleteId)}
            onCancel={() => setDeleteId("")}
          />
        )}

        {isLoading && <p role="status" className="text-sm text-slate-400">Загрузка…</p>}
        {!isLoading && !error && comments.length === 0 && (
          <p className="py-8 text-center text-sm text-slate-400">Пока нет комментариев.</p>
        )}

        {hasMore && (
          <button
            type="button"
            onClick={handleMore}
            disabled={isLoading}
            className="rounded-xl px-4 py-2 font-semibold text-violet-400 transition hover:bg-violet-500/10 disabled:opacity-50"
          >
            Загрузить ещё
          </button>
        )}

        {error && (
          <p
            role="alert"
            className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-400"
          >
            {error}
          </p>
        )}

      </div>
      {actions && <div className="border-t border-white/10 px-4 pt-1 pb-3">{actions}</div>}
      <form onSubmit={handleSubmit} className="flex items-center gap-3 border-t border-white/10 px-4 py-3">
        <label htmlFor="post-comment" className="grid size-9 shrink-0 place-items-center rounded-full bg-white/5"><Smile size={21} aria-hidden="true" /></label>
        <input
          id="post-comment"
          aria-label="Добавить комментарий"
          placeholder="Добавьте комментарий..."
          value={content}
          onChange={(event) => setContent(event.target.value)}
          maxLength={500}
          className="min-h-10 min-w-0 flex-1 rounded-full border border-white/15 px-3 text-sm outline-offset-2 placeholder:text-[#a8afb8]"
        />
        <button
          type="submit"
          disabled={isLoading || !content.trim()}
          className="min-h-9 text-sm font-semibold text-[#8da4ff] disabled:opacity-50"
        >
          Опубликовать
        </button>
      </form>
    </section>
  );
}
