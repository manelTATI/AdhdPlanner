// Mochi's simple brain: plain rules, no AI, no internet, free. Pure functions with no app imports,
// so they are easy to test (see scripts/test-mochi-brain.ts).
//  - splitSteps: tiny starter steps for a task
//  - pickStart:  which task to start with, and why
//  - chatReply:  a kind reply in Brain dump, plus task ideas taken from what you wrote

export type BrainTag = 'study' | 'work' | 'home' | 'easy';
export type BrainIdea = { emoji: string; title: string; tag: BrainTag };
type Lang = 'en' | 'fr' | 'ar';

// ---- Split it ---------------------------------------------------------------------------

type Recipe = { match: RegExp; tag?: BrainTag; steps: string[][] };

// The first step of every list takes under 2 minutes. Each recipe has two versions for "Split again".
const RECIPES: Recipe[] = [
  {
    match: /\b(e-?mail|mail|reply|message|text|courriel|répondre)\b/i,
    steps: [
      ['Open your inbox', 'Write one first line', 'Add the rest in short sentences', 'Read it once', 'Send it'],
      ['Find the message', 'Write "Hi" and the main point', 'Add one more line', 'Hit send'],
    ],
  },
  {
    match: /\b(call|phone|ring|appeler|téléphoner)\b/i,
    steps: [
      ['Find the number', 'Write 2 things to say', 'Press call', 'Say thanks and hang up'],
      ['Open your contacts', 'Breathe in once', 'Make the call', 'Write down anything to remember'],
    ],
  },
  {
    match: /\b(essay|write|report|dissertation|rédiger|écrire|rapport)\b/i,
    tag: 'study',
    steps: [
      ['Open a blank document', 'Write the title', 'List 3 ideas as bullets', 'Turn one idea into a paragraph', 'Save it'],
      ['Open your draft', 'Read the last sentence', 'Write 3 messy sentences', 'Fix one of them', 'Save and stop'],
    ],
  },
  {
    match: /\b(revise|revision|study|exam|exams|homework|learn|réviser|révision|examen|devoirs|apprendre|chapter|chapitre)\b/i,
    tag: 'study',
    steps: [
      ['Open your notes', 'Read one page', 'Write 3 key points', 'Test yourself on one point', 'Take a 5 minute break'],
      ['Put your phone face down', 'Pick one small topic', 'Study it for 10 minutes', 'Say it out loud in your words', 'Tick it off'],
    ],
  },
  {
    match: /\b(read|lire|book|livre|article)\b/i,
    tag: 'study',
    steps: [
      ['Open to the right page', 'Read for 5 minutes', 'Write one thing you learned', 'Read 5 more minutes'],
      ['Find the book or link', 'Read just one page', 'Mark where you stopped'],
    ],
  },
  {
    match: /\b(clean|tidy|wash|laundry|dishes|vacuum|ranger|nettoyer|lessive|vaisselle|ménage)\b/i,
    tag: 'home',
    steps: [
      ['Put on one song', 'Clear one small spot', 'Keep going for 5 minutes', 'Put one thing away', 'Look at what you did'],
      ['Grab a bag or a basket', 'Pick up 5 things', 'Wipe one surface', 'Stop when the song ends'],
    ],
  },
  {
    match: /\b(buy|shop|shopping|groceries|acheter|courses)\b/i,
    tag: 'home',
    steps: [
      ['Write the list', 'Take your bag and keys', 'Go to the shop', 'Buy what is on the list', 'Put it away at home'],
      ['Check what is missing', 'Add it to a list', 'Go and get it'],
    ],
  },
];

const BY_TAG: Record<BrainTag, string[][]> = {
  study: RECIPES[3].steps,
  work: [
    ['Open the file you need', 'Write the very first line', 'Work on it for 10 minutes', 'Check it once', 'Save or send it'],
    ['Write what "done" looks like', 'Do the smallest part first', 'Take a short break', 'Do the next part'],
  ],
  home: RECIPES[5].steps,
  easy: [
    ['Get what you need', 'Do the first tiny bit', 'Finish it', 'Tick it off'],
    ['Set a 2 minute timer', 'Start before it rings', 'Keep going if it feels okay'],
  ],
};

/** Tiny steps for a task. `round` 0, 1, 2… gives a different version each time (Split again). */
export function splitSteps(title: string, tag: BrainTag, round = 0): string[] {
  const recipe = RECIPES.find((r) => r.match.test(title));
  const versions = recipe ? recipe.steps : BY_TAG[tag];
  return versions[round % versions.length];
}

// ---- Where do I start? ------------------------------------------------------------------

export type StartTask = { id: string; title: string; steps: { title: string; done: boolean }[] };
export type StartPick = { taskId: string; firstStep: string; reason: string };

/**
 * The easiest place to start: a task you already began, else the one with the fewest steps left.
 * Tasks in `avoid` are skipped while others are left ("Something else").
 */
export function pickStart(
  tasks: StartTask[],
  opts: { avoid?: string[]; hour?: number; mood?: string | null } = {},
): StartPick | null {
  if (!tasks.length) return null;
  const avoid = opts.avoid ?? [];
  const pool = tasks.filter((t) => !avoid.includes(t.id));
  const list = pool.length ? pool : tasks;
  const left = (t: StartTask) => t.steps.filter((s) => !s.done).length;
  const started = (t: StartTask) => t.steps.some((s) => s.done) && left(t) > 0;
  const ranked = [...list].sort((a, b) => Number(started(b)) - Number(started(a)) || left(a) - left(b));
  const task = ranked[0];
  const next = task.steps.find((s) => !s.done);
  return { taskId: task.id, firstStep: next ? next.title : 'Just open it and look for 2 minutes', reason: reasonFor(task, started(task), opts) };
}

function reasonFor(task: StartTask, started: boolean, opts: { hour?: number; mood?: string | null }) {
  if (opts.mood === 'stressed') return 'Something small and gentle first. You are doing fine 💚';
  if (started) return 'You already started this one, so it is easy to pick up 🐾';
  const hour = opts.hour ?? 12;
  if (task.steps.length === 0) return 'Only 2 minutes. If you want to stop after that, that is okay.';
  if (hour < 12) return 'Fresh morning brain, small first step ☀️';
  if (hour >= 18) return 'One small thing tonight is plenty 🌙';
  return 'It is the smallest one. A quick win to get going!';
}

// ---- Brain dump chat --------------------------------------------------------------------

const LINES: Record<Lang, { saved: string[]; ideas: (n: number) => string; stress: string; safety: string }> = {
  en: {
    saved: [
      'Purr. Got it, it is saved 💚 Anything else buzzing?',
      'Meow, safe in your thoughts now 🐾 What else is in there?',
      'Okay, it is out of your head and saved. Want to dump more?',
    ],
    ideas: (n) => `Meow, I caught ${n === 1 ? 'one thing' : `${n} things`} 🐾 Tap + Today on any you want to do.`,
    stress: 'That sounds like a lot. Let us take it one tiny piece at a time 💚 What feels smallest?',
    safety:
      'I care about you a lot 💚 Please talk to someone you trust right now, or call a local helpline. You do not have to carry this alone.',
  },
  fr: {
    saved: [
      'Ronron. C’est noté et gardé 💚 Autre chose dans ta tête ?',
      'Miaou, c’est rangé dans tes pensées 🐾 Quoi d’autre ?',
      'Voilà, c’est sorti de ta tête. Tu veux en vider plus ?',
    ],
    ideas: (n) => `Miaou, j’ai trouvé ${n === 1 ? 'une chose' : `${n} choses`} 🐾 Touche + Today pour celles que tu veux faire.`,
    stress: 'Ça fait beaucoup. On y va un tout petit morceau à la fois 💚 Qu’est-ce qui semble le plus petit ?',
    safety:
      'Tu comptes beaucoup pour moi 💚 Parle tout de suite à quelqu’un de confiance, ou appelle une ligne d’écoute près de chez toi. Tu n’es pas seul·e.',
  },
  ar: {
    saved: ['خرخرة. حفظتها لك 💚 هل هناك شيء آخر في بالك؟', 'مياو، صارت محفوظة في أفكارك 🐾 ماذا أيضًا؟', 'خرجت من رأسك وحُفظت. تريد أن تكتب المزيد؟'],
    ideas: (n) => `مياو، وجدت ${n} ${n === 1 ? 'شيئًا' : 'أشياء'} 🐾 اضغط + Today على ما تريد فعله.`,
    stress: 'هذا كثير. لنأخذه قطعة صغيرة في كل مرة 💚 ما أصغر شيء؟',
    safety: 'أنت مهم جدًا بالنسبة لي 💚 تحدّث الآن مع شخص تثق به، أو اتصل بخط مساعدة قريب منك. لست وحدك.',
  },
};

const SAFETY = /\b(suicide|kill myself|end my life|self[- ]?harm|hurt myself|want to die|me tuer|suicid|mourir|me faire du mal)\b|انتحار|أقتل نفسي|أؤذي نفسي/i;
const STRESS = /\b(stress|stressed|anxious|panic|overwhelm|overwhelmed|too much|tired|angoiss|stressé|fatigué|trop)\b|توتر|قلق|متعب/i;
const FRENCH = /\b(je|j'|tu|et|le|la|les|des|un|une|faire|appeler|réviser|demain|pour|avec|mon|ma|mes)\b|[éèêàçù]/i;

export function detectLang(text: string): Lang {
  if (/[\u0600-\u06FF]/.test(text)) return 'ar';
  return FRENCH.test(text) ? 'fr' : 'en';
}

/** The type that fits the words, or Easy when nothing matches. Used in the chat and on Add task. */
export function guessTag(text: string): BrainTag {
  const t = text.toLowerCase();
  if (/\b(revise|revision|study|studying|exam|exams|homework|essay|read|reading|chapter|class|réviser|examen|devoirs|lire|cours)\b|مراجعة|امتحان|درس/.test(t)) return 'study';
  if (/\b(e-?mail|emails|mail|call|work|job|meeting|client|boss|report|appeler|travail|réunion|rapport)\b|عمل|اجتماع/.test(t)) return 'work';
  if (/\b(clean|cleaning|tidy|wash|laundry|dishes|cook|cooking|buy|rent|shop|shopping|groceries|acheter|laver|loyer|ranger|lessive|vaisselle|cuisiner|courses)\b|تنظيف|غسيل|طبخ/.test(t)) return 'home';
  return 'easy';
}

export function guessEmoji(text: string): string {
  const t = text.toLowerCase();
  if (/\b(revise|study|exam|homework|read|chapter|réviser|examen|devoirs|lire)\b|مراجعة|امتحان|درس/.test(t)) return '📚';
  if (/\b(essay|write|rédiger|écrire)\b|كتابة/.test(t)) return '📝';
  if (/\b(e-?mail|mail|message|reply|courriel)\b/.test(t)) return '✉️';
  if (/\b(call|phone|appeler|téléphoner)\b|اتصال/.test(t)) return '📞';
  if (/\b(laundry|lessive)\b|غسيل/.test(t)) return '🧺';
  if (/\b(clean|tidy|dishes|ranger|nettoyer|vaisselle)\b|تنظيف/.test(t)) return '🧹';
  if (/\b(buy|shop|groceries|acheter|courses)\b|شراء/.test(t)) return '🛒';
  if (/\b(cook|cuisiner|dinner|lunch)\b|طبخ/.test(t)) return '🍳';
  if (/\b(doctor|médecin|medicine|pills)\b|طبيب|دواء/.test(t)) return '💊';
  if (/\b(gym|run|sport|walk|courir)\b|رياضة/.test(t)) return '🏃';
  if (/\b(work|meeting|travail|réunion)\b|عمل/.test(t)) return '💼';
  return '✨';
}

/** Words at the start of a piece that are not part of the task ("also", "I need to"…), as many as there are. */
const FILLER =
  /^(?:(?:also|and|then|plus|aussi|et|puis|(?:i\s+)?(?:also\s+)?(?:need to|have to)|i\s+(?:also\s+)?(?:should|must|want to)|je dois|il faut|faut|لازم|يجب)(?:\s+|$))+/i;

/** Pieces of a messy message that look like things to do: split on commas, "and", lines… */
export function findIdeas(text: string, existing: string[] = []): BrainIdea[] {
  const known = existing.map((e) => e.trim().toLowerCase());
  const parts = text
    .split(/[,;\n•]+|\s+(?:and|then|also|et|puis|aussi|و)\s+/i)
    .map((p) => p.trim().replace(FILLER, '').replace(/[.!?]+$/, '').trim())
    .filter((p) => p.length >= 3 && p.length <= 40 && p.split(/\s+/).length <= 7);
  const out: BrainIdea[] = [];
  for (const p of parts) {
    const title = p.charAt(0).toUpperCase() + p.slice(1);
    if (known.includes(title.toLowerCase()) || out.some((o) => o.title.toLowerCase() === title.toLowerCase())) continue;
    out.push({ emoji: guessEmoji(p), title, tag: guessTag(p) });
    if (out.length === 3) break;
  }
  return out;
}

/**
 * Mochi's reply to one message. Only suggests ideas when the message has 2 or more pieces
 * (a single sentence is just a thought). `n` picks which friendly line to use.
 */
export function chatReply(text: string, existingTasks: string[] = [], n = 0): { reply: string; ideas: BrainIdea[] } {
  const lang = detectLang(text);
  const L = LINES[lang];
  if (SAFETY.test(text)) return { reply: L.safety, ideas: [] };
  const ideas = findIdeas(text, existingTasks);
  const useIdeas = ideas.length >= 2 ? ideas : [];
  if (useIdeas.length) return { reply: L.ideas(useIdeas.length), ideas: useIdeas };
  if (STRESS.test(text)) return { reply: L.stress, ideas: [] };
  return { reply: L.saved[n % L.saved.length], ideas: [] };
}
