// All app data lives here, saved on the device first (AsyncStorage on phones, localStorage on web),
// so the app never waits on the network. Screens only call these actions.
// When you are logged in, src/data/sync.ts uploads every change and brings in changes
// from your other devices (each change is marked in `dirty` until it has been uploaded).
//
// Wins-only rules: points only go up (task +10, step +2, focus minute +1). The score is the sum of
// the points log. Undoing a task takes back only that task's own +10, so the score never drops
// below what it was before that task.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getRandomBytes } from 'expo-crypto';
import { useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { colors } from '@/theme';

import { findOldDemo } from './oldDemo';
import type { Energy, PlanItem } from './planRules';
import type { Reminder } from './reminderRules';

export const MAX_TODAY = 5;
export const MAX_TEXT = 500;
export const POINTS = { task: 10, step: 2, focusMinute: 1, relax: 5 } as const;
/** The chat with Mochi keeps this many messages. */
export const MAX_CHAT = 50;
/** Cards kept under Mochi's messages (they hold what Undo needs). */
const MAX_CARDS = 12;

/** Growth stages by points. */
export const STAGES = [
  { name: 'Seed', min: 0 },
  { name: 'Sprout', min: 100 },
  { name: 'Little tree', min: 200 },
  { name: 'Tree', min: 400 },
  { name: 'Forest', min: 800 },
] as const;

/** Stage name, level number (one level per 50 points, starting at 1) and the next stage. */
export function levelFor(score: number) {
  let i = 0;
  while (i + 1 < STAGES.length && score >= STAGES[i + 1].min) i++;
  return { stage: STAGES[i].name, level: Math.floor(score / 50) + 1, next: STAGES[i + 1] ?? null };
}

export type Tag = 'study' | 'work' | 'home' | 'easy';
export const TAGS: Record<Tag, { label: string; emoji: string; color: string }> = {
  study: { label: 'Study', emoji: '📚', color: colors.tagStudy },
  work: { label: 'Work', emoji: '💼', color: colors.tagWork },
  home: { label: 'Home', emoji: '🏠', color: colors.tagHome },
  easy: { label: 'Easy', emoji: '🌱', color: colors.tagEasy },
};

export type Step = {
  id: string;
  title: string;
  done: boolean;
  doneAt: string | null;
  /** Already gave its +2 (or was done from the start), so ticking it again gives nothing. */
  scored: boolean;
  createdAt: string;
};
export type Task = {
  id: string;
  title: string;
  emoji: string;
  tag: Tag;
  steps: Step[];
  list: 'today' | 'someday';
  /** ISO time it was finished; null while open. */
  doneAt: string | null;
  sortOrder: number;
  createdAt: string;
};
export type Thought = { id: string; text: string; createdAt: string; /** Set once made into a task. */ taskId: string | null };
export type PointRow = {
  id: string;
  amount: number;
  reason: 'task' | 'step' | 'focus' | 'start' | 'relax';
  refId: string | null;
  createdAt: string;
  /** Set when a task is undone: its +10 no longer counts. */
  deletedAt: string | null;
};
export type FocusSession = { id: string; taskId: string | null; minutes: number; kind: '25' | '2'; finishedAt: string };
export type MoodKind = 'stressed' | 'okay' | 'better' | 'calm';
export type Mood = { id: string; mood: MoodKind; createdAt: string };
/** A task idea from Mochi. `taskId` is set once you tapped "+ Today". */
export type Idea = { emoji: string; title: string; tag: Tag; taskId?: string | null };
export type ChatMessage = {
  id: string;
  role: 'user' | 'mochi';
  text: string;
  ideas: Idea[];
  createdAt: string;
};

/** Today's wake-up time and energy. Kept on this device; a new day starts empty. */
export type DayLog = { date: string; wake: string | null; energy: Energy | null; /** "Stop for today" after the main task. */ rest?: boolean };

/** One row before and after a change by Mochi or the calendar. Swap the two and you have Undo. */
export type RowChange =
  | { table: 'tasks'; id: string; before: Task | null; after: Task | null }
  | { table: 'calendar_items'; id: string; before: PlanItem | null; after: PlanItem | null }
  | { table: 'day'; id: 'day'; before: DayLog | null; after: DayLog | null };

/** What the focus timer was doing, so stopping it can be undone. */
export type FocusChange =
  | { type: 'start'; minutes: 25 | 2; taskId: string | null }
  | { type: 'stop'; was?: { kind: 25 | 2; taskId: string | null; remainingMs: number; sessionId: string | null } };

/** A line on the list you check before a plan is saved. */
export type DraftItem = {
  key: string;
  on: boolean;
  kind: PlanItem['kind'];
  title: string;
  subject: string;
  date: string | null;
  start: string | null;
  end: string | null;
  /** The date as written on the plan, and what to double-check about it. */
  written: string;
  note: 'missing' | 'unclear' | 'past' | 'weekday' | 'year' | null;
};

/** The card under a Mochi message: what changed (with Undo), a question first, or a plan to check. */
export type MochiCard =
  | { kind: 'changes'; state: 'ask' | 'done' | 'undone' | 'cancelled'; lines: string[]; rows: RowChange[]; focus: FocusChange | null }
  | { kind: 'review'; items: DraftItem[] };

export type NewTask = { title: string; emoji: string; tag: Tag; steps: { title: string; done: boolean }[]; list: 'today' | 'someday' };

/** Synced tables, in upload order. */
export const TABLES = ['profiles', 'tasks', 'steps', 'thoughts', 'focus_sessions', 'points_log', 'moods', 'chat_messages', 'calendar_items'] as const;
export type Table = (typeof TABLES)[number];
/** `${table}:${id}`. The profile row is 'profiles:me' (its id is the user id). */
export type RowKey = `${Table}:${string}`;
export const PROFILE_KEY: RowKey = 'profiles:me';

/** Emoji guessed from words in a task title. */
export function suggestEmoji(title: string) {
  const t = title.toLowerCase();
  if (/\b(revise|revision|study|studying|exam|exams|homework|read)\b/.test(t)) return '📚';
  if (/\b(email|e-mail|mail|call|phone|reply|message)\b/.test(t)) return '✉️';
  if (/\b(clean|tidy|wash|laundry|dishes)\b/.test(t)) return '🧹';
  if (/\bwater\b/.test(t)) return '💧';
  if (/\b(buy|shop|shopping|groceries)\b/.test(t)) return '🛒';
  return '✨';
}

/** 2 or more days since the last open. */
export function isAway(lastOpenAt: string | null, now = new Date()) {
  return lastOpenAt != null && now.getTime() - new Date(lastOpenAt).getTime() >= 2 * 86_400_000;
}

/** A random UUID (v4): the database's id type. Works on phones and in any browser. */
export function newId() {
  const b = getRandomBytes(16);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** Local calendar day, e.g. 2026-12-18. */
export function dayKey(date: Date | string = new Date()) {
  const d = typeof date === 'string' ? new Date(date) : date;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Placeholder id of the "points from before sync" row; it becomes your user id when you log in. */
export const START_POINTS_ID = '00000000-0000-4000-8000-000000000000';

export type NudgeFrequency = 'rarely' | 'a_little' | 'off';
/** How often Mochi may nudge you, and the quiet hours (no nudges), as 'HH:MM'. */
export type NudgeSettings = { frequency: NudgeFrequency; quietStart: string; quietEnd: string };
export const DEFAULT_NUDGES: NudgeSettings = { frequency: 'a_little', quietStart: '22:00', quietEnd: '08:00' };

type Data = {
  name: string;
  /** Mochi already asked your name on this device. */
  nameAsked: boolean;
  guideSeen: boolean;
  nudges: NudgeSettings;
  lastOpenAt: string | null;
  tasks: Task[];
  thoughts: Thought[];
  points: PointRow[];
  sessions: FocusSession[];
  moods: Mood[];
  /** The chat with Mochi, oldest first (last MAX_CHAT kept). */
  chat: ChatMessage[];
  /** Exams, events, study blocks, and the day a task is for. */
  calendar: PlanItem[];
  day: DayLog | null;
  /** Cards under Mochi's messages, by message id. Only on this device. */
  cards: Record<string, MochiCard>;
  /** Your own reminders, what is ticked (key → when) and "in 30 min" (key → until). Only on this device: never synced, never sent to the AI. */
  reminders: Reminder[];
  ticks: Record<string, string>;
  laters: Record<string, number>;
  deadlineReminders: boolean;
  /** Good days kept from before sync (newer ones come from points and focus sessions). */
  oldGoodDays: string[];
  /** False until something is changed on this device. */
  touched: boolean;

  // Sync bookkeeping (see src/data/sync.ts).
  /** Whose account this data belongs to; null = not linked to an account yet. */
  ownerId: string | null;
  /** Changes not uploaded yet: row key → change counter. */
  dirty: Record<string, number>;
  /** Thoughts let go of, waiting to tell the server: row key → when. */
  deleted: Record<string, string>;
  /** Last server time seen per table, to only download what changed. */
  cursors: Partial<Record<Table, string>>;
  /** The photo's path in storage (with a version), as saved in the profile. */
  avatarUrl: string | null;
  /** The photo version this device already has. */
  avatarHave: string | null;
  /** A new photo was picked here and still needs uploading. */
  avatarPending: boolean;
};

/** Worked out from the data above after every change (screens read these). */
type Derived = { score: number; focusMinutes: number; goodDays: string[] };
/** Only for this app launch, never saved. */
type Launch = { /** Today tasks that moved to Someday after time away. */ justMoved: string[] };

/** One row from the server, already in app shape (see sync.ts). */
export type Incoming =
  | { table: 'tasks'; row: Omit<Task, 'steps'>; deleted: boolean }
  | { table: 'steps'; row: Step & { taskId: string; sortOrder: number }; deleted: boolean }
  | { table: 'thoughts'; row: Thought; deleted: boolean }
  | { table: 'focus_sessions'; row: FocusSession; deleted: boolean }
  | { table: 'points_log'; row: PointRow; deleted: boolean }
  | { table: 'moods'; row: Mood; deleted: boolean }
  | { table: 'chat_messages'; row: ChatMessage; deleted: boolean }
  | { table: 'calendar_items'; row: PlanItem; deleted: boolean }
  | { table: 'profiles'; row: { name: string; guideSeen: boolean; avatarUrl: string | null; nudges: NudgeSettings }; deleted: boolean };

type Actions = {
  /** 'full' when the task is for Today and Today already has 5 open tasks. */
  addTask: (input: NewTask) => { ok: true; id: string } | { ok: false; reason: 'empty' | 'full' };
  completeTask: (id: string) => void;
  undoTask: (id: string) => void;
  toggleStep: (taskId: string, stepId: string) => void;
  addFocusMinutes: (minutes: number, session?: { kind: '25' | '2'; taskId: string | null }) => void;
  addThought: (text: string) => boolean;
  letGo: (thoughtId: string) => void;
  linkThought: (thoughtId: string, taskId: string) => void;
  setGuideSeen: () => void;
  setName: (name: string) => void;
  /** Someday → Today. False when Today is full (nothing moves). */
  moveToToday: (id: string) => boolean;
  moveToSomeday: (id: string) => void;
  /** Delete a task for good. Points already earned stay. */
  removeTask: (id: string) => void;
  /** Take out the example tasks that older versions added. The score stays as it is. */
  clearOldDemo: () => void;
  /** "Not now" when Mochi asks your name. */
  skipName: () => void;
  setNudges: (patch: Partial<NudgeSettings>) => void;
  /** A finished breathing pause: +5. */
  addRelaxWin: (minutes: number) => void;
  addMood: (mood: MoodKind) => void;
  /** Add steps to an existing task ("Split it"). */
  addSteps: (taskId: string, titles: string[]) => void;
  /** Add (or replace, same id) a chat message. */
  putChat: (msg: ChatMessage) => void;
  /** "+ Today" on one of Mochi's ideas, or undo it. Returns 'full' when Today was full (it went to Someday). */
  toggleIdea: (messageId: string, index: number) => 'added' | 'someday' | 'removed' | null;
  /** Save changes from Mochi or the calendar. With `undo`, rows that come back are also un-deleted on the server. */
  applyRows: (rows: RowChange[], undo?: boolean) => void;
  putCard: (messageId: string, card: MochiCard) => void;
  saveReminder: (r: Reminder) => void;
  removeReminder: (id: string) => void;
  tickReminder: (key: string, done: boolean) => void;
  laterReminder: (key: string) => void;
  dropCard: (messageId: string) => void;
  /** Take back a focus session that was saved when the timer was stopped by mistake. */
  removeSession: (id: string) => void;
  /** Call once per app open; returns true when it has been 2+ days since the last open. */
  registerOpen: () => boolean;

  // Used by sync.ts.
  /** Link this device's data to an account: everything here gets uploaded. */
  adopt: (userId: string) => void;
  /** Empty the device (log out, or the account already has data and nothing was changed here). */
  resetLocal: (ownerId: string | null) => void;
  applyIncoming: (rows: Incoming[], cursors: Partial<Record<Table, string>>) => void;
  /** Upload finished: forget these changes unless they changed again meanwhile. */
  markUploaded: (sent: Record<string, number>) => void;
  markDirty: (...keys: RowKey[]) => void;
  /** A new photo was picked on this device. */
  photoPicked: () => void;
  /** The photo was uploaded (`url` = its new path) or downloaded. */
  photoSynced: (url: string, uploaded: boolean) => void;
};

export type State = Data & Derived & Launch & Actions;

/** Full 25-minute rounds done on a task. Rounds stopped early give points, but are not a whole pomodoro. */
export const selectPomos = (taskId: string | null) => (s: Pick<Data, 'sessions'>) =>
  taskId ? s.sessions.filter((x) => x.taskId === taskId && x.kind === '25' && x.minutes >= 25).length : 0;

function derive(d: Pick<Data, 'points' | 'sessions' | 'oldGoodDays'>): Derived {
  const days = new Set(d.oldGoodDays);
  let score = 0;
  for (const p of d.points) {
    // A good day stays good, even if that win is later undone.
    if (p.reason !== 'start') days.add(dayKey(p.createdAt));
    if (!p.deletedAt) score += p.amount;
  }
  let focusMinutes = 0;
  for (const s of d.sessions) {
    focusMinutes += s.minutes;
    if (s.minutes > 0) days.add(dayKey(s.finishedAt));
  }
  return { score, focusMinutes, goodDays: [...days].sort() };
}

let counter = 0;
/** Mark rows as changed so sync uploads them. */
function mark(dirty: Record<string, number>, ...keys: RowKey[]) {
  const next = { ...dirty };
  for (const k of keys) next[k] = ++counter;
  return next;
}

const stepRow = (title: string, done = false): Step => {
  const now = new Date().toISOString();
  return { id: newId(), title, done, doneAt: done ? now : null, scored: done, createdAt: now };
};

const EMPTY_SYNC: Pick<Data, 'ownerId' | 'dirty' | 'deleted' | 'cursors' | 'avatarUrl' | 'avatarHave' | 'avatarPending'> = {
  ownerId: null,
  dirty: {},
  deleted: {},
  cursors: {},
  avatarUrl: null,
  avatarHave: null,
  avatarPending: false,
};

function initialData(): Data {
  return {
    name: '',
    nameAsked: false,
    guideSeen: false,
    nudges: DEFAULT_NUDGES,
    lastOpenAt: null,
    thoughts: [],
    sessions: [],
    moods: [],
    chat: [],
    calendar: [],
    day: null,
    cards: {},
    reminders: [],
    ticks: {},
    laters: {},
    deadlineReminders: true,
    tasks: [],
    points: [],
    oldGoodDays: [],
    touched: false,
    ...EMPTY_SYNC,
  };
}

/** Every row of this device's data, as row keys (used when linking to an account). */
function allKeys(d: Data): RowKey[] {
  return [
    PROFILE_KEY,
    ...d.tasks.flatMap((t): RowKey[] => [`tasks:${t.id}`, ...t.steps.map((s): RowKey => `steps:${s.id}`)]),
    ...d.thoughts.map((t): RowKey => `thoughts:${t.id}`),
    ...d.sessions.map((s): RowKey => `focus_sessions:${s.id}`),
    ...d.points.map((p): RowKey => `points_log:${p.id}`),
    ...d.moods.map((m): RowKey => `moods:${m.id}`),
    ...d.chat.map((c): RowKey => `chat_messages:${c.id}`),
    ...d.calendar.map((c): RowKey => `calendar_items:${c.id}`),
  ];
}

export const useStore = create<State>()(
  persist(
    (set, get) => {
      /** Apply a change, mark rows for upload, and refresh score / focus minutes / good days. */
      const change = (fn: (s: State) => Partial<Data>, ...keys: RowKey[]) =>
        set((s) => {
          const patch = fn(s);
          const merged = { ...s, ...patch };
          return {
            ...patch,
            touched: true,
            dirty: mark(s.dirty, ...keys),
            ...derive(merged),
          };
        });
      const point = (amount: number, reason: PointRow['reason'], refId: string | null): PointRow => ({
        id: newId(),
        amount,
        reason,
        refId,
        createdAt: new Date().toISOString(),
        deletedAt: null,
      });

      return {
        ...initialData(),
        ...derive(initialData()),
        justMoved: [],

        addTask: (input) => {
          const title = input.title.trim().slice(0, MAX_TEXT);
          if (!title) return { ok: false, reason: 'empty' };
          if (input.list === 'today' && selectOpenToday(get()).length >= MAX_TODAY) return { ok: false, reason: 'full' };
          const id = newId();
          // Steps ticked while creating the task give no points (scored), so nothing can be farmed.
          const steps = input.steps
            .map((s) => ({ title: s.title.trim().slice(0, MAX_TEXT), done: s.done }))
            .filter((s) => s.title)
            .map((s) => stepRow(s.title, s.done));
          const task: Task = {
            id,
            title,
            emoji: input.emoji,
            tag: input.tag,
            steps,
            list: input.list,
            doneAt: null,
            sortOrder: Date.now(),
            createdAt: new Date().toISOString(),
          };
          change((s) => ({ tasks: [...s.tasks, task] }), `tasks:${id}`, ...steps.map((st): RowKey => `steps:${st.id}`));
          return { ok: true, id };
        },

        completeTask: (id) => {
          const t = get().tasks.find((x) => x.id === id);
          if (!t || t.doneAt) return;
          const p = point(POINTS.task, 'task', id);
          // Its open steps are done too, without step points (scored, so they can't be earned later either).
          const left = t.steps.filter((st) => !st.done);
          const steps = t.steps.map((st) => (st.done ? st : { ...st, done: true, doneAt: p.createdAt, scored: true }));
          change(
            (s) => ({
              tasks: s.tasks.map((x) => (x.id === id ? { ...x, steps, doneAt: p.createdAt } : x)),
              points: [...s.points, p],
            }),
            `tasks:${id}`,
            ...left.map((st): RowKey => `steps:${st.id}`),
            `points_log:${p.id}`,
            PROFILE_KEY,
          );
        },

        undoTask: (id) => {
          const t = get().tasks.find((x) => x.id === id);
          if (!t || !t.doneAt) return;
          // An open task never shows all its steps done: untick the last one.
          const last = t.steps.length > 0 && t.steps.every((st) => st.done) ? t.steps[t.steps.length - 1] : null;
          const steps = last ? t.steps.map((st) => (st.id === last.id ? { ...st, done: false, doneAt: null } : st)) : t.steps;
          // Take back only this task's latest +10. No points row for it: nothing is taken back.
          const p = [...get().points].reverse().find((x) => x.reason === 'task' && x.refId === id && !x.deletedAt);
          const now = new Date().toISOString();
          change(
            (s) => ({
              tasks: s.tasks.map((x) => (x.id === id ? { ...x, steps, doneAt: null } : x)),
              points: p ? s.points.map((x) => (x.id === p.id ? { ...x, deletedAt: now } : x)) : s.points,
            }),
            `tasks:${id}`,
            PROFILE_KEY,
            ...(last ? [`steps:${last.id}` as RowKey] : []),
            ...(p ? [`points_log:${p.id}` as RowKey] : []),
          );
        },

        toggleStep: (taskId, stepId) => {
          const step = get().tasks.find((t) => t.id === taskId)?.steps.find((st) => st.id === stepId);
          if (!step) return;
          // +2 only the first time a step is ticked (also if it was ticked on another device).
          const alreadyScored = step.scored || get().points.some((p) => p.reason === 'step' && p.refId === stepId);
          const p = !step.done && !alreadyScored ? point(POINTS.step, 'step', stepId) : null;
          const now = new Date().toISOString();
          change(
            (s) => ({
              tasks: s.tasks.map((t) =>
                t.id === taskId
                  ? {
                      ...t,
                      steps: t.steps.map((st) =>
                        st.id === stepId ? { ...st, done: !st.done, doneAt: st.done ? null : now, scored: true } : st,
                      ),
                    }
                  : t,
              ),
              points: p ? [...s.points, p] : s.points,
            }),
            `steps:${stepId}`,
            ...(p ? [`points_log:${p.id}` as RowKey, PROFILE_KEY] : []),
          );
        },

        addFocusMinutes: (minutes, session) => {
          if (minutes <= 0) return;
          const m = Math.min(Math.round(minutes), 1440);
          const s: FocusSession = {
            id: newId(),
            taskId: session?.taskId ?? null,
            minutes: m,
            kind: session?.kind ?? '25',
            finishedAt: new Date().toISOString(),
          };
          const p = point(m * POINTS.focusMinute, 'focus', s.id);
          change(
            (st) => ({ sessions: [...st.sessions, s], points: [...st.points, p] }),
            `focus_sessions:${s.id}`,
            `points_log:${p.id}`,
            PROFILE_KEY,
          );
        },

        addThought: (raw) => {
          const text = raw.trim().slice(0, MAX_TEXT);
          if (!text) return false;
          const t: Thought = { id: newId(), text, createdAt: new Date().toISOString(), taskId: null };
          change((s) => ({ thoughts: [t, ...s.thoughts] }), `thoughts:${t.id}`);
          return true;
        },
        letGo: (thoughtId) => {
          const key: RowKey = `thoughts:${thoughtId}`;
          change((s) => ({ thoughts: s.thoughts.filter((t) => t.id !== thoughtId) }), key);
          set((s) => ({ deleted: { ...s.deleted, [key]: new Date().toISOString() } }));
        },
        linkThought: (thoughtId, taskId) =>
          change((s) => ({ thoughts: s.thoughts.map((t) => (t.id === thoughtId ? { ...t, taskId } : t)) }), `thoughts:${thoughtId}`),

        setGuideSeen: () => change(() => ({ guideSeen: true }), PROFILE_KEY),
        setNudges: (patch) => change((s) => ({ nudges: { ...s.nudges, ...patch } }), PROFILE_KEY),
        setName: (raw) => {
          const name = raw.trim().slice(0, 60);
          if (name) change(() => ({ name, nameAsked: true }), PROFILE_KEY);
        },
        skipName: () => set({ nameAsked: true }),

        moveToToday: (id) => {
          if (selectOpenToday(get()).length >= MAX_TODAY) return false;
          // It goes to the end of Today.
          const sortOrder = Date.now();
          change((s) => ({
            tasks: s.tasks.map((t) => (t.id === id ? { ...t, list: 'today' as const, sortOrder } : t)).sort((a, b) => a.sortOrder - b.sortOrder),
          }), `tasks:${id}`);
          return true;
        },
        moveToSomeday: (id) =>
          change((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? { ...t, list: 'someday' as const } : t)) }), `tasks:${id}`),

        removeTask: (id) => {
          // Its place on the calendar goes too.
          const linked = get().calendar.filter((c) => c.taskId === id).map((c) => c.id);
          const keys: RowKey[] = [`tasks:${id}`, ...linked.map((c): RowKey => `calendar_items:${c}`)];
          const now = new Date().toISOString();
          change(
            (s) => ({
              tasks: s.tasks.filter((t) => t.id !== id),
              calendar: s.calendar.filter((c) => !linked.includes(c.id)),
              deleted: { ...s.deleted, ...Object.fromEntries(keys.map((k) => [k, now])) },
            }),
            ...keys,
          );
        },
        clearOldDemo: () => {
          const taskIds = findOldDemo(get().tasks);
          if (taskIds.length === 0) return;
          const now = new Date().toISOString();
          set((s) => {
            const keys = taskIds.map((id): RowKey => `tasks:${id}`);
            return {
              tasks: s.tasks.filter((t) => !taskIds.includes(t.id)),
              deleted: { ...s.deleted, ...Object.fromEntries(keys.map((k) => [k, now])) },
              dirty: mark(s.dirty, ...keys),
            };
          });
        },

        addRelaxWin: (minutes) => {
          const p = point(POINTS.relax, 'relax', null);
          void minutes;
          change((s) => ({ points: [...s.points, p] }), `points_log:${p.id}`, PROFILE_KEY);
        },
        addMood: (mood) => {
          const m: Mood = { id: newId(), mood, createdAt: new Date().toISOString() };
          change((s) => ({ moods: [...s.moods, m] }), `moods:${m.id}`);
        },
        addSteps: (taskId, titles) => {
          const steps = titles.map((t) => t.trim().slice(0, MAX_TEXT)).filter(Boolean).map((t) => stepRow(t));
          if (!steps.length) return;
          change(
            (s) => ({ tasks: s.tasks.map((t) => (t.id === taskId ? { ...t, steps: [...t.steps, ...steps] } : t)) }),
            ...steps.map((st): RowKey => `steps:${st.id}`),
          );
        },
        putChat: (msg) =>
          change((s) => {
            const exists = s.chat.some((c) => c.id === msg.id);
            const chat = exists ? s.chat.map((c) => (c.id === msg.id ? msg : c)) : [...s.chat, msg];
            return { chat: chat.slice(-MAX_CHAT) };
          }, `chat_messages:${msg.id}`),
        toggleIdea: (messageId, index) => {
          const msg = get().chat.find((c) => c.id === messageId);
          const idea = msg?.ideas[index];
          if (!msg || !idea) return null;
          let result: 'added' | 'someday' | 'removed';
          let taskId: string | null = null;
          if (idea.taskId) {
            // Undo: remove the task again (only if it is still open and untouched).
            const t = get().tasks.find((x) => x.id === idea.taskId);
            if (t && !t.doneAt) {
              change((s) => ({ tasks: s.tasks.filter((x) => x.id !== t.id) }), `tasks:${t.id}`);
              set((s) => ({ deleted: { ...s.deleted, [`tasks:${t.id}`]: new Date().toISOString() } }));
            }
            result = 'removed';
          } else {
            const full = selectOpenToday(get()).length >= MAX_TODAY;
            const r = get().addTask({ title: idea.title, emoji: idea.emoji, tag: idea.tag, steps: [], list: full ? 'someday' : 'today' });
            if (!r.ok) return null;
            taskId = r.id;
            result = full ? 'someday' : 'added';
          }
          const ideas = msg.ideas.map((x, i) => (i === index ? { ...x, taskId } : x));
          get().putChat({ ...msg, ideas });
          return result;
        },

        applyRows: (rows, undo = false) => {
          const now = new Date().toISOString();
          const before = get();
          const keys: RowKey[] = [];
          const deleted = { ...before.deleted };
          let { tasks, calendar, day, points } = before;
          let pointsChanged = false;
          const gone = (key: RowKey) => {
            keys.push(key);
            deleted[key] = now;
          };
          // '' = "not deleted after all": sync.ts takes the delete mark off on the server.
          const kept = (key: RowKey, wasGone: boolean) => {
            keys.push(key);
            if (undo && wasGone) deleted[key] = '';
            else delete deleted[key];
          };
          for (const r of rows) {
            if (r.table === 'day') {
              day = r.after;
            } else if (r.table === 'calendar_items') {
              const had = calendar.some((c) => c.id === r.id);
              calendar = calendar.filter((c) => c.id !== r.id);
              if (r.after) {
                calendar = [...calendar, r.after];
                kept(`calendar_items:${r.id}`, !had);
              } else if (had) gone(`calendar_items:${r.id}`);
            } else {
              const old = tasks.find((t) => t.id === r.id);
              tasks = tasks.filter((t) => t.id !== r.id);
              if (r.after) {
                const next = r.after;
                tasks = [...tasks, next];
                kept(`tasks:${r.id}`, !old);
                for (const st of next.steps) {
                  const same = old?.steps.find((o) => o.id === st.id);
                  if (!same || same.title !== st.title || same.done !== st.done) kept(`steps:${st.id}`, !same);
                }
                for (const st of old?.steps ?? []) if (!next.steps.some((n) => n.id === st.id)) gone(`steps:${st.id}`);
                // Same points as ticking the task yourself, and as undoing it.
                if (old && !old.doneAt && next.doneAt) {
                  const p = { ...point(POINTS.task, 'task', r.id), createdAt: next.doneAt };
                  points = [...points, p];
                  keys.push(`points_log:${p.id}`);
                  pointsChanged = true;
                } else if (old?.doneAt && !next.doneAt) {
                  const p = [...points].reverse().find((x) => x.reason === 'task' && x.refId === r.id && !x.deletedAt);
                  if (p) {
                    points = points.map((x) => (x.id === p.id ? { ...x, deletedAt: now } : x));
                    keys.push(`points_log:${p.id}`);
                    pointsChanged = true;
                  }
                }
              } else if (old) gone(`tasks:${r.id}`);
            }
          }
          tasks = [...tasks].sort((a, b) => a.sortOrder - b.sortOrder);
          change(() => ({ tasks, calendar, day, points, deleted }), ...keys, ...(pointsChanged ? [PROFILE_KEY] : []));
        },
        putCard: (messageId, card) =>
          set((s) => {
            // Newest last; keep only the newest cards. The chat itself keeps its words.
            const others = Object.entries(s.cards).filter(([id]) => id !== messageId);
            return { cards: Object.fromEntries([...others, [messageId, card]].slice(-MAX_CARDS)) };
          }),
        saveReminder: (r) => set((s) => ({ reminders: s.reminders.some((x) => x.id === r.id) ? s.reminders.map((x) => (x.id === r.id ? r : x)) : [...s.reminders, r] })),
        removeReminder: (id) => {
          const keep = <T>(o: Record<string, T>) => Object.fromEntries(Object.entries(o).filter(([k]) => !k.startsWith(`${id}|`)));
          set((s) => ({ reminders: s.reminders.filter((x) => x.id !== id), ticks: keep(s.ticks), laters: keep(s.laters) }));
        },
        tickReminder: (key, done) =>
          set((s) => {
            // Only the last 60 days are kept.
            const from = new Date(Date.now() - 60 * 86_400_000).toISOString();
            const ticks = Object.fromEntries(Object.entries(s.ticks).filter(([k, at]) => k !== key && at > from));
            if (done) ticks[key] = new Date().toISOString();
            const laters = Object.fromEntries(Object.entries(s.laters).filter(([k, until]) => k !== key && until > Date.now()));
            return { ticks, laters };
          }),
        laterReminder: (key) => set((s) => ({ laters: { ...s.laters, [key]: Date.now() + 30 * 60_000 } })),
        dropCard: (messageId) => set((s) => ({ cards: Object.fromEntries(Object.entries(s.cards).filter(([id]) => id !== messageId)) })),
        removeSession: (id) => {
          const key: RowKey = `focus_sessions:${id}`;
          const now = new Date().toISOString();
          const p = get().points.find((x) => x.reason === 'focus' && x.refId === id && !x.deletedAt);
          change(
            (s) => ({
              sessions: s.sessions.filter((x) => x.id !== id),
              points: s.points.map((x) => (p && x.id === p.id ? { ...x, deletedAt: now } : x)),
              deleted: { ...s.deleted, [key]: now },
            }),
            key,
            ...(p ? [`points_log:${p.id}` as RowKey, PROFILE_KEY] : []),
          );
        },

        registerOpen: () => {
          const now = new Date();
          const today = dayKey(now);
          const newDay = !get().lastOpenAt || dayKey(get().lastOpenAt!) !== today;
          const away = isAway(get().lastOpenAt, now);
          // After time away, old open Today tasks quietly move to Someday.
          const moved = away ? get().tasks.filter((t) => t.list === 'today' && !t.doneAt) : [];
          // First open of the day: tasks planned for today come to Today, as long as there is room.
          if (newDay) {
            const due = new Set(get().calendar.filter((c) => (c.kind === 'task' || c.kind === 'main') && c.date === today).map((c) => c.taskId));
            const room = MAX_TODAY - (away ? 0 : selectOpenToday(get()).length);
            const come = get().tasks.filter((t) => !t.doneAt && t.list === 'someday' && due.has(t.id)).slice(0, Math.max(0, room));
            if (come.length) {
              change(
                (s) => ({ tasks: s.tasks.map((t) => (come.some((c) => c.id === t.id) ? { ...t, list: 'today' as const } : t)) }),
                ...come.map((t): RowKey => `tasks:${t.id}`),
              );
            }
          }
          set((s) => ({
            lastOpenAt: now.toISOString(),
            justMoved: moved.map((t) => t.id),
            tasks: moved.length ? s.tasks.map((t) => (moved.includes(t) ? { ...t, list: 'someday' as const } : t)) : s.tasks,
            dirty: mark(s.dirty, ...moved.map((t): RowKey => `tasks:${t.id}`)),
          }));
          return away;
        },

        adopt: (userId) =>
          set((s) => {
            // The "points from before sync" row takes the user id, so two devices can never count it twice.
            const points = s.points.map((p) => (p.id === START_POINTS_ID ? { ...p, id: userId } : p));
            const next = { ...s, points };
            const hasPhoto = useProfile.getState().photo != null;
            return {
              points,
              ownerId: userId,
              cursors: {},
              avatarPending: s.avatarPending || hasPhoto,
              dirty: mark(s.dirty, ...allKeys(next)),
            };
          }),

        resetLocal: (ownerId) => {
          useProfile.getState().setPhoto(null);
          set((s) => {
            const empty: Data = {
              ...initialData(),
              guideSeen: s.guideSeen, // this device has already seen the guide
              lastOpenAt: s.lastOpenAt,
              ownerId,
            };
            return { ...empty, ...derive(empty) };
          });
        },

        applyIncoming: (rows, cursors) =>
          set((s) => {
            let { tasks, thoughts, points, sessions, moods, chat, calendar, name, nameAsked, guideSeen, avatarUrl, nudges } = s;
            const isDirty = (key: string) => key in s.dirty;
            for (const inc of rows) {
              const key = `${inc.table}:${inc.table === 'profiles' ? 'me' : inc.row.id}`;
              // A change made here that is not uploaded yet wins; it is sent next.
              if (isDirty(key)) continue;
              switch (inc.table) {
                case 'tasks': {
                  const r = inc.row;
                  if (inc.deleted) tasks = tasks.filter((t) => t.id !== r.id);
                  else {
                    const old = tasks.find((t) => t.id === r.id);
                    tasks = old ? tasks.map((t) => (t.id === r.id ? { ...r, steps: t.steps } : t)) : [...tasks, { ...r, steps: [] }];
                  }
                  break;
                }
                case 'steps': {
                  const { taskId, sortOrder: _order, ...r } = inc.row;
                  tasks = tasks.map((t) => {
                    if (t.id !== taskId) return t;
                    if (inc.deleted) return { ...t, steps: t.steps.filter((st) => st.id !== r.id) };
                    const old = t.steps.find((st) => st.id === r.id);
                    const step = { ...r, scored: (old?.scored ?? false) || r.done || r.scored };
                    const steps = old ? t.steps.map((st) => (st.id === r.id ? step : st)) : [...t.steps, step];
                    return { ...t, steps: steps.sort((a, b) => a.createdAt.localeCompare(b.createdAt)) };
                  });
                  break;
                }
                case 'thoughts': {
                  const r = inc.row;
                  thoughts = thoughts.filter((t) => t.id !== r.id);
                  if (!inc.deleted) thoughts = [...thoughts, r].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
                  break;
                }
                case 'focus_sessions': {
                  const r = inc.row;
                  sessions = sessions.filter((x) => x.id !== r.id);
                  if (!inc.deleted) sessions = [...sessions, r];
                  break;
                }
                case 'points_log': {
                  const r = inc.row;
                  points = [...points.filter((x) => x.id !== r.id), r];
                  break;
                }
                case 'moods': {
                  const r = inc.row;
                  moods = moods.filter((x) => x.id !== r.id);
                  if (!inc.deleted) moods = [...moods, r].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
                  break;
                }
                case 'chat_messages': {
                  const r = inc.row;
                  chat = chat.filter((x) => x.id !== r.id);
                  if (!inc.deleted) chat = [...chat, r].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).slice(-MAX_CHAT);
                  break;
                }
                case 'calendar_items': {
                  const r = inc.row;
                  calendar = calendar.filter((x) => x.id !== r.id);
                  if (!inc.deleted) calendar = [...calendar, r];
                  break;
                }
                case 'profiles': {
                  // A name saved in your account is your real one (even "Manel", the old example name).
                  if (inc.row.name) {
                    name = inc.row.name;
                    nameAsked = true;
                  }
                  guideSeen = guideSeen || inc.row.guideSeen;
                  avatarUrl = inc.row.avatarUrl ?? avatarUrl;
                  nudges = inc.row.nudges;
                  break;
                }
              }
            }
            tasks = [...tasks].sort((a, b) => a.sortOrder - b.sortOrder);
            const next = { tasks, thoughts, points, sessions, moods, chat, calendar, name, nameAsked, guideSeen, avatarUrl, nudges, cursors: { ...s.cursors, ...cursors } };
            return { ...next, ...derive({ ...s, ...next }) };
          }),

        markUploaded: (sent) =>
          set((s) => {
            const dirty = { ...s.dirty };
            const deleted = { ...s.deleted };
            for (const [k, n] of Object.entries(sent)) {
              if (dirty[k] === n) {
                delete dirty[k];
                delete deleted[k];
              }
            }
            return { dirty, deleted };
          }),

        markDirty: (...keys) => set((s) => ({ dirty: mark(s.dirty, ...keys) })),
        photoPicked: () => set({ avatarPending: true, touched: true }),
        photoSynced: (url, uploaded) =>
          set((s) =>
            uploaded
              ? { avatarUrl: url, avatarHave: url, avatarPending: false, dirty: mark(s.dirty, PROFILE_KEY) }
              : { avatarHave: url },
          ),
      };
    },
    {
      name: 'adhd-planner/store',
      version: 2,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s): Data => ({
        name: s.name,
        nameAsked: s.nameAsked,
        guideSeen: s.guideSeen,
        nudges: s.nudges,
        lastOpenAt: s.lastOpenAt,
        tasks: s.tasks,
        thoughts: s.thoughts,
        points: s.points,
        sessions: s.sessions,
        moods: s.moods,
        chat: s.chat,
        calendar: s.calendar,
        day: s.day,
        cards: s.cards,
        reminders: s.reminders,
        ticks: s.ticks,
        laters: s.laters,
        deadlineReminders: s.deadlineReminders,
        oldGoodDays: s.oldGoodDays,
        touched: s.touched,
        ownerId: s.ownerId,
        dirty: s.dirty,
        deleted: s.deleted,
        cursors: s.cursors,
        avatarUrl: s.avatarUrl,
        avatarHave: s.avatarHave,
        avatarPending: s.avatarPending,
      }),
      migrate: (old, version) => (version < 2 ? migrateFromPhase1(old as Phase1Data) : (old as Data)),
      // Score, focus minutes and good days are worked out again from the saved data.
      merge: (saved, current) => {
        const data = { ...current, ...(saved as Partial<Data>) };
        return { ...data, ...derive(data) };
      },
    },
  ),
);

/** Phase 1 saved data (store version 1). */
type Phase1Data = {
  name: string;
  score: number;
  focusMinutes: number;
  goodDays: string[];
  guideSeen: boolean;
  lastOpenAt: string | null;
  tasks: { id: string; title: string; emoji: string; tag: Tag; list: 'today' | 'someday'; doneAt: string | null; createdAt: string; steps: { id: string; title: string; done: boolean; scored: boolean }[] }[];
  thoughts: Thought[];
};

/** Keep everything from Phase 1: new database ids, and the score becomes one "start" points row. */
function migrateFromPhase1(old: Phase1Data): Data {
  const ids = new Map<string, string>();
  const idFor = (oldId: string) => {
    if (!ids.has(oldId)) ids.set(oldId, newId());
    return ids.get(oldId)!;
  };
  const now = new Date().toISOString();
  const tasks: Task[] = (old.tasks ?? []).map((t, i) => ({
    id: idFor(t.id),
    title: t.title,
    emoji: t.emoji,
    tag: t.tag,
    list: t.list,
    doneAt: t.doneAt,
    sortOrder: (Date.parse(t.createdAt) || Date.now()) + i,
    createdAt: t.createdAt,
    steps: t.steps.map((st) => ({
      id: idFor(st.id),
      title: st.title,
      done: st.done,
      doneAt: st.done ? now : null,
      scored: st.scored || st.done,
      createdAt: t.createdAt,
    })),
  }));
  const thoughts = (old.thoughts ?? []).map((t) => ({ ...t, id: idFor(t.id), taskId: t.taskId ? idFor(t.taskId) : null }));
  const points: PointRow[] =
    old.score > 0 ? [{ id: START_POINTS_ID, amount: old.score, reason: 'start', refId: null, createdAt: now, deletedAt: null }] : [];
  // Focus minutes so far become one session (points for them are already in the start row).
  const sessions: FocusSession[] = [];
  for (let left = old.focusMinutes ?? 0; left > 0; left -= 1440) {
    sessions.push({ id: newId(), taskId: null, minutes: Math.min(left, 1440), kind: '25', finishedAt: now });
  }
  return {
    name: old.name || '',
    nameAsked: false,
    guideSeen: old.guideSeen,
    nudges: DEFAULT_NUDGES,
    lastOpenAt: old.lastOpenAt,
    tasks,
    thoughts,
    points,
    sessions,
    moods: [],
    chat: [],
    calendar: [],
    day: null,
    cards: {},
    reminders: [],
    ticks: {},
    laters: {},
    deadlineReminders: true,
    oldGoodDays: old.goodDays ?? [],
    touched: true,
    ...EMPTY_SYNC,
  };
}

/** Older versions saved this name for everyone, so it only counts once the person has typed it. */
const OLD_DEFAULT_NAME = 'Manel';
/** Your name, or '' when the app does not know it yet. */
export const selectName = (s: Pick<State, 'name' | 'nameAsked'>) => (s.name === OLD_DEFAULT_NAME && !s.nameAsked ? '' : s.name);

type TaskData = Pick<State, 'tasks'>;
export const selectSomeday = (s: TaskData) => s.tasks.filter((t) => t.list === 'someday' && !t.doneAt);
export const selectOpenToday = (s: TaskData) => s.tasks.filter((t) => t.list === 'today' && !t.doneAt);
export const selectDoneToday = (s: TaskData) => s.tasks.filter((t) => t.doneAt && dayKey(t.doneAt) === dayKey());

/** Today's wake-up time and energy (yesterday's never counts). */
export const selectDay = (s: Pick<State, 'day'>): DayLog => (s.day?.date === dayKey() ? s.day : { date: dayKey(), wake: null, energy: null });

/** The profile photo (a data URI), kept apart so the big image is not rewritten on every task change. */
type Profile = { photo: string | null; setPhoto: (photo: string | null) => void };
export const useProfile = create<Profile>()(
  persist((set) => ({ photo: null, setPhoto: (photo) => set({ photo }) }), {
    name: 'adhd-planner/profile',
    storage: createJSONStorage(() => AsyncStorage),
    partialize: ({ photo }) => ({ photo }),
  }),
);

/** True once saved data has been loaded. */
export function useStoreHydrated() {
  const store = useSyncExternalStore(useStore.persist.onFinishHydration, useStore.persist.hasHydrated);
  const profile = useSyncExternalStore(useProfile.persist.onFinishHydration, useProfile.persist.hasHydrated);
  return store && profile;
}
