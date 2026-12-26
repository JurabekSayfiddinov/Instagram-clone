import type { Author } from "./post";

export type StoryItem = {
  id: string;
  imageUrl: string;
  createdAt: string;
  expiresAt: string;
  viewsCount: number;
  viewed: boolean;
};

export type StoryGroup = {
  user: Author;
  stories: StoryItem[];
  hasUnviewed: boolean;
};

export type ConversationPreview = {
  id: string;
  participants: Author[];
  lastMessage: {
    id: string;
    content: string;
    imageUrl: string | null;
    sender: Author;
    createdAt: string;
  } | null;
  updatedAt: string;
  unreadCount?: number;
};

export type ChatMessage = {
  id: string;
  content: string;
  imageUrl: string | null;
  audioUrl?: string | null;
  audioDuration?: number | null;
  reactions?: { emoji: string; userId: string }[];
  replyTo?: {
    id: string;
    content: string;
    imageUrl: string | null;
    audioUrl: string | null;
    sender: { id: string; username: string };
  } | null;
  sender: Author;
  createdAt: string;
};

export type MessagesPage = {
  data: ChatMessage[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    hasMore: boolean;
  };
};
