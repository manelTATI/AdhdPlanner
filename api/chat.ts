// Vercel serverless function: Mochi's AI, through Groq (https://console.groq.com).
// The key is read from GROQ_API_KEY, set in Vercel only: it is never in the app or in git.
// Only people logged in to the app can use it (checked with Supabase), so strangers can't use up the free quota.
//
// POST /api/chat
//   { mode: 'chat', messages: [{ role: 'user' | 'assistant', content: string }], image?: 'data:image/jpeg;base64,…', context?: { name?, tasks? } }
//      → the reply as a plain text stream
//   { mode: 'split', title: string, avoid?: string[] }
//      → { steps: string[] }
// Errors: { error: 'rate_limit' | 'not_logged_in' | 'not_set_up' | 'bad_request' | 'failed' } with a status code.

// ---- Change the models here -------------------------------------------------------------
/** Chat and task splitting: fast and smart. See https://console.groq.com/docs/models */
export const CHAT_MODEL = 'openai/gpt-oss-120b';
/** Reading pictures (must accept images). */
export const VISION_MODEL = 'qwen/qwen3.8-27b';
// ------------------------------------------------------------------------------------------

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const MAX_MESSAGES = 12;
const MAX_TEXT = 2000;
const MAX_IMAGE_CHARS = 3_000_000; // about 2 MB of picture

const CHAT_PROMPT = `You are Mochi, a kind and encouraging cat friend inside an ADHD planner app.
- Answer in short, simple steps: at most 5 short lines, or a numbered list of up to 5 tiny steps.
- The first step should take under 2 minutes. Be warm, never judge, cheer small wins.
- Plain text only: no headings, no tables, no bold. One or two emoji are fine.
- Reply in the language the person writes in (English, French or Arabic).
- If they send a picture, say in one line what you see, then turn it into tiny next steps.
- You are not a doctor. If someone talks about hurting themselves, gently tell them to reach out to someone they trust or local emergency services right now.`;

const SPLIT_PROMPT = `Break the task into 3 to 6 tiny, concrete steps for someone with ADHD.
The first step must take under 2 minutes. Each step: at most 8 words, starts with a verb, no numbering.
Use the same language as the task.
Reply only with JSON like {"steps": ["...", "..."]}.`;

type Msg = { role: 'user' | 'assistant'; content: string };
type Body = {
  mode?: unknown;
  messages?: unknown;
  image?: unknown;
  context?: { name?: unknown; tasks?: unknown };
  title?: unknown;
  avoid?: unknown;
};

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const fail = (error: string, status: number) => json({ error }, status);
const clip = (v: unknown, max = MAX_TEXT) => (typeof v === 'string' ? v.slice(0, max) : '');

/** Is this a logged-in user of the app? */
async function loggedIn(request: Request): Promise<boolean> {
  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const anon = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  if (!token || !url || !anon) return false;
  try {
    const r = await fetch(`${url}/auth/v1/user`, { headers: { apikey: anon, authorization: `Bearer ${token}` } });
    return r.ok;
  } catch {
    return false;
  }
}

function groq(key: string, body: Record<string, unknown>) {
  return fetch(GROQ_URL, {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

/** Settings that keep the thinking short and out of the answer. */
const quickThinking = (model: string) =>
  model.startsWith('openai/gpt-oss') ? { reasoning_effort: 'low', include_reasoning: false } : model.startsWith('qwen/') ? { reasoning_effort: 'none' } : {};

export async function POST(request: Request): Promise<Response> {
  const key = process.env.GROQ_API_KEY;
  if (!key) return fail('not_set_up', 503);

  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return fail('bad_request', 400);
  }
  if (!(await loggedIn(request))) return fail('not_logged_in', 401);

  try {
    if (body.mode === 'split') return await split(key, body);
    if (body.mode === 'chat') return await chat(key, body);
    return fail('bad_request', 400);
  } catch {
    return fail('failed', 502);
  }
}

async function split(key: string, body: Body): Promise<Response> {
  const title = clip(body.title, 200).trim();
  if (!title) return fail('bad_request', 400);
  const avoid = Array.isArray(body.avoid) ? body.avoid.slice(0, 8).map((s) => clip(s, 80)) : [];
  const ask = avoid.length ? `Task: ${title}\nGive a different version than these steps: ${avoid.join(' / ')}` : `Task: ${title}`;
  const r = await groq(key, {
    model: CHAT_MODEL,
    messages: [{ role: 'user', content: `${SPLIT_PROMPT}\n\n${ask}` }],
    response_format: { type: 'json_object' },
    max_completion_tokens: 400,
    temperature: 0.7,
    ...quickThinking(CHAT_MODEL),
  });
  if (r.status === 429) return fail('rate_limit', 429);
  if (!r.ok) return fail('failed', 502);
  const data = (await r.json()) as { choices?: { message?: { content?: string } }[] };
  const text = data.choices?.[0]?.message?.content ?? '';
  const found = text.match(/\{[\s\S]*\}/);
  let steps: unknown = null;
  try {
    steps = found ? (JSON.parse(found[0]) as { steps?: unknown }).steps : null;
  } catch {
    steps = null;
  }
  const clean = Array.isArray(steps)
    ? steps
        .filter((s): s is string => typeof s === 'string')
        .map((s) => s.replace(/^\s*(\d+[.)]|[-•*])\s*/, '').trim().slice(0, 80))
        .filter(Boolean)
        .slice(0, 6)
    : [];
  if (clean.length < 2) return fail('failed', 502);
  return json({ steps: clean });
}

async function chat(key: string, body: Body): Promise<Response> {
  const raw = Array.isArray(body.messages) ? body.messages.slice(-MAX_MESSAGES) : [];
  const messages: Msg[] = raw
    .map((m): Msg | null => {
      const role = (m as { role?: unknown })?.role;
      const content = clip((m as { content?: unknown })?.content).trim();
      return (role === 'user' || role === 'assistant') && content ? { role, content } : null;
    })
    .filter((m): m is Msg => m !== null);
  const image = typeof body.image === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(body.image) ? body.image : null;
  if (body.image && !image) return fail('bad_request', 400);
  if (image && image.length > MAX_IMAGE_CHARS) return fail('bad_request', 413);
  if (!messages.length || messages[messages.length - 1].role !== 'user') return fail('bad_request', 400);

  const name = clip(body.context?.name, 40);
  const tasks = Array.isArray(body.context?.tasks) ? body.context.tasks.slice(0, 10).map((t) => clip(t, 80)) : [];
  const about = [name && `Their name is ${name}.`, tasks.length && `Their open tasks today: ${tasks.join('; ')}.`].filter(Boolean).join(' ');

  // With a picture, the last message carries it (the picture model reads it).
  const model = image ? VISION_MODEL : CHAT_MODEL;
  const last = messages[messages.length - 1];
  const wire: unknown[] = [
    { role: 'system', content: about ? `${CHAT_PROMPT}\n${about}` : CHAT_PROMPT },
    ...messages.slice(0, -1),
    image
      ? { role: 'user', content: [{ type: 'text', text: last.content }, { type: 'image_url', image_url: { url: image } }] }
      : last,
  ];

  const r = await groq(key, { model, messages: wire, stream: true, max_completion_tokens: 600, temperature: 0.6, ...quickThinking(model) });
  if (r.status === 429) return fail('rate_limit', 429);
  if (!r.ok || !r.body) return fail('failed', 502);

  // Groq sends "data: {json}" lines; pass on only the words of the answer.
  const reader = r.body.getReader();
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = '';
  const stream = new ReadableStream<Uint8Array>({
    // Keep reading until there are words to pass on (some pieces carry none), or the answer ends.
    async pull(controller) {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) {
          controller.close();
          return;
        }
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';
        let out = '';
        for (const line of lines) {
          const d = line.trim();
          if (!d.startsWith('data:')) continue;
          const payload = d.slice(5).trim();
          if (payload === '[DONE]') continue;
          try {
            const chunk = JSON.parse(payload) as { choices?: { delta?: { content?: string } }[] };
            out += chunk.choices?.[0]?.delta?.content ?? '';
          } catch {
            // a broken line: skip it
          }
        }
        if (out) {
          controller.enqueue(encoder.encode(out));
          return;
        }
      }
    },
    cancel() {
      void reader.cancel();
    },
  });
  return new Response(stream, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
}
