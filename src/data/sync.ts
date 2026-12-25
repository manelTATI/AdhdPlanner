// Sync between your devices through Supabase. The app always reads and writes the local store
// (src/data/store.ts) first; this file works in the background:
//  1. upload: every changed row (marked in `dirty`) is sent to Supabase,
//  2. download: rows changed on your other devices since last time are merged in,
//  3. live: Supabase Realtime pings us when another device changes something, so it shows within seconds.
// Offline? Changes wait on the device and go out as soon as the network is back.
// Supabase's row-level security makes sure each person can only ever read and write their own rows.
import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';
import { create } from 'zustand';

import { supabase } from '@/lib/supabase';

import {
  levelFor,
  PROFILE_KEY,
  TABLES,
  useProfile,
  useStore,
  type ChatMessage,
  type Incoming,
  type State,
  type Table,
} from './store';

export type SyncStatus = 'local' | 'syncing' | 'synced' | 'offline';
/** For the little cloud on Me: local = not logged in, offline = saved on this device for now. */
/** `pulled`: the account's data has come down at least once since logging in (or it failed, e.g. offline). */
export const useSyncStatus = create<{ status: SyncStatus; pulled: boolean }>(() => ({ status: 'local', pulled: false }));
const setStatus = (status: SyncStatus) => useSyncStatus.setState({ status });

// Postgres errors that will never work on a retry (bad data, broken rule, not allowed).
// Those rows are skipped so one bad row cannot block everything else.
const FATAL = [/^22...$/, /^23...$/, /^42501$/, /^PGRST204$/];
const isFatal = (e: unknown) =>
  typeof e === 'object' && e != null && 'code' in e && FATAL.some((re) => re.test(String((e as { code: unknown }).code)));

const PAGE = 500;

// A table that does not exist on the server yet (backend/supabase/phase3.sql not run): skip it
// for now and keep its changes on the device, instead of stopping the whole sync.
const isMissingTable = (e: unknown) =>
  typeof e === 'object' && e != null && 'code' in e && ['42P01', 'PGRST205'].includes(String((e as { code: unknown }).code));

let userId: string | null = null;
let channel: RealtimeChannel | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let poll: ReturnType<typeof setInterval> | null = null;
let stops: (() => void)[] = [];
let running: Promise<void> | null = null;
let again = false;
let failures = 0;
let lastProfileScore: number | null = null;
/** Changes whose table is not on the server yet: they stay safe on this device. */
let blocked = 0;

/** Start syncing for this logged-in user (safe to call again with the same user). */
export function startSync(uid: string) {
  const sb = supabase;
  if (!sb || userId === uid) return;
  stopSync();
  userId = uid;
  failures = 0;

  // Upload soon after every local change.
  stops.push(
    useStore.subscribe((s, prev) => {
      if ((s.dirty !== prev.dirty && Object.keys(s.dirty).length > 0) || (s.avatarPending && !prev.avatarPending)) {
        schedule(400);
      }
    }),
  );
  // Catch up whenever the app comes back to the screen.
  const sub = AppState.addEventListener('change', (state) => {
    if (state === 'active') schedule(0);
  });
  stops.push(() => sub.remove());
  // A slow safety net in case a live ping is missed.
  poll = setInterval(() => schedule(0), 60_000);

  // Live pings from your other devices.
  channel = sb.channel(`sync-${uid}`);
  // Not calendar_items: on a server without that table yet, asking for it would stop the pings for all the others.
  // The calendar still comes with every normal sync.
  for (const table of TABLES.filter((t) => t !== 'calendar_items')) {
    channel.on('postgres_changes', { event: '*', schema: 'public', table, filter: `user_id=eq.${uid}` }, () => schedule(250));
  }
  channel.subscribe((status) => {
    if (status === 'SUBSCRIBED') schedule(0);
  });

  schedule(0);
}

export function stopSync() {
  userId = null;
  if (timer) clearTimeout(timer);
  if (poll) clearInterval(poll);
  timer = poll = null;
  stops.forEach((stop) => stop());
  stops = [];
  if (channel) supabase?.removeChannel(channel);
  channel = null;
  useSyncStatus.setState({ status: 'local', pulled: false });
}

/** Sync now and wait for it (used before logging out). Resolves false if it could not finish. */
export async function syncNow(timeoutMs = 6000): Promise<boolean> {
  if (!userId) return false;
  const done = run().then(() => useSyncStatus.getState().status === 'synced');
  const timeout = new Promise<boolean>((resolve) => setTimeout(() => resolve(false), timeoutMs));
  return Promise.race([done, timeout]);
}

function schedule(ms: number) {
  if (!userId) return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void run();
  }, ms);
}

/** One full pass: link this device's data to the account, upload, download, photo. */
function run(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    const sb = supabase;
    const uid = userId;
    if (!sb || !uid) return;
    setStatus('syncing');
    try {
      await link(sb, uid);
      await syncPhoto(sb, uid); // a new photo from here goes up first, so the profile row points at it
      await upload(sb, uid);
      await download(sb, uid);
      if (userId === uid) useSyncStatus.setState({ pulled: true });
      if (userId === uid) useStore.getState().clearOldDemo(); // examples saved by older versions
      await syncPhoto(sb, uid); // a new photo from another device comes down
      if (userId !== uid) return; // logged out meanwhile
      // Keep the profile's points/level in step with the points log.
      const { score } = useStore.getState();
      if (lastProfileScore !== null && score !== lastProfileScore) useStore.getState().markDirty(PROFILE_KEY);
      failures = 0;
      const waiting = Object.keys(useStore.getState().dirty).length;
      const pending = waiting > blocked; // don't retry non-stop for a table that isn't there
      setStatus(pending ? 'syncing' : waiting ? 'offline' : 'synced');
      if (pending) again = true;
    } catch (e) {
      // Offline or a hiccup: everything is saved on this device. Try again a bit later.
      if (__DEV__) console.log('[sync] will retry:', e instanceof Error ? e.message : e);
      failures++;
      useSyncStatus.setState({ status: 'offline', pulled: true }); // don't keep anyone waiting: their data is on this device
      schedule(Math.min(60_000, 3000 * 2 ** Math.min(failures, 5)));
    }
  })().finally(() => {
    running = null;
    if (again && userId) {
      again = false;
      schedule(200);
    }
  });
  return running;
}

/** First sync on this device for this account. */
async function link(sb: SupabaseClient, uid: string) {
  const s = useStore.getState();
  if (s.ownerId === uid) return;
  // Data of someone else (should not happen, logging out empties the device): start clean.
  if (s.ownerId) s.resetLocal(null);
  const { data, error } = await sb.from('profiles').select('id').eq('id', uid).maybeSingle();
  if (error) throw error;
  const st = useStore.getState();
  if (data && !st.touched) {
    // The account already has your data, and nothing was changed on this device: use the account's.
    st.resetLocal(uid);
  } else {
    // Copy everything on this device into the account, so nothing is lost.
    st.adopt(uid);
  }
}

// ---- Upload --------------------------------------------------------------------------

type Row = Record<string, unknown>;

/** The database row for one changed item, or null if it no longer exists here. */
function rowFor(s: State, uid: string, table: Table, id: string): Row | null {
  const base = { id, user_id: uid };
  switch (table) {
    case 'profiles': {
      const { level } = levelFor(s.score);
      return {
        id: uid,
        user_id: uid,
        name: s.name,
        avatar_url: s.avatarUrl,
        points: s.score,
        level,
        seen_welcome_guide: s.guideSeen,
        nudge_frequency: s.nudges.frequency,
        quiet_start: s.nudges.quietStart,
        quiet_end: s.nudges.quietEnd,
      };
    }
    case 'tasks': {
      const t = s.tasks.find((x) => x.id === id);
      if (!t) return null;
      return {
        ...base,
        title: t.title,
        emoji: t.emoji,
        tag: t.tag,
        list: t.list,
        done_at: t.doneAt,
        sort_order: t.sortOrder,
        created_at: t.createdAt,
      };
    }
    case 'steps': {
      for (const t of s.tasks) {
        const i = t.steps.findIndex((x) => x.id === id);
        if (i < 0) continue;
        const st = t.steps[i];
        return { ...base, task_id: t.id, text: st.title, done_at: st.done ? (st.doneAt ?? new Date().toISOString()) : null, sort_order: i, created_at: st.createdAt };
      }
      return null;
    }
    case 'thoughts': {
      const t = s.thoughts.find((x) => x.id === id);
      return t ? { ...base, text: t.text, task_id: t.taskId, created_at: t.createdAt } : null;
    }
    case 'focus_sessions': {
      const f = s.sessions.find((x) => x.id === id);
      return f ? { ...base, task_id: f.taskId, minutes: f.minutes, kind: f.kind, finished_at: f.finishedAt } : null;
    }
    case 'points_log': {
      const p = s.points.find((x) => x.id === id);
      return p
        ? { ...base, amount: p.amount, reason: p.reason, ref_id: p.refId, created_at: p.createdAt, deleted_at: p.deletedAt }
        : null;
    }
    case 'moods': {
      const m = s.moods.find((x) => x.id === id);
      return m ? { ...base, mood: m.mood, created_at: m.createdAt } : null;
    }
    case 'chat_messages': {
      const c = s.chat.find((x) => x.id === id);
      return c ? { ...base, role: c.role, text: c.text.slice(0, 2000), ideas: c.ideas, created_at: c.createdAt } : null;
    }
    case 'calendar_items': {
      const c = s.calendar.find((x) => x.id === id);
      return c
        ? {
            ...base,
            kind: c.kind,
            title: c.title,
            subject: c.subject,
            color: c.color,
            date: c.date,
            start_time: c.start,
            end_time: c.end,
            task_id: c.taskId,
            done_at: c.doneAt,
            created_at: c.createdAt,
          }
        : null;
    }
  }
}

async function upload(sb: SupabaseClient, uid: string) {
  blocked = 0;
  const s = useStore.getState();
  const sent = { ...s.dirty };
  const keys = Object.keys(sent);
  if (keys.length === 0) return;

  const rows = new Map<Table, Row[]>();
  const removals = new Map<Table, { id: string; at: string }[]>();
  const comebacks = new Map<Table, string[]>(); // deleted, then brought back with Undo
  for (const key of keys) {
    const cut = key.indexOf(':');
    const table = key.slice(0, cut) as Table;
    const id = key.slice(cut + 1);
    if (!TABLES.includes(table)) continue;
    const row = rowFor(s, uid, table, id);
    if (row) {
      rows.set(table, [...(rows.get(table) ?? []), row]);
      if (s.deleted[key] === '') comebacks.set(table, [...(comebacks.get(table) ?? []), id]);
    }
    else if (s.deleted[key]) removals.set(table, [...(removals.get(table) ?? []), { id, at: s.deleted[key] }]);
  }

  for (const table of TABLES) {
    const list = rows.get(table) ?? [];
    try {
      for (let i = 0; i < list.length; i += PAGE) await upsert(sb, table, list.slice(i, i + PAGE));
    } catch (e) {
      if (!isMissingTable(e)) throw e;
      for (const key of keys) {
        if (!key.startsWith(`${table}:`)) continue;
        delete sent[key]; // keep them for later
        blocked++;
      }
      continue;
    }
    const back = comebacks.get(table) ?? [];
    for (let i = 0; i < back.length; i += 50) {
      const { error } = await sb.from(table).update({ deleted_at: null }).in('id', back.slice(i, i + 50));
      if (error && !isFatal(error)) throw error;
    }
    // Deletes are kept as a "deleted_at" mark, so your other devices hear about them too.
    for (const r of removals.get(table) ?? []) {
      const { error } = await sb.from(table).update({ deleted_at: r.at }).eq('id', r.id);
      if (error && isMissingTable(error)) {
        delete sent[`${table}:${r.id}`];
        blocked++;
      } else if (error && !isFatal(error)) throw error;
    }
  }
  if (rows.has('profiles')) lastProfileScore = s.score;
  // Nothing went up (its table isn't there yet): leave the list alone, or this would start another sync right away.
  if (Object.keys(sent).length > 0) useStore.getState().markUploaded(sent);
}

async function upsert(sb: SupabaseClient, table: Table, rows: Row[]) {
  if (rows.length === 0) return;
  const { error } = await sb.from(table).upsert(rows);
  if (!error) return;
  if (!isFatal(error)) throw error;
  // One bad row: send them one by one and skip only the ones the server refuses.
  for (const row of rows) {
    const res = await sb.from(table).upsert(row);
    if (res.error && !isFatal(res.error)) throw res.error;
    if (res.error && __DEV__) console.warn(`[sync] server refused a ${table} row, skipping it:`, res.error.message);
  }
}

// ---- Download ------------------------------------------------------------------------

type DbRow = Record<string, unknown> & { id: string; updated_at: string; deleted_at?: string | null };
const str = (v: unknown) => (v == null ? null : String(v));

function toIncoming(table: Table, r: DbRow): Incoming {
  const deleted = r.deleted_at != null;
  switch (table) {
    case 'tasks':
      return {
        table,
        deleted,
        row: {
          id: r.id,
          title: String(r.title),
          emoji: String(r.emoji),
          tag: r.tag as 'study',
          list: r.list as 'today',
          doneAt: str(r.done_at),
          sortOrder: Number(r.sort_order),
          createdAt: String(r.created_at),
        },
      };
    case 'steps':
      return {
        table,
        deleted,
        row: {
          id: r.id,
          taskId: String(r.task_id),
          title: String(r.text),
          done: r.done_at != null,
          doneAt: str(r.done_at),
          scored: false,
          sortOrder: Number(r.sort_order),
          createdAt: String(r.created_at),
        },
      };
    case 'thoughts':
      return { table, deleted, row: { id: r.id, text: String(r.text), taskId: str(r.task_id), createdAt: String(r.created_at) } };
    case 'focus_sessions':
      return {
        table,
        deleted,
        row: { id: r.id, taskId: str(r.task_id), minutes: Number(r.minutes), kind: r.kind === '2' ? '2' : '25', finishedAt: String(r.finished_at) },
      };
    case 'points_log':
      return {
        table,
        deleted: false, // an undone win keeps its row, marked deleted, so the good day stays
        row: {
          id: r.id,
          amount: Number(r.amount),
          reason: r.reason as 'task',
          refId: str(r.ref_id),
          createdAt: String(r.created_at),
          deletedAt: str(r.deleted_at),
        },
      };
    case 'moods':
      return { table, deleted, row: { id: r.id, mood: r.mood as 'okay', createdAt: String(r.created_at) } };
    case 'chat_messages':
      return {
        table,
        deleted,
        row: {
          id: r.id,
          role: r.role === 'mochi' ? 'mochi' : 'user',
          text: String(r.text),
          ideas: Array.isArray(r.ideas) ? (r.ideas as ChatMessage['ideas']) : [],
          createdAt: String(r.created_at),
        },
      };
    case 'calendar_items':
      return {
        table,
        deleted,
        row: {
          id: r.id,
          kind: r.kind as 'exam',
          title: String(r.title),
          subject: String(r.subject ?? ''),
          color: Number(r.color ?? -1),
          date: String(r.date),
          start: str(r.start_time),
          end: str(r.end_time),
          taskId: str(r.task_id),
          doneAt: str(r.done_at),
          createdAt: String(r.created_at),
        },
      };
    case 'profiles':
      return {
        table,
        deleted: false,
        row: {
          name: String(r.name ?? ''),
          guideSeen: r.seen_welcome_guide === true,
          avatarUrl: str(r.avatar_url),
          nudges: {
            frequency: r.nudge_frequency === 'rarely' || r.nudge_frequency === 'off' ? r.nudge_frequency : 'a_little',
            quietStart: String(r.quiet_start ?? '22:00'),
            quietEnd: String(r.quiet_end ?? '08:00'),
          },
        },
      };
  }
}

async function download(sb: SupabaseClient, uid: string) {
  for (const table of TABLES) {
    const cursor = useStore.getState().cursors[table];
    // Look 5 s back, so a change saved at the same moment as the last download is not missed.
    let since = cursor ? new Date(Date.parse(cursor) - 5000).toISOString() : '1970-01-01T00:00:00Z';
    for (;;) {
      const { data, error } = await sb.from(table).select('*').gt('updated_at', since).order('updated_at').limit(PAGE);
      if (error && isMissingTable(error)) break;
      if (error) throw error;
      if (userId !== uid) return;
      const rows = (data ?? []) as DbRow[];
      if (rows.length === 0) break;
      const last = rows[rows.length - 1].updated_at;
      const newest = cursor && cursor > last ? cursor : last;
      useStore.getState().applyIncoming(rows.map((r) => toIncoming(table, r)), { [table]: newest });
      if (rows.length < PAGE) break;
      since = last;
    }
  }
}

// ---- Profile photo -------------------------------------------------------------------

async function syncPhoto(sb: SupabaseClient, uid: string) {
  const s = useStore.getState();
  const photo = useProfile.getState().photo;
  const bucket = sb.storage.from('avatars');

  if (s.avatarPending && photo) {
    // Upload the new photo to avatars/<user id>/avatar.jpg (only you can read or change it).
    const match = /^data:([^;]+);base64,(.*)$/.exec(photo);
    if (!match) {
      useStore.setState({ avatarPending: false });
      return;
    }
    const bytes = Uint8Array.from(atob(match[2]), (c) => c.charCodeAt(0));
    const path = `${uid}/avatar.jpg`;
    const { error } = await bucket.upload(path, bytes, { contentType: match[1], upsert: true });
    if (error) throw error;
    useStore.getState().photoSynced(`${path}?v=${Date.now()}`, true);
    return;
  }

  // A newer photo was set on another device: download it and keep a local copy for offline.
  if (!s.avatarPending && s.avatarUrl && s.avatarUrl !== s.avatarHave) {
    const { data, error } = await bucket.download(s.avatarUrl.split('?')[0]);
    if (error) throw error;
    const uri = await blobToDataUri(data);
    useProfile.getState().setPhoto(uri);
    useStore.getState().photoSynced(s.avatarUrl, false);
  }
}

function blobToDataUri(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
