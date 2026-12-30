import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';

const COMPLETED_STORAGE_KEY = 'hsc-live-lab-completed';
const BOOKMARKS_STORAGE_KEY = 'hsc-live-lab-bookmarks';

const ProgressContext = createContext(null);

function readStringArray(storageKey) {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? Array.from(new Set(parsed.filter((item) => typeof item === 'string' && item.trim().length > 0)))
      : [];
  } catch {
    return [];
  }
}

function writeStringArray(storageKey, value) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(value));
  } catch {
    // Ignore storage write errors in restricted browser contexts
  }
}

function mergeUniqueIds(localList, remoteList) {
  return Array.from(new Set([...(Array.isArray(localList) ? localList : []), ...(Array.isArray(remoteList) ? remoteList : [])]));
}

export function ProgressProvider({ children }) {
  const [completedTopics, setCompletedTopics] = useState(() =>
    readStringArray(COMPLETED_STORAGE_KEY)
  );
  const [bookmarkedTopics, setBookmarkedTopics] = useState(() =>
    readStringArray(BOOKMARKS_STORAGE_KEY)
  );
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(Boolean(isSupabaseConfigured));
  const [syncing, setSyncing] = useState(false);

  // Keep refs to avoid stale closures inside async auth/sync callbacks
  const completedRef = useRef(completedTopics);
  const bookmarkedRef = useRef(bookmarkedTopics);
  completedRef.current = completedTopics;
  bookmarkedRef.current = bookmarkedTopics;

  // Always persist changes to localStorage immediately
  useEffect(() => {
    writeStringArray(COMPLETED_STORAGE_KEY, completedTopics);
  }, [completedTopics]);

  useEffect(() => {
    writeStringArray(BOOKMARKS_STORAGE_KEY, bookmarkedTopics);
  }, [bookmarkedTopics]);

  const pushProgressToCloud = useCallback(async (userId, nextCompleted, nextBookmarked) => {
    if (!isSupabaseConfigured || !supabase || !userId) return;
    setSyncing(true);
    try {
      await supabase.from('user_progress').upsert(
        {
          user_id: userId,
          completed_topics: nextCompleted,
          bookmarked_topics: nextBookmarked,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      );
    } catch {
      // Keep local progress intact even if network sync fails
    } finally {
      setSyncing(false);
    }
  }, []);

  const loadAndMergeFromCloud = useCallback(
    async (userId) => {
      if (!isSupabaseConfigured || !supabase || !userId) return;
      setSyncing(true);
      try {
        const { data, error } = await supabase
          .from('user_progress')
          .select('completed_topics, bookmarked_topics')
          .eq('user_id', userId)
          .maybeSingle();

        if (error) return;

        if (data) {
          const mergedCompleted = mergeUniqueIds(completedRef.current, data.completed_topics);
          const mergedBookmarks = mergeUniqueIds(bookmarkedRef.current, data.bookmarked_topics);
          setCompletedTopics(mergedCompleted);
          setBookmarkedTopics(mergedBookmarks);

          // If local browser had extra topics, push merged snapshot back to Supabase
          if (
            mergedCompleted.length !== (data.completed_topics?.length ?? 0) ||
            mergedBookmarks.length !== (data.bookmarked_topics?.length ?? 0)
          ) {
            await supabase.from('user_progress').upsert(
              {
                user_id: userId,
                completed_topics: mergedCompleted,
                bookmarked_topics: mergedBookmarks,
                updated_at: new Date().toISOString(),
              },
              { onConflict: 'user_id' }
            );
          }
        } else {
          // First time this user logs in — seed their cloud record with existing local progress
          await supabase.from('user_progress').upsert(
            {
              user_id: userId,
              completed_topics: completedRef.current,
              bookmarked_topics: bookmarkedRef.current,
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'user_id' }
          );
        }
      } catch {
        // Ignore transient sync errors; localStorage remains source of truth
      } finally {
        setSyncing(false);
      }
    },
    []
  );

  // Subscribe to Supabase Auth state only when configured
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthLoading(false);
      return;
    }

    let isMounted = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!isMounted) return;
        const sessionUser = data?.session?.user ?? null;
        setUser(sessionUser);
        setAuthLoading(false);
        if (sessionUser?.id) {
          loadAndMergeFromCloud(sessionUser.id);
        }
      })
      .catch(() => {
        if (isMounted) setAuthLoading(false);
      });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      if (nextUser?.id) {
        loadAndMergeFromCloud(nextUser.id);
      }
    });

    return () => {
      isMounted = false;
      listener?.subscription?.unsubscribe?.();
    };
  }, [loadAndMergeFromCloud]);

  const toggleComplete = useCallback(
    (topicId) => {
      if (!topicId) return;
      setCompletedTopics((prev) => {
        const next = prev.includes(topicId)
          ? prev.filter((id) => id !== topicId)
          : [...prev, topicId];
        if (user?.id) {
          pushProgressToCloud(user.id, next, bookmarkedRef.current);
        }
        return next;
      });
    },
    [user?.id, pushProgressToCloud]
  );

  const toggleBookmark = useCallback(
    (topicId) => {
      if (!topicId) return;
      setBookmarkedTopics((prev) => {
        const next = prev.includes(topicId)
          ? prev.filter((id) => id !== topicId)
          : [...prev, topicId];
        if (user?.id) {
          pushProgressToCloud(user.id, completedRef.current, next);
        }
        return next;
      });
    },
    [user?.id, pushProgressToCloud]
  );

  const isCompleted = useCallback(
    (topicId) => completedTopics.includes(topicId),
    [completedTopics]
  );

  const isBookmarked = useCallback(
    (topicId) => bookmarkedTopics.includes(topicId),
    [bookmarkedTopics]
  );

  const signIn = useCallback(async (email, password) => {
    if (!isSupabaseConfigured || !supabase) {
      return { error: 'ক্লাউড সিঙ্ক এখনো কনফিগার করা হয়নি।' };
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error ? error.message : null };
  }, []);

  const signUp = useCallback(async (email, password) => {
    if (!isSupabaseConfigured || !supabase) {
      return { error: 'ক্লাউড সিঙ্ক এখনো কনফিগার করা হয়নি।' };
    }
    const { error } = await supabase.auth.signUp({ email, password });
    return { error: error ? error.message : null };
  }, []);

  const signOut = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) return;
    await supabase.auth.signOut();
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      completedTopics,
      bookmarkedTopics,
      toggleComplete,
      toggleBookmark,
      isCompleted,
      isBookmarked,
      user,
      authLoading,
      syncing,
      isSupabaseConfigured,
      signIn,
      signUp,
      signOut,
    }),
    [
      completedTopics,
      bookmarkedTopics,
      toggleComplete,
      toggleBookmark,
      isCompleted,
      isBookmarked,
      user,
      authLoading,
      syncing,
      signIn,
      signUp,
      signOut,
    ]
  );

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

export function useProgress() {
  const ctx = useContext(ProgressContext);
  if (!ctx) {
    throw new Error('useProgress must be used within a ProgressProvider');
  }
  return ctx;
}
