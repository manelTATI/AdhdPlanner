// The only file in the app that talks to Mochi's AI: the /api/chat Vercel function, which calls Cloudflare
// Workers AI. The Cloudflare token never comes here: the app only sends your login token.
// Medication is taken out here, so it can't leave the device by any road.
import { Platform } from 'react-native';

import type { Call } from '@/data/mochiOps';
import { isMedication, withoutMedication } from '@/data/private';

import { supabase } from './supabase';

/** On the web app it's the same site. In Expo Go, the live site. */
const AI_URL = Platform.OS === 'web' ? '/api/chat' : 'https://adhdplanner-kappa.vercel.app/api/chat';
const GIVE_UP_MS = 55_000;

export type AiError = 'busy' | 'free_limit' | 'daily_limit' | 'not_logged_in' | 'not_set_up' | 'offline' | 'failed';
export type ChatTurn = { role: 'user' | 'assistant'; content: string };

const KNOWN: AiError[] = ['busy', 'free_limit', 'daily_limit', 'not_logged_in', 'not_set_up'];

async function token(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

async function post(body: unknown): Promise<Record<string, unknown> | AiError> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), GIVE_UP_MS);
  try {
    const t = await token();
    if (!t) return 'not_logged_in';
    const r = await fetch(AI_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${t}` },
      body: JSON.stringify(body),
      signal: stop.signal,
    });
    const data = (await r.json().catch(() => null)) as Record<string, unknown> | null;
    if (r.ok && data) return data;
    return KNOWN.find((e) => e === data?.error) ?? 'failed';
  } catch {
    return stop.signal.aborted ? 'failed' : 'offline';
  } finally {
    clearTimeout(timer);
  }
}

/** Ask Mochi. Gives the words and the actions it would like to do (the app checks those), or why it failed. */
export async function askMochi(
  messages: ChatTurn[],
  opts: { image?: string | null; name?: string; summary: string },
): Promise<{ text: string; calls: Call[] } | { error: AiError }> {
  const clean = messages.map((m) => ({ ...m, content: withoutMedication(m.content).text })).filter((m) => m.content);
  const r = await post({ mode: 'chat', messages: clean, image: opts.image ?? undefined, name: opts.name, summary: opts.summary });
  if (typeof r === 'string') return { error: r };
  const text = typeof r.text === 'string' ? r.text.trim() : '';
  const calls = Array.isArray(r.calls)
    ? r.calls.filter((c): c is Call => !!c && typeof c === 'object' && typeof (c as Call).name === 'string' && !!(c as Call).args && typeof (c as Call).args === 'object')
    : [];
  return text || calls.length ? { text, calls } : { error: 'failed' };
}

/** Tiny steps for a task, or null if the AI can't answer now. `avoid` = steps to not repeat. */
export async function splitWithAi(title: string, avoid: string[] = []): Promise<string[] | null> {
  if (isMedication(title)) return null; // stays on the device: the simple rules make the steps
  const r = await post({ mode: 'split', title, avoid });
  if (typeof r === 'string') return null;
  const steps = Array.isArray(r.steps) ? r.steps.filter((s): s is string => typeof s === 'string' && !!s.trim() && !isMedication(s)) : [];
  return steps.length >= 2 ? steps : null;
}
