"use client";

import { Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import {
  approveComment,
  createComment,
  deleteComment,
  getComments,
  getErrorMessage,
} from "@/lib/post-api";
import type { Comment, CommentsPage } from "@/types/post";
import Avatar from "./Avatar";
import ConfirmDialog from "./ConfirmDialog";

type Props = {
  postId: string;
  currentUserId: string;
  onCountChange: (change: number) => void;
};

export default function CommentSection({
  postId,
  currentUserId,
  onCountChange,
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
    <section className="mx-auto flex w-full max-w-xl flex-col gap-4 rounded-2xl bg-[#1a1d29] p-4 text-white ring-1 ring-slate-700">
      <h2 className="text-lg font-bold">Comments</h2>

      <ul className="flex flex-col gap-4">
        {comments.map((comment) => (
          <li key={comment.id} className="flex gap-3">
            <Avatar author={comment.author} />
            <div className="min-w-0 flex-1 rounded-xl bg-slate-800 px-4 py-3">
              <div className="flex flex-wrap gap-x-3 text-sm">
                <span className="font-semibold">{comment.author.username}</span>
                <time dateTime={comment.createdAt} className="text-slate-400">
                  {new Date(comment.createdAt).toLocaleDateString("en-GB")}
                </time>

                {comment.author.id === currentUserId && (
                  <button
                    type="button"
                    onClick={() => setDeleteId(comment.id)}
                    disabled={isLoading}
                    aria-label="Delete comment"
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

      {isLoading && <p className="text-slate-400">Loading...</p>}
      {!isLoading && !error && comments.length === 0 && (
        <p className="text-slate-400">No comments yet</p>
      )}

      {hasMore && (
        <button
          type="button"
          onClick={handleMore}
          disabled={isLoading}
          className="rounded-xl px-4 py-2 font-semibold text-violet-400 transition hover:bg-violet-500/10 disabled:opacity-50"
        >
          Load more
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

      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <label className="flex flex-col gap-2 text-sm font-medium">
          Add a comment
          <textarea
            value={content}
            onChange={(event) => setContent(event.target.value)}
            maxLength={500}
            rows={2}
            className="rounded-xl border border-slate-700 bg-[#11131b] p-3 text-base font-normal outline-none focus:border-violet-500"
          />
        </label>
        <button
          type="submit"
          disabled={isLoading || !content.trim()}
          className="rounded-xl bg-violet-600 px-4 py-3 font-semibold text-white transition hover:bg-violet-500 disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </section>
  );
}
