// Talks to Mochi's AI brain: the Supabase Edge Function `mochi` (backend/supabase/functions/mochi).
// The app never holds an AI key. It only sends your login token, and the function checks it.
import { fetch } from 'expo/fetch';

import type { Tag } from '@/data/store';
import { env, syncConfigured } from '@/lib/env';
import { supabase } from '@/lib/supabase';

export type AiError = 'offline' | 'login' | 'limit' | 'refusal' | 'error';
export class MochiError extends Error {
  constructor(public kind: AiError) {
    super(kind);
  }
}

export const NAP_TEXT = 'Mochi needs a nap 😴 Back tomorrow!';
export const REFUSAL_TEXT = "Hmm, I can't help with that one. Want to tell me about your tasks instead? 🐾";

export type ChatIdea = { emoji: string; title: string; tag: Tag };
export type ChatResult = { reply: string; ideas: ChatIdea[] };
export type StartResult = { taskId: string; firstStep: string; reason: string };

const TAGS: Tag[] = ['study', 'work', 'home', 'easy'];

async function post(body: Record<string, unknown>) {
  if (!syncConfigured || !supabase) throw new MochiError('login');
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new MochiError('login');
  let res: Response;
  try {
    res = (await fetch(`${env.supabaseUrl}/functions/v1/mochi`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, apikey: env.supabaseAnonKey, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })) as unknown as Response;
  } catch {
    throw new MochiError('offline');
  }
  if (res.status === 429) throw new MochiError('limit');
  if (res.status === 401) throw new MochiError('login');
  if (!res.ok) throw new MochiError('error');
  return res;
}

type Final = { type: 'done'; result: unknown } | { type: 'refusal' } | { type: 'error'; error: string };

function unwrap(final: Final): unknown {
  if (final.type === 'refusal') throw new MochiError('refusal');
  if (final.type !== 'done') throw new MochiError('error');
  return final.result;
}

/** Break a task into 3 to 6 tiny steps. */
export async function splitTask(title: string, tag: Tag): Promise<string[]> {
  const res = await post({ mode: 'split', title, tag });
  const out = unwrap((await res.json()) as Final) as { steps?: unknown };
  const steps = Array.isArray(out.steps) ? out.steps.map((s) => String(s).trim().slice(0, 80)).filter(Boolean) : [];
  if (!steps.length) throw new MochiError('error');
  return steps.slice(0, 6);
}

/** "Where do I start?": one task and one tiny first step. */
export async function whereToStart(input: {
  tasks: { id: string; title: string; steps: { text: string; done: boolean }[] }[];
  timeOfDay: string;
  mood: string | null;
  avoid: string[];
}): Promise<StartResult> {
  const res = await post({ mode: 'start', ...input });
  const out = unwrap((await res.json()) as Final) as { task_id?: unknown; first_step?: unknown; reason?: unknown };
  return { taskId: String(out.task_id ?? ''), firstStep: String(out.first_step ?? ''), reason: String(out.reason ?? '') };
}

/** Chat with Mochi. `onText` gets the reply so far while it is being written. */
export async function chatWithMochi(
  input: { messages: { role: 'user' | 'mochi'; text: string }[]; tasks: string[] },
  onText: (replySoFar: string) => void,
): Promise<ChatResult> {
  const res = await post({ mode: 'chat', ...input });
  if (!res.body) throw new MochiError('error');
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let json = '';
  let final: Final | null = null;
  const handle = (line: string) => {
    if (!line.trim()) return;
    let event: { type: string; text?: string };
    try {
      event = JSON.parse(line);
    } catch {
      return;
    }
    if (event.type === 'reset') json = '';
    else if (event.type === 'delta') {
      json += event.text ?? '';
      const reply = partialReply(json);
      if (reply) onText(reply);
    } else final = event as Final;
  };
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let cut: number;
      while ((cut = buffer.indexOf('\n')) >= 0) {
        handle(buffer.slice(0, cut));
        buffer = buffer.slice(cut + 1);
      }
    }
    handle(buffer);
  } catch {
    throw new MochiError('offline');
  }
  if (!final) throw new MochiError('error');
  return cleanChat(unwrap(final));
}

function cleanChat(raw: unknown): ChatResult {
  const r = (raw ?? {}) as { reply?: unknown; ideas?: unknown };
  const ideas = Array.isArray(r.ideas)
    ? r.ideas
        .map((i) => i as { emoji?: unknown; title?: unknown; tag?: unknown })
        .filter((i) => typeof i.title === 'string' && i.title.trim())
        .slice(0, 3)
        .map((i) => ({
          emoji: String(i.emoji || '✨').slice(0, 8),
          title: String(i.title).trim().slice(0, 40),
          tag: TAGS.includes(i.tag as Tag) ? (i.tag as Tag) : 'easy',
        }))
    : [];
  const reply = String(r.reply ?? '').trim();
  if (!reply) throw new MochiError('error');
  return { reply, ideas };
}

/**
 * The "reply" text from JSON that is still being written, e.g. `{"reply":"Meow, hi! Let\u2019s`.
 * Returns '' until the reply has started.
 */
export function partialReply(json: string): string {
  const start = /"reply"\s*:\s*"/.exec(json);
  if (!start) return '';
  let out = '';
  for (let i = start.index + start[0].length; i < json.length; i++) {
    const c = json[i];
    if (c === '"') break;
    if (c !== '\\') {
      out += c;
      continue;
    }
    const n = json[i + 1];
    if (n === undefined) break; // escape not finished yet
    if (n === 'u') {
      const hex = json.slice(i + 2, i + 6);
      if (hex.length < 4) break;
      out += String.fromCharCode(parseInt(hex, 16));
      i += 5;
    } else {
      out += ({ n: '\n', t: '\t', r: '', b: '', f: '' } as Record<string, string>)[n] ?? n;
      i += 1;
    }
  }
  return out;
}
