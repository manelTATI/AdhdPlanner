// Talks to Mochi's AI (the /api/chat Vercel function, which uses Groq). The Groq key never comes
// here: the app only sends your login token, so the function knows you are a user of the app.
import { Platform } from 'react-native';

import { supabase } from './supabase';

/** On the web app it's the same site. In Expo Go, the live site. */
const AI_URL = Platform.OS === 'web' ? '/api/chat' : 'https://adhdplanner-kappa.vercel.app/api/chat';

export type AiError = 'rate_limit' | 'not_logged_in' | 'offline' | 'failed';
export type ChatTurn = { role: 'user' | 'assistant'; content: string };

async function token(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

async function post(body: unknown): Promise<Response | AiError> {
  const t = await token();
  if (!t) return 'not_logged_in';
  try {
    const r = await fetch(AI_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${t}` },
      body: JSON.stringify(body),
    });
    if (r.ok) return r;
    if (r.status === 429) return 'rate_limit';
    if (r.status === 401) return 'not_logged_in';
    return 'failed';
  } catch {
    return 'offline';
  }
}

/** Ask Mochi. `onText` gets the whole answer so far, as it streams in. Returns the full answer, or why it failed. */
export async function askMochi(
  messages: ChatTurn[],
  opts: { image?: string | null; name?: string; tasks?: string[]; onText?: (soFar: string) => void },
): Promise<{ text: string } | { error: AiError }> {
  const r = await post({ mode: 'chat', messages, image: opts.image ?? undefined, context: { name: opts.name, tasks: opts.tasks } });
  if (typeof r === 'string') return { error: r };
  try {
    let text = '';
    const reader = r.body?.getReader?.();
    if (reader) {
      const decoder = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        text += decoder.decode(value, { stream: true });
        opts.onText?.(text);
      }
    } else {
      text = await r.text(); // phones without streaming: all at once
      opts.onText?.(text);
    }
    text = text.trim();
    return text ? { text } : { error: 'failed' };
  } catch {
    return { error: 'offline' };
  }
}

/** Tiny steps for a task, or null if the AI can't answer now. `avoid` = steps to not repeat. */
export async function splitWithAi(title: string, avoid: string[] = []): Promise<string[] | null> {
  const r = await post({ mode: 'split', title, avoid });
  if (typeof r === 'string') return null;
  try {
    const data = (await r.json()) as { steps?: unknown };
    const steps = Array.isArray(data.steps) ? data.steps.filter((s): s is string => typeof s === 'string' && !!s.trim()) : [];
    return steps.length >= 2 ? steps : null;
  } catch {
    return null;
  }
}
