import axios from "axios";
import type { Comment, CommentsPage, Post } from "@/types/post";
import { api } from "./api";

export const getErrorMessage = (error: unknown) => {
  if (axios.isAxiosError(error) && error.response) {
    const { errors, message } = error.response.data;
    return errors?.[0]?.message || message || "Something went wrong";
  }

  return "Server is not available";
};

export const createPost = async (image: File, caption: string) => {
  const form = new FormData();
  form.append("image", image);
  form.append("caption", caption);

  const response = await api.post<{ data: Post }>("/posts", form, {
    timeout: 60000,
  });
  return response.data.data;
};

export const getPost = async (postId: string) => {
  const response = await api.get<{ data: Post }>(`/posts/${postId}`);
  return response.data.data;
};

export const updatePost = async (postId: string, caption: string) => {
  const response = await api.patch<{ data: Post }>(`/posts/${postId}`, {
    caption,
  });
  return response.data.data;
};

export const deletePost = async (postId: string) => {
  await api.delete(`/posts/${postId}`);
};

export const likePost = async (postId: string) => {
  await api.post(`/posts/${postId}/likes`);
};

export const unlikePost = async (postId: string) => {
  await api.delete(`/posts/${postId}/likes`);
};

type RepostState = { repostsCount: number; repostedByMe: boolean };

export const repostPost = async (postId: string) => {
  const response = await api.post<{ data: RepostState }>(`/posts/${postId}/repost`);
  return response.data.data;
};

export const unrepostPost = async (postId: string) => {
  const response = await api.delete<{ data: RepostState }>(`/posts/${postId}/repost`);
  return response.data.data;
};

export const getComments = async (postId: string, page: number) => {
  const response = await api.get<CommentsPage>(`/posts/${postId}/comments`, {
    params: { page, limit: 20 },
  });
  return response.data;
};

export const createComment = async (postId: string, content: string) => {
  const response = await api.post<{ data: Comment }>(
    `/posts/${postId}/comments`,
    { content }
  );
  return response.data.data;
};

export const deleteComment = async (commentId: string) => {
  await api.delete(`/comments/${commentId}`);
};

export const approveComment = async (commentId: string) => {
  await api.patch(`/comments/${commentId}/approve`);
};
