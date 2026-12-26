export type Author = {
  id: string;
  username: string;
  fullName: string | null;
  avatarUrl: string | null;
};

export type Post = {
  id: string;
  imageUrl: string;
  videoUrl?: string | null;
  followingAuthor?: boolean;
  caption: string | null;
  createdAt: string;
  updatedAt: string;
  author: Author;
  likesCount: number;
  commentsCount: number;
  likedByMe: boolean;
  savedByMe: boolean;
  repostedByMe?: boolean;
  repostsCount?: number;
  taggedUsernames?: string[];
};

export type Comment = {
  id: string;
  content: string;
  createdAt: string;
  author: Author;
  pendingApproval?: boolean;
};

export type CommentsPage = {
  data: Comment[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    hasMore: boolean;
  };
};
