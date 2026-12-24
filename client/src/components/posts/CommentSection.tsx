"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import {
  createComment,
  deleteComment,
  getComments,
  getErrorMessage,
} from "@/lib/post-api";
import type { Comment, CommentsPage } from "@/types/post";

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
    run(async () => {
      await deleteComment(commentId);
      setComments((current) =>
        current.filter((comment) => comment.id !== commentId)
      );
      onCountChange(-1);
    });
  };

  return (
    <section className="mx-auto flex w-full max-w-lg flex-col gap-4">
      <h2 className="text-lg font-semibold">Comments</h2>

      <ul className="flex flex-col gap-3">
        {comments.map((comment) => (
          <li key={comment.id} className="border-b border-neutral-300 pb-3">
            <div className="flex gap-3 text-sm">
              <span className="font-semibold">{comment.author.username}</span>
              <time dateTime={comment.createdAt}>
                {new Date(comment.createdAt).toLocaleDateString("en-GB")}
              </time>

              {comment.author.id === currentUserId && (
                <button
                  type="button"
                  onClick={() => handleDelete(comment.id)}
                  disabled={isLoading}
                  className="ml-auto text-red-600 disabled:opacity-50"
                >
                  Delete
                </button>
              )}
            </div>
            <p className="break-words whitespace-pre-wrap">{comment.content}</p>
          </li>
        ))}
      </ul>

      {isLoading && <p>Loading...</p>}
      {!isLoading && !error && comments.length === 0 && <p>No comments yet</p>}

      {hasMore && (
        <button
          type="button"
          onClick={handleMore}
          disabled={isLoading}
          className="font-medium text-blue-600 disabled:opacity-50"
        >
          Load more
        </button>
      )}

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-2">
        <label className="flex flex-col gap-1 text-sm">
          Add a comment
          <textarea
            value={content}
            onChange={(event) => setContent(event.target.value)}
            maxLength={500}
            rows={2}
            className="rounded border border-neutral-300 p-2"
          />
        </label>
        <button
          type="submit"
          disabled={isLoading || !content.trim()}
          className="rounded bg-blue-600 px-4 py-2 font-medium text-white disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </section>
  );
}