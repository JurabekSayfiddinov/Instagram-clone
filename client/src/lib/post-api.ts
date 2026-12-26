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

export const createPost = async (image: File, caption: string, reel = false) => {
  const form = new FormData();
  const isVideo = image.type === "video/mp4";
  form.append(isVideo ? "video" : "image", image);
  form.append("caption", caption);

  const endpoint = isVideo ? (reel ? "/posts/reels" : "/posts/videos") : "/posts";
  const response = await api.post<{ data: Post }>(endpoint, form, {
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

export const savePost = async (postId: string) => {
  await api.put(`/posts/${postId}/saved`);
};

export const unsavePost = async (postId: string) => {
  await api.delete(`/posts/${postId}/saved`);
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
