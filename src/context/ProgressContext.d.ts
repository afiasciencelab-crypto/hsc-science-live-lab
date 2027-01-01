import type { User } from '@supabase/supabase-js';
import type { ReactNode } from 'react';

export interface ProgressContextValue {
  completedTopics: string[];
  bookmarkedTopics: string[];
  xp: number;
  dailyStreak: number;
  quizzesCompleted: number;
  studentName: string;
  setStudentName: (name: string) => void;
  awardQuizXp: () => void;
  toggleComplete: (topicId: string) => void;
  toggleBookmark: (topicId: string) => void;
  isCompleted: (topicId: string) => boolean;
  isBookmarked: (topicId: string) => boolean;
  user: User | null;
  authLoading: boolean;
  syncing: boolean;
  isSupabaseConfigured: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
}

export function ProgressProvider(props: { children: ReactNode }): JSX.Element;
export function useProgress(): ProgressContextValue;
