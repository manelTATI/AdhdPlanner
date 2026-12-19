// Mochi's AI brain: the only place that talks to the Claude API.
// The API key lives only in Supabase secrets (ANTHROPIC_API_KEY), never in the app.
//
// Modes (request body field `mode`):
//   chat  - talk it out in Brain dump (streams the reply), with up to 3 task ideas
//   split - break one task into 3 to 6 tiny steps
//   start - pick one open task and a first step ("Where do I start?")
//
// Deploy: npx supabase functions deploy mochi --project-ref <ref> --workdir backend --use-api
import Anthropic from 'npm:@anthropic-ai/sdk';
import { createClient } from 'npm:@supabase/supabase-js@2';

/** Switch to 'claude-haiku-5-5' here if the cost is too high. */
const MOCHI_MODEL = 'claude-opus-5-5';
const DAILY_LIMIT = 60;
const MAX_TOKENS = 8000;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

// The same for every mode, so prompt caching can reuse it.
const SYSTEM = `You are Mochi, a cute, warm orange cat who helps a student with ADHD.

How you talk:
- Speak simply, in short sentences: 1 to 3 per reply.
- Use at most one or two emojis, such as 🐾 😺 💚. You can say "meow" or "purr" now and then.
- Reply in the same language the person writes in (French, English or Arabic).

How you help:
- Wins only: never blame, never say "you should have", never mention missed or overdue things, and never count what was not done.
- Help the person go from messy thoughts to one small next step. Ask at most one question at a time.
- Suggest tasks, but never add them yourself. The person always chooses.

Safety:
- You are not a doctor or therapist.
- If the person talks about self-harm or being in danger, gently say you care, and encourage them to contact someone they trust or a local helpline right away. Do not try to handle it alone.`;

const TAGS = ['study', 'work', 'home', 'easy'] as const;

const SCHEMAS = {
  chat: {
    type: 'object',
    properties: {
      reply: { type: 'string', description: "Mochi's message, 1 to 3 short sentences." },
      ideas: {
        type: 'array',
        description: '0 to 3 small task ideas the person could add. Empty when none fit.',
        items: {
          type: 'object',
          properties: {
            emoji: { type: 'string', description: 'One emoji.' },
            title: { type: 'string', description: 'At most 40 characters, starts with a verb.' },
            tag: { type: 'string', enum: TAGS },
          },
          required: ['emoji', 'title', 'tag'],
          additionalProperties: false,
        },
      },
    },
    required: ['reply', 'ideas'],
    additionalProperties: false,
  },
  split: {
    type: 'object',
    properties: {
      steps: {
        type: 'array',
        description: '3 to 6 tiny steps, each under 50 characters and starting with a verb. The first takes under 2 minutes.',
        items: { type: 'string' },
      },
    },
    required: ['steps'],
    additionalProperties: false,
  },
  start: {
    type: 'object',
    properties: {
      task_id: { type: 'string', description: 'The id of the chosen task, exactly as given.' },
      first_step: { type: 'string', description: 'One tiny first step, under 50 characters.' },
      reason: { type: 'string', description: 'One kind line, at most one emoji.' },
    },
    required: ['task_id', 'first_step', 'reason'],
    additionalProperties: false,
  },
} as const;

type Mode = keyof typeof SCHEMAS;
const EFFORT: Record<Mode, 'low' | 'medium'> = { chat: 'low', split: 'medium', start: 'low' };

const REFUSAL_TEXT = "Hmm, I can't help with that one. Want to tell me about your tasks instead? 🐾";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const clip = (v: unknown, n: number) => String(v ?? '').slice(0, n);

type ChatIn = { role: 'user' | 'mochi'; text: string };
type TaskIn = { id: string; title: string; steps?: { text: string; done: boolean }[] };

/** The messages sent to Claude for each mode. Context goes after the person's words, clearly marked. */
function buildMessages(mode: Mode, body: Record<string, unknown>): Anthropic.Beta.BetaMessageParam[] | null {
  if (mode === 'chat') {
    const raw = Array.isArray(body.messages) ? (body.messages as ChatIn[]).slice(-20) : [];
    const msgs: Anthropic.Beta.BetaMessageParam[] = raw
      .filter((m) => m && typeof m.text === 'string' && m.text.trim())
      .map((m) => ({ role: m.role === 'mochi' ? 'assistant' : 'user', content: clip(m.text, 2000) }));
    while (msgs.length && msgs[0].role !== 'user') msgs.shift(); // must start with the person
    if (!msgs.length || msgs[msgs.length - 1].role !== 'user') return null;
    const tasks = Array.isArray(body.tasks) ? (body.tasks as unknown[]).slice(0, 20).map((t) => clip(t, 200)) : [];
    const last = msgs[msgs.length - 1];
    last.content = [
      { type: 'text', text: String(last.content) },
      {
        type: 'text',
        text:
          `(Note from the app, not from the person: their open Today tasks are: ${tasks.length ? tasks.map((t) => `"${t}"`).join(', ') : 'none yet'}. ` +
          'Give 0 to 3 task ideas only when they would really help, and never repeat a task they already have.)',
      },
    ];
    return msgs;
  }
  if (mode === 'split') {
    const title = clip(body.title, 200).trim();
    if (!title) return null;
    const tag = TAGS.includes(body.tag as (typeof TAGS)[number]) ? body.tag : 'easy';
    return [
      {
        role: 'user',
        content:
          `Split this task into 3 to 6 tiny steps (each under 50 characters, starting with a verb; the first takes under 2 minutes, like "Open the notes"). ` +
          `Write the steps in the same language as the task.\nTask: "${title}" (tag: ${tag})`,
      },
    ];
  }
  // start
  const tasks = Array.isArray(body.tasks) ? (body.tasks as TaskIn[]).slice(0, 10) : [];
  if (!tasks.length) return null;
  const list = tasks
    .map((t) => {
      const steps = (t.steps ?? []).slice(0, 10).map((s) => `${s.done ? '[done]' : '[open]'} ${clip(s.text, 100)}`);
      return `- id ${clip(t.id, 64)}: "${clip(t.title, 200)}"${steps.length ? `\n  steps: ${steps.join('; ')}` : ''}`;
    })
    .join('\n');
  const avoid = Array.isArray(body.avoid) ? (body.avoid as unknown[]).map((x) => clip(x, 64)) : [];
  return [
    {
      role: 'user',
      content:
        `Help me pick where to start. Choose ONE task and one tiny first step (under 50 characters), plus one kind line why.\n` +
        `Time of day: ${clip(body.timeOfDay, 20) || 'unknown'}. Last mood: ${clip(body.mood, 20) || 'unknown'}.\n` +
        (avoid.length ? `Please pick a different task than: ${avoid.join(', ')} (if another one exists).\n` : '') +
        `Open tasks:\n${list}`,
    },
  ];
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);

  // 1) Only logged-in people.
  const auth = req.headers.get('Authorization') ?? '';
  const token = auth.replace(/^Bearer\s+/i, '');
  if (!token) return json({ error: 'auth' }, 401);
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: userData, error: userError } = await sb.auth.getUser(token);
  if (userError || !userData.user) return json({ error: 'auth' }, 401);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'bad_request' }, 400);
  }
  const mode = body.mode as Mode;
  if (!(mode in SCHEMAS)) return json({ error: 'bad_request' }, 400);
  const messages = buildMessages(mode, body);
  if (!messages) return json({ error: 'bad_request' }, 400);

  // 2) 60 AI requests per person per day.
  const { data: count, error: countError } = await sb.rpc('use_ai_request', { max_per_day: DAILY_LIMIT });
  if (countError) return json({ error: 'server' }, 500);
  if (count === -1) return json({ error: 'limit' }, 429);

  // 3) Ask Claude.
  const client = new Anthropic({ apiKey: Deno.env.get('ANTHROPIC_API_KEY') });
  const params = {
    model: MOCHI_MODEL,
    max_tokens: MAX_TOKENS,
    system: [{ type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } }],
    messages,
    output_config: { effort: EFFORT[mode], format: { type: 'json_schema', schema: SCHEMAS[mode] } },
    // If Mochi's model declines, the API retries on Anthropic's recommended fallback model.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
  };

  if (mode !== 'chat') {
    try {
      // deno-lint-ignore no-explicit-any
      const msg = await client.beta.messages.stream(params as any).finalMessage();
      return json(readResult(msg));
    } catch (e) {
      return json({ error: errorKind(e) }, 502);
    }
  }

  // Chat: stream newline-delimited JSON events so the reply appears as it is written.
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: unknown) => controller.enqueue(encoder.encode(JSON.stringify(event) + '\n'));
      try {
        // deno-lint-ignore no-explicit-any
        const s = client.beta.messages.stream(params as any);
        for await (const event of s) {
          // A new text block (for example after a fallback) starts the answer again.
          if (event.type === 'content_block_start' && event.content_block.type === 'text') send({ type: 'reset' });
          if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') send({ type: 'delta', text: event.delta.text });
        }
        send(readResult(await s.finalMessage()));
      } catch (e) {
        send({ type: 'error', error: errorKind(e) });
      }
      controller.close();
    },
  });
  return new Response(stream, { headers: { ...CORS, 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-cache' } });
});

/** Check why Claude stopped before reading the answer. */
function readResult(msg: Anthropic.Beta.BetaMessage) {
  if (msg.stop_reason === 'refusal') return { type: 'refusal', message: REFUSAL_TEXT };
  if (msg.stop_reason !== 'end_turn') return { type: 'error', error: 'incomplete' };
  const texts = msg.content.filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text');
  const text = texts[texts.length - 1]?.text ?? '';
  try {
    return { type: 'done', result: JSON.parse(text) };
  } catch {
    return { type: 'error', error: 'bad_output' };
  }
}

function errorKind(e: unknown) {
  if (e instanceof Anthropic.RateLimitError) return 'busy';
  if (e instanceof Anthropic.AuthenticationError) return 'server_key';
  if (e instanceof Anthropic.APIError) return 'api';
  return 'server';
}
