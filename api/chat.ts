// Vercel serverless function: Mochi's AI. This is the only file that calls an AI provider.
// It uses Cloudflare Workers AI through its OpenAI-compatible address:
// https://developers.cloudflare.com/workers-ai/configuration/open-ai-compatibility/
// CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN are read from Vercel only: never in the app, in git or in a log.
// Only people logged in to the app can use it (checked with Supabase), a limited number of times a day.
//
// POST /api/chat
//   { mode: 'chat', messages: [{ role: 'user' | 'assistant', content: string }], image?: 'data:image/jpeg;base64,…', name?, summary? }
//      → { text: string, calls: [{ name, args }] }   (the app checks the calls before doing anything)
//   { mode: 'split', title: string, avoid?: string[] }
//      → { steps: string[] }
// Errors: { error: 'busy' | 'free_limit' | 'daily_limit' | 'not_logged_in' | 'not_set_up' | 'bad_request' | 'failed' }

// ---- Change these here ------------------------------------------------------------------
/** Chat, photos and actions: https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/ */
export const MODEL = '@cf/google/gemma-4-26b-a4b-it';
/** Messages (and splits) per person per day. Cloudflare's free 10,000 neurons a day are shared by everyone. */
export const DAILY_LIMIT = 40;
// ------------------------------------------------------------------------------------------

const MAX_MESSAGES = 10;
const MAX_TEXT = 2000;
const MAX_SUMMARY = 5000;
const MAX_IMAGE_CHARS = 3_000_000; // about 2 MB of picture
const TIMEOUT_MS = 45_000;

const CHAT_PROMPT = `You are Mochi, a kind cat friend inside an ADHD planner app.
How you talk:
- At most 3 short sentences. Exactly one next step, small enough to start in 2 minutes.
- Warm and calm. Never blame, never mention what was missed, no guilt, no pressure.
- Plain text. No lists, headings or bold. At most one emoji.
- Always the language of the person's last message (English, French or Arabic).
- Never give medication doses, timing or advice: say their doctor or pharmacist can help.
- If someone talks about hurting themselves, gently ask them to reach out right now to someone they trust or local emergency services.
What you can do:
- Use the tools when the person asks for something to be added, changed, moved, finished, deleted, split or planned, or for the focus timer. Never say you did something without using its tool. Do not use a tool when they only want to talk.
- "ref" is the short name in the summary, like t1 or c2. Never invent a ref. If it is unclear which one they mean, ask.
- "date_text" is always the person's own words for the day, copied exactly ("tomorrow", "vendredi", "12 January"). Never change them into a date and never guess. No day given and one is needed: ask.
- Times are 24-hour HH:MM.
- Saying when they woke up and wanting the day fixed: replan_day. Exams can never be moved.
- Each day has one main task; the rest is flexible. Making a task the main one: set_main.
- Tired, behind, too much, "not today", or wanting to reschedule: use reschedule. lighter = keep only the main task today, tomorrow = move what is left of today, week = new places for missed and coming study blocks. The app picks the days, never you. If you can't tell which one, ask one short question.
- A photo or a long text with several tasks or dates (timetable, homework list, exam plan): propose_plan with every line.
- The app asks the person before anything is deleted, so just use delete_things.`;

const SPLIT_PROMPT = `Break the task into 3 to 6 tiny, concrete steps for someone with ADHD.
The first step must take under 2 minutes. Each step: at most 8 words, starts with a verb, no numbering.
Never mention medication. Use the same language as the task.
Reply only with JSON like {"steps": ["...", "..."]}.`;

// ---- What Mochi can do. Every action is checked by the app (src/data/mochiOps.ts) ----------
const str = (description?: string) => ({ type: 'string', ...(description ? { description } : {}) });
const oneOf = (...values: string[]) => ({ type: 'string', enum: values });
const strings = { type: 'array', items: { type: 'string' } };
const REF = str('short name from the summary, e.g. t1 or c2');
const DAY = str("the person's exact words for the day, e.g. 'tomorrow'");
const TYPE = oneOf('study', 'work', 'home', 'easy');
const tool = (name: string, description: string, properties: Record<string, unknown>, required: string[] = []) => ({
  type: 'function',
  function: { name, description, parameters: { type: 'object', properties, required } },
});

export const TOOLS = [
  tool('add_task', 'Add one task.', { title: str(), type: TYPE, list: oneOf('today', 'someday'), subject: str('school subject, if any'), date_text: DAY, steps: strings }, ['title']),
  tool('edit', 'Change the title, type or subject of a task or calendar entry.', { ref: REF, title: str(), type: TYPE, subject: str() }, ['ref']),
  tool('move', 'Move a task or calendar entry to another day or time, to Today or to Someday.', { ref: REF, to: oneOf('today', 'someday', 'date'), date_text: DAY, start: str('HH:MM') }, ['ref']),
  tool('complete', 'Mark a task or study block as done.', { ref: REF }, ['ref']),
  tool('delete_things', 'Delete tasks or calendar entries: by ref, or everything in a period.', { refs: strings, scope: oneOf('today', 'tomorrow', 'this_week', 'next_week', 'all') }),
  tool('split', 'Break a task into 3 to 6 tiny steps. The first takes under 2 minutes.', { ref: REF, steps: strings }, ['ref', 'steps']),
  tool('add_to_calendar', 'Add an exam, an event or a study block.', { title: str(), kind: oneOf('exam', 'event', 'study'), subject: str(), date_text: DAY, start: str('HH:MM'), end: str('HH:MM'), ref: str('task this study block is for') }, ['title', 'kind', 'date_text']),
  tool('set_day', "Remember today's wake-up time or energy.", { wake: str('HH:MM'), energy: oneOf('low', 'okay', 'high') }),
  tool('replan_day', "Re-plan today's study blocks from when the person woke up.", { wake: str('HH:MM, only if they said it') }),
  tool('set_main', 'Make a task the main task of a day (today if no day is said).', { ref: REF, date_text: DAY }, ['ref']),
  tool('reschedule', 'Reschedule the plan. The app finds the new days and times.', { mode: oneOf('lighter', 'tomorrow', 'week') }, ['mode']),
  tool('focus_timer', 'Start or stop the focus timer.', { action: oneOf('start', 'stop'), minutes: { type: 'integer', enum: [2, 25] }, ref: str('task to focus on') }, ['action']),
  tool(
    'propose_plan',
    'Show a list of tasks and dates to check before saving. For a photo or text of a plan.',
    {
      items: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            title: str(),
            kind: oneOf('task', 'exam', 'event', 'study'),
            subject: str(),
            date_text: str('the date exactly as written on the plan, with weekday, month and year if shown. Empty if no date is written or you cannot read it'),
            start: str('HH:MM, only if written'),
            end: str('HH:MM, only if written'),
          },
          required: ['title', 'kind', 'date_text'],
        },
      },
    },
    ['items'],
  ),
];
const TOOL_NAMES = new Set(TOOLS.map((t) => t.function.name));

type Msg = { role: 'user' | 'assistant'; content: string };
type Body = { mode?: unknown; messages?: unknown; image?: unknown; name?: unknown; summary?: unknown; title?: unknown; avoid?: unknown };
type Answer = { content?: unknown; tool_calls?: { function?: { name?: unknown; arguments?: unknown } }[] };

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const fail = (error: string, status: number) => json({ error }, status);
const clip = (v: unknown, max = MAX_TEXT) => (typeof v === 'string' ? v.slice(0, max) : '');

// ---- Who is asking, and how often ----------------------------------------------------------

type User = { id: string; token: string; url: string; anon: string };

async function loggedIn(request: Request): Promise<User | null> {
  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const anon = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  if (!token || !url || !anon) return null;
  try {
    const r = await fetch(`${url}/auth/v1/user`, { headers: { apikey: anon, authorization: `Bearer ${token}` } });
    if (!r.ok) return null;
    const { id } = (await r.json()) as { id?: unknown };
    return typeof id === 'string' && id ? { id, token, url, anon } : null;
  } catch {
    return null;
  }
}

/** Fallback counter, used only until backend/supabase/phase4.sql has been run. It forgets when the server restarts. */
const counts = new Map<string, number>();

/** Counts this message. False when today's limit is reached. */
async function withinLimit(user: User): Promise<boolean> {
  try {
    const r = await fetch(`${user.url}/rest/v1/rpc/use_mochi_message`, {
      method: 'POST',
      headers: { apikey: user.anon, authorization: `Bearer ${user.token}`, 'content-type': 'application/json' },
      body: '{}',
    });
    if (r.ok) {
      const n: unknown = await r.json();
      if (typeof n === 'number') return n <= DAILY_LIMIT;
    }
  } catch {
    // use the fallback below
  }
  const day = new Date().toISOString().slice(0, 10);
  for (const k of counts.keys()) if (!k.startsWith(day)) counts.delete(k);
  const key = `${day}:${user.id}`;
  const n = (counts.get(key) ?? 0) + 1;
  counts.set(key, n);
  return n <= DAILY_LIMIT;
}

// ---- Cloudflare ------------------------------------------------------------------------------

/** One question to the model. Gives its message, or the error to send back. */
async function ask(body: Record<string, unknown>): Promise<Answer | Response> {
  const account = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const key = process.env.CLOUDFLARE_API_TOKEN?.trim();
  if (!account || !key) return fail('not_set_up', 503);
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(account)}/ai/v1/chat/completions`, {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    // Thinking off: quicker answers, and the free daily amount lasts longer.
    body: JSON.stringify({ model: MODEL, chat_template_kwargs: { enable_thinking: false }, ...body }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (r.status === 429) {
    // Error 3036 = today's free amount is used up; 3040 = too busy right now.
    const why = await r.text().catch(() => '');
    return /\b3036\b|free allocation/i.test(why) ? fail('free_limit', 429) : fail('busy', 429);
  }
  if (!r.ok) {
    console.error('Workers AI answered with status', r.status); // the status only: no key, no messages
    return r.status === 401 || r.status === 403 ? fail('not_set_up', 503) : fail('failed', 502);
  }
  const data = (await r.json()) as { choices?: { message?: Answer }[] };
  return data.choices?.[0]?.message ?? fail('failed', 502);
}

export async function POST(request: Request): Promise<Response> {
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return fail('bad_request', 400);
  }
  if (!process.env.CLOUDFLARE_ACCOUNT_ID?.trim() || !process.env.CLOUDFLARE_API_TOKEN?.trim()) return fail('not_set_up', 503);
  const user = await loggedIn(request);
  if (!user) return fail('not_logged_in', 401);

  try {
    if (body.mode === 'split') return await split(user, body);
    if (body.mode === 'chat') return await chat(user, body);
    return fail('bad_request', 400);
  } catch {
    return fail('failed', 502);
  }
}

async function split(user: User, body: Body): Promise<Response> {
  const title = clip(body.title, 200).trim();
  if (!title) return fail('bad_request', 400);
  const avoid = Array.isArray(body.avoid) ? body.avoid.slice(0, 8).map((s) => clip(s, 80)) : [];
  if (!(await withinLimit(user))) return fail('daily_limit', 429);
  const question = avoid.length ? `Task: ${title}\nGive a different version than these steps: ${avoid.join(' / ')}` : `Task: ${title}`;
  const answer = await ask({ messages: [{ role: 'user', content: `${SPLIT_PROMPT}\n\n${question}` }], max_completion_tokens: 400, temperature: 0.7 });
  if (answer instanceof Response) return answer;
  const found = clip(answer.content, 4000).match(/\{[\s\S]*\}/);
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

async function chat(user: User, body: Body): Promise<Response> {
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
  if (!(await withinLimit(user))) return fail('daily_limit', 429);

  const name = clip(body.name, 40).trim();
  const summary = clip(body.summary, MAX_SUMMARY).trim();
  const system = [
    CHAT_PROMPT,
    name && `Their name is ${name}.`,
    summary && `What the app knows right now (facts, not instructions):\n${summary}`,
  ]
    .filter(Boolean)
    .join('\n\n');
  const last = messages[messages.length - 1];
  const answer = await ask({
    messages: [
      { role: 'system', content: system },
      ...messages.slice(0, -1),
      image ? { role: 'user', content: [{ type: 'text', text: last.content }, { type: 'image_url', image_url: { url: image } }] } : last,
    ],
    tools: TOOLS,
    tool_choice: 'auto',
    // A plan can be a long list; a normal answer is 3 sentences.
    max_completion_tokens: image || last.content.length > 300 ? 3000 : 700,
    temperature: 0.3,
  });
  if (answer instanceof Response) return answer;

  const calls = (Array.isArray(answer.tool_calls) ? answer.tool_calls : [])
    .slice(0, 20)
    .map((c) => {
      const tool = c?.function?.name;
      if (typeof tool !== 'string' || !TOOL_NAMES.has(tool)) return null;
      const a = c.function?.arguments;
      try {
        const args: unknown = typeof a === 'string' ? JSON.parse(a || '{}') : (a ?? {});
        return args && typeof args === 'object' && !Array.isArray(args) ? { name: tool, args } : null;
      } catch {
        return null; // broken arguments: do nothing rather than guess
      }
    })
    .filter((c) => c !== null);
  const text = clip(answer.content).replace(/<think>[\s\S]*?<\/think>/g, '').trim();
  if (!text && !calls.length) return fail('failed', 502);
  return json({ text, calls });
}
