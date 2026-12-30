import { createClient } from '@supabase/supabase-js';

/*
 * =============================================================================
 * Supabase SQL Setup (Run once in Supabase Dashboard -> SQL Editor)
 * =============================================================================
 *
 * create table if not exists public.user_progress (
 *   user_id uuid primary key references auth.users (id) on delete cascade,
 *   completed_topics text[] not null default '{}',
 *   bookmarked_topics text[] not null default '{}',
 *   updated_at timestamptz not null default now()
 * );
 *
 * alter table public.user_progress enable row level security;
 *
 * create policy "Users can view own progress"
 *   on public.user_progress
 *   for select
 *   using (auth.uid() = user_id);
 *
 * create policy "Users can insert own progress"
 *   on public.user_progress
 *   for insert
 *   with check (auth.uid() = user_id);
 *
 * create policy "Users can update own progress"
 *   on public.user_progress
 *   for update
 *   using (auth.uid() = user_id)
 *   with check (auth.uid() = user_id);
 *
 * create policy "Users can delete own progress"
 *   on public.user_progress
 *   for delete
 *   using (auth.uid() = user_id);
 *
 * =============================================================================
 */

const rawUrl = import.meta.env.VITE_SUPABASE_URL;
const rawAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

function isValidHttpUrl(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

const supabaseUrl = typeof rawUrl === 'string' ? rawUrl.trim() : '';
const supabaseAnonKey = typeof rawAnonKey === 'string' ? rawAnonKey.trim() : '';

export const isSupabaseConfigured = Boolean(
  isValidHttpUrl(supabaseUrl) && supabaseAnonKey.length > 0
);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;
