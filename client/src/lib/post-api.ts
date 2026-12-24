import axios from "axios";
import type { Comment, CommentsPage, Post } from "@/types/post";

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api",
  withCredentials: true,
});

export const getErrorMessage = (error: unknown) => {
  if (axios.isAxiosError(error) && error.response) {
    const { errors, message } = error.response.data;
    return errors?.[0]?.message || message || "Something went wrong";
  }

  return "Server is not available";
};

export const getCurrentUserId = async () => {
  const response = await api.get<{ data: { user: { id: string } } }>(
    "/auth/me"
  );
  return response.data.data.user.id;
};

export const createPost = async (image: File, caption: string) => {
  const form = new FormData();
  form.append("image", image);
  form.append("caption", caption);

  const response = await api.post<{ data: Post }>("/posts", form);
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