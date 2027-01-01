import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';

const COMPLETED_STORAGE_KEY = 'hsc-live-lab-completed';
const BOOKMARKS_STORAGE_KEY = 'hsc-live-lab-bookmarks';
const XP_STORAGE_KEY = 'afia-lab-xp';
const STREAK_STORAGE_KEY = 'afia-lab-streak';
const LAST_ACTIVE_STORAGE_KEY = 'afia-lab-last-active';
const STUDENT_NAME_STORAGE_KEY = 'afia-lab-student-name';
const QUIZZES_COMPLETED_STORAGE_KEY = 'afia-lab-quizzes-completed';

const LESSON_XP_REWARD = 10;
const QUIZ_XP_REWARD = 20;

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

function readNonNegativeInt(storageKey, fallback = 0) {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (raw === null) return fallback;
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function readStringValue(storageKey, fallback = '') {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(storageKey);
    return typeof raw === 'string' ? raw : fallback;
  } catch {
    return fallback;
  }
}

function writeStringValue(storageKey, value) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKey, String(value));
  } catch {
    // Ignore storage write errors in restricted browser contexts
  }
}

function getLocalDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getPreviousDateKey(dateKey) {
  const [y, m, d] = dateKey.split('-').map((n) => Number.parseInt(n, 10));
  if (!y || !m || !d) return '';
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() - 1);
  return getLocalDateKey(dt);
}

function resolveInitialStreak() {
  if (typeof window === 'undefined') return 1;
  const todayKey = getLocalDateKey();
  const yesterdayKey = getPreviousDateKey(todayKey);
  const lastActive = readStringValue(LAST_ACTIVE_STORAGE_KEY, '');
  const savedStreak = Math.max(1, readNonNegativeInt(STREAK_STORAGE_KEY, 1));

  let nextStreak = 1;
  if (!lastActive) {
    nextStreak = 1;
  } else if (lastActive === todayKey) {
    nextStreak = savedStreak;
  } else if (lastActive === yesterdayKey) {
    nextStreak = savedStreak + 1;
  } else {
    nextStreak = 1;
  }

  writeStringValue(STREAK_STORAGE_KEY, nextStreak);
  writeStringValue(LAST_ACTIVE_STORAGE_KEY, todayKey);
  return nextStreak;
}

function mergeUniqueIds(localList, remoteList) {
  return Array.from(
    new Set([
      ...(Array.isArray(localList) ? localList : []),
      ...(Array.isArray(remoteList) ? remoteList : []),
    ])
  );
}

export function ProgressProvider({ children }) {
  const [completedTopics, setCompletedTopics] = useState(() =>
    readStringArray(COMPLETED_STORAGE_KEY)
  );
  const [bookmarkedTopics, setBookmarkedTopics] = useState(() =>
    readStringArray(BOOKMARKS_STORAGE_KEY)
  );
  const [xp, setXp] = useState(() => {
    const initialCompleted = readStringArray(COMPLETED_STORAGE_KEY);
    return readNonNegativeInt(XP_STORAGE_KEY, initialCompleted.length * LESSON_XP_REWARD);
  });
  const [dailyStreak, setDailyStreak] = useState(() => resolveInitialStreak());
  const [quizzesCompleted, setQuizzesCompleted] = useState(() =>
    readNonNegativeInt(QUIZZES_COMPLETED_STORAGE_KEY, 0)
  );
  const [studentName, setStudentNameState] = useState(() =>
    readStringValue(STUDENT_NAME_STORAGE_KEY, '')
  );

  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(Boolean(isSupabaseConfigured));
  const [syncing, setSyncing] = useState(false);

  // Keep refs to avoid stale closures inside async auth/sync callbacks
  const completedRef = useRef(completedTopics);
  const bookmarkedRef = useRef(bookmarkedTopics);
  const xpRef = useRef(xp);
  const streakRef = useRef(dailyStreak);
  const quizzesRef = useRef(quizzesCompleted);
  const nameRef = useRef(studentName);

  completedRef.current = completedTopics;
  bookmarkedRef.current = bookmarkedTopics;
  xpRef.current = xp;
  streakRef.current = dailyStreak;
  quizzesRef.current = quizzesCompleted;
  nameRef.current = studentName;

  // Always persist changes to localStorage immediately
  useEffect(() => {
    writeStringArray(COMPLETED_STORAGE_KEY, completedTopics);
  }, [completedTopics]);

  useEffect(() => {
    writeStringArray(BOOKMARKS_STORAGE_KEY, bookmarkedTopics);
  }, [bookmarkedTopics]);

  useEffect(() => {
    writeStringValue(XP_STORAGE_KEY, xp);
  }, [xp]);

  useEffect(() => {
    writeStringValue(STREAK_STORAGE_KEY, dailyStreak);
  }, [dailyStreak]);

  useEffect(() => {
    writeStringValue(QUIZZES_COMPLETED_STORAGE_KEY, quizzesCompleted);
  }, [quizzesCompleted]);

  useEffect(() => {
    writeStringValue(STUDENT_NAME_STORAGE_KEY, studentName);
  }, [studentName]);

  const touchDailyStreak = useCallback(() => {
    if (typeof window === 'undefined') return;
    const todayKey = getLocalDateKey();
    const yesterdayKey = getPreviousDateKey(todayKey);
    const lastActive = readStringValue(LAST_ACTIVE_STORAGE_KEY, '');

    if (lastActive === todayKey) return;

    setDailyStreak((prev) => {
      const next = lastActive === yesterdayKey ? Math.max(1, prev) + 1 : 1;
      writeStringValue(LAST_ACTIVE_STORAGE_KEY, todayKey);
      writeStringValue(STREAK_STORAGE_KEY, next);
      return next;
    });
  }, []);

  const pushProgressToCloud = useCallback(
    async (userId, nextCompleted, nextBookmarked, extraStats = null) => {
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

        // Attempt optional gamification metadata sync if columns exist in Supabase
        if (extraStats) {
          await supabase
            .from('user_progress')
            .update({
              xp: extraStats.xp,
              daily_streak: extraStats.dailyStreak,
              quizzes_completed: extraStats.quizzesCompleted,
              student_name: extraStats.studentName,
              updated_at: new Date().toISOString(),
            })
            .eq('user_id', userId);
        }
      } catch {
        // Keep local progress intact even if network or optional column sync fails
      } finally {
        setSyncing(false);
      }
    },
    []
  );

  const loadAndMergeFromCloud = useCallback(async (userId) => {
    if (!isSupabaseConfigured || !supabase || !userId) return;
    setSyncing(true);
    try {
      let data = null;
      let error = null;

      const extendedRes = await supabase
        .from('user_progress')
        .select('completed_topics, bookmarked_topics, xp, daily_streak, quizzes_completed, student_name')
        .eq('user_id', userId)
        .maybeSingle();

      if (extendedRes.error) {
        const basicRes = await supabase
          .from('user_progress')
          .select('completed_topics, bookmarked_topics')
          .eq('user_id', userId)
          .maybeSingle();
        data = basicRes.data;
        error = basicRes.error;
      } else {
        data = extendedRes.data;
        error = extendedRes.error;
      }

      if (error) return;

      if (data) {
        const mergedCompleted = mergeUniqueIds(completedRef.current, data.completed_topics);
        const mergedBookmarks = mergeUniqueIds(bookmarkedRef.current, data.bookmarked_topics);
        setCompletedTopics(mergedCompleted);
        setBookmarkedTopics(mergedBookmarks);

        if (typeof data.xp === 'number' && data.xp > xpRef.current) {
          setXp(data.xp);
        }
        if (typeof data.daily_streak === 'number' && data.daily_streak > streakRef.current) {
          setDailyStreak(data.daily_streak);
        }
        if (typeof data.quizzes_completed === 'number' && data.quizzes_completed > quizzesRef.current) {
          setQuizzesCompleted(data.quizzes_completed);
        }
        if (typeof data.student_name === 'string' && data.student_name.trim() && !nameRef.current.trim()) {
          setStudentNameState(data.student_name.trim());
        }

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
  }, []);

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
      touchDailyStreak();
      const wasCompleted = completedRef.current.includes(topicId);
      const nextCompleted = wasCompleted
        ? completedRef.current.filter((id) => id !== topicId)
        : [...completedRef.current, topicId];
      const nextXp = wasCompleted
        ? Math.max(0, xpRef.current - LESSON_XP_REWARD)
        : xpRef.current + LESSON_XP_REWARD;

      setCompletedTopics(nextCompleted);
      setXp(nextXp);

      if (user?.id) {
        pushProgressToCloud(user.id, nextCompleted, bookmarkedRef.current, {
          xp: nextXp,
          dailyStreak: streakRef.current,
          quizzesCompleted: quizzesRef.current,
          studentName: nameRef.current,
        });
      }
    },
    [user?.id, pushProgressToCloud, touchDailyStreak]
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

  const awardQuizXp = useCallback(() => {
    touchDailyStreak();
    const nextXp = xpRef.current + QUIZ_XP_REWARD;
    const nextQuizzes = quizzesRef.current + 1;
    setXp(nextXp);
    setQuizzesCompleted(nextQuizzes);

    if (user?.id) {
      pushProgressToCloud(user.id, completedRef.current, bookmarkedRef.current, {
        xp: nextXp,
        dailyStreak: streakRef.current,
        quizzesCompleted: nextQuizzes,
        studentName: nameRef.current,
      });
    }
  }, [user?.id, pushProgressToCloud, touchDailyStreak]);

  const setStudentName = useCallback(
    (nextName) => {
      const cleaned = typeof nextName === 'string' ? nextName.slice(0, 60) : '';
      setStudentNameState(cleaned);
      if (user?.id) {
        pushProgressToCloud(user.id, completedRef.current, bookmarkedRef.current, {
          xp: xpRef.current,
          dailyStreak: streakRef.current,
          quizzesCompleted: quizzesRef.current,
          studentName: cleaned.trim(),
        });
      }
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
      xp,
      dailyStreak,
      quizzesCompleted,
      studentName,
      setStudentName,
      awardQuizXp,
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
      xp,
      dailyStreak,
      quizzesCompleted,
      studentName,
      setStudentName,
      awardQuizXp,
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
