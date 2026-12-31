import { useEffect, useState } from 'react';
import { Cloud, CloudOff, LogOut, Mail, ShieldCheck, UserCheck, X } from 'lucide-react';
import { useProgress } from '../context/ProgressContext';
import { toBengaliNumber } from '../data/subjects';

export function AuthModal({ isOpen, onClose }) {
  const {
    user,
    syncing,
    isSupabaseConfigured,
    completedTopics,
    bookmarkedTopics,
    signIn,
    signUp,
    signOut,
  } = useProgress();

  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    setSuccessMsg('');

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMsg('অনুগ্রহ করে সঠিক ইমেইল ও পাসওয়ার্ড লিখুন।');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।');
      return;
    }

    setSubmitting(true);
    try {
      const result =
        mode === 'signin'
          ? await signIn(trimmedEmail, password)
          : await signUp(trimmedEmail, password);

      if (result.error) {
        setErrorMsg(
          mode === 'signin'
            ? 'লগইন করা যায়নি। ইমেইল ও পাসওয়ার্ড যাচাই করে আবার চেষ্টা করুন।'
            : 'অ্যাকাউন্ট তৈরি করা যায়নি। অনুগ্রহ করে অন্য ইমেইল দিয়ে চেষ্টা করুন।'
        );
      } else if (mode === 'signup') {
        setSuccessMsg(
          'অ্যাকাউন্ট তৈরি হয়েছে! ইমেইল ভেরিফিকেশন লিংক পাঠানো হলে তা নিশ্চিত করে লগইন করুন।'
        );
        setPassword('');
      } else {
        setSuccessMsg('সফলভাবে লগইন হয়েছে! আপনার অগ্রগতি ক্লাউডে সিঙ্ক হচ্ছে।');
        setPassword('');
        window.setTimeout(() => onClose(), 800);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    setSubmitting(true);
    try {
      await signOut();
      setSuccessMsg('সফলভাবে লগআউট হয়েছে। আপনার অগ্রগতি এই ব্রাউজারে সংরক্ষিত আছে।');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px]"
      />

      {/* Modal Panel */}
      <div className="relative z-10 w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300">
              {isSupabaseConfigured ? (
                <Cloud className="h-5 w-5" aria-hidden="true" />
              ) : (
                <CloudOff className="h-5 w-5" aria-hidden="true" />
              )}
            </span>
            <h2
              id="auth-modal-title"
              className="font-display text-lg font-bold text-slate-900 dark:text-slate-50"
            >
              লগইন ও ক্লাউড সিঙ্ক
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6">
          {/* Case 1: Supabase NOT configured */}
          {!isSupabaseConfigured ? (
            <div className="space-y-4">
              <div className="rounded-2xl border border-sky-200/80 bg-sky-50/70 p-4 dark:border-sky-900/70 dark:bg-sky-950/30">
                <div className="flex items-start gap-3">
                  <ShieldCheck
                    className="mt-0.5 h-5 w-5 shrink-0 text-sky-700 dark:text-sky-300"
                    aria-hidden="true"
                  />
                  <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                    আপনার অগ্রগতি বর্তমানে এই ব্রাউজারে (LocalStorage) নিরাপদে সেভ হচ্ছে। হোস্টিং (Netlify / Vercel)-এর Environment Variables-এ Supabase যুক্ত করলে যেকোনো ডিভাইস থেকে ক্লাউড সিঙ্ক চালু হবে।
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-center dark:border-slate-800 dark:bg-slate-800/50">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">সম্পন্ন টপিক</p>
                  <p className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
                    {toBengaliNumber(completedTopics.length)}টি
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">বুকমার্ক টপিক</p>
                  <p className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
                    {toBengaliNumber(bookmarkedTopics.length)}টি
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-[46px] w-full items-center justify-center rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:bg-sky-600 dark:hover:bg-sky-500"
              >
                বুঝেছি
              </button>
            </div>
          ) : user ? (
            /* Case 2: Signed in with Supabase */
            <div className="space-y-5">
              <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/60 p-4 dark:border-emerald-900/70 dark:bg-emerald-950/30">
                <div className="flex items-start gap-3">
                  <UserCheck
                    className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-300"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      {syncing ? 'ক্লাউডে সিঙ্ক হচ্ছে...' : 'ক্লাউড সিঙ্ক সচল'}
                    </p>
                    <p className="mt-0.5 truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                      {user.email}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-center dark:border-slate-800 dark:bg-slate-800/50">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">সম্পন্ন টপিক</p>
                  <p className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
                    {toBengaliNumber(completedTopics.length)}টি
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">বুকমার্ক টপিক</p>
                  <p className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
                    {toBengaliNumber(bookmarkedTopics.length)}টি
                  </p>
                </div>
              </div>

              {successMsg && (
                <p className="text-center text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  {successMsg}
                </p>
              )}

              <button
                type="button"
                onClick={handleSignOut}
                disabled={submitting}
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>লগআউট করুন</span>
              </button>
            </div>
          ) : (
            /* Case 3: Supabase configured, user not logged in */
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setErrorMsg('');
                    setSuccessMsg('');
                  }}
                  className={`min-h-[40px] rounded-lg text-sm font-semibold transition-colors ${
                    mode === 'signin'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  লগইন
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setErrorMsg('');
                    setSuccessMsg('');
                  }}
                  className={`min-h-[40px] rounded-lg text-sm font-semibold transition-colors ${
                    mode === 'signup'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  নতুন অ্যাকাউন্ট
                </button>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="auth-email"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  ইমেইল
                </label>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="example@email.com"
                    className="h-11 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="auth-password"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  পাসওয়ার্ড
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="কমপক্ষে ৬ অক্ষর"
                  className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              {errorMsg && (
                <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                  {errorMsg}
                </p>
              )}

              {successMsg && (
                <p className="rounded-xl bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                  {successMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-[46px] w-full items-center justify-center rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 disabled:opacity-60"
              >
                {submitting
                  ? 'অপেক্ষা করুন...'
                  : mode === 'signin'
                    ? 'লগইন করুন'
                    : 'অ্যাকাউন্ট তৈরি করুন'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
