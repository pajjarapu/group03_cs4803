import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

import { DEMO_FEED } from '@/data/demo-feed';

export type FeedAuthor = { name: string; color: string };

export type FeedComment = {
  id: string;
  author: FeedAuthor;
  text: string;
  postedAt: string;
};

export type FeedPost = {
  id: string;
  author: FeedAuthor;
  photoUri: string;
  recipeId: string;
  recipeName: string;
  caption: string;
  postedAt: string;
  likes: number;
  liked: boolean;
  comments: FeedComment[];
};

export const ME: FeedAuthor = { name: 'You', color: '#9DE1B5' };

type NewPost = Pick<FeedPost, 'photoUri' | 'recipeId' | 'recipeName' | 'caption'>;

type FeedValue = {
  posts: FeedPost[];
  toggleLike: (postId: string) => void;
  addComment: (postId: string, text: string) => void;
  addPost: (post: NewPost) => void;
};

const FeedContext = createContext<FeedValue | null>(null);

let nextId = 0;
const makeId = (prefix: string) => `${prefix}-${Date.now()}-${nextId++}`;

/** Prototype feed state. Posts live in memory and reset when the app restarts. */
export function FeedProvider({ children }: { children: ReactNode }) {
  const [posts, setPosts] = useState<FeedPost[]>(DEMO_FEED);

  const toggleLike = useCallback((postId: string) => {
    setPosts((prev) => prev.map((post) => post.id === postId
      ? { ...post, liked: !post.liked, likes: post.likes + (post.liked ? -1 : 1) }
      : post));
  }, []);

  const addComment = useCallback((postId: string, text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const comment: FeedComment = { id: makeId('comment'), author: ME, text: trimmed, postedAt: new Date().toISOString() };
    setPosts((prev) => prev.map((post) => post.id === postId
      ? { ...post, comments: [...post.comments, comment] }
      : post));
  }, []);

  const addPost = useCallback((post: NewPost) => {
    setPosts((prev) => [{
      ...post,
      caption: post.caption.trim(),
      id: makeId('post'),
      author: ME,
      postedAt: new Date().toISOString(),
      likes: 0,
      liked: false,
      comments: [],
    }, ...prev]);
  }, []);

  const value = useMemo(() => ({ posts, toggleLike, addComment, addPost }), [posts, toggleLike, addComment, addPost]);
  return <FeedContext.Provider value={value}>{children}</FeedContext.Provider>;
}

export function useFeed() {
  const value = useContext(FeedContext);
  if (!value) throw new Error('useFeed must be used inside FeedProvider');
  return value;
}

/** Short relative time like "Just now", "5m", "3h" or "2d". */
export function timeAgo(iso: string, now = Date.now()): string {
  const minutes = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000));
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}
