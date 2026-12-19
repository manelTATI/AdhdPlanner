// The Brain dump chat with Mochi: send, stream her answer, wait offline and answer once back.
import { AppState } from 'react-native';
import { create } from 'zustand';

import { chatWithMochi, MochiError, NAP_TEXT, REFUSAL_TEXT } from '@/services/ai';

import { newId, selectOpenToday, useStore } from './store';
import { useSyncStatus } from './sync';

export const OFFLINE_TEXT = "Mochi is napping offline 😴 Your thought is saved and she'll answer when you're back.";
const LOGIN_TEXT = 'Log in on the Me tab so I can talk with you 🐾 Your thought is saved.';
const ERROR_TEXT = 'Mochi got a little tangled 🐾 Try again in a moment.';

type ChatUi = {
  /** Mochi is writing (shows the dots, then the text as it streams). */
  typing: boolean;
  streamText: string;
  /** A small Mochi line not saved in the chat (offline, nap, errors, Someday note). */
  notice: string | null;
  napping: boolean;
};
export const useChatUi = create<ChatUi>(() => ({ typing: false, streamText: '', notice: null, napping: false }));

let running = false;

/** Send a message. It is also saved as a thought. */
export function sendChat(raw: string): boolean {
  const text = raw.trim().slice(0, 2000);
  if (!text) return false;
  const s = useStore.getState();
  s.addThought(text);
  s.putChat({ id: newId(), role: 'user', text, ideas: [], createdAt: new Date().toISOString(), waiting: true });
  useChatUi.setState({ notice: null });
  void answer();
  return true;
}

export function setChatNotice(notice: string | null) {
  useChatUi.setState({ notice });
}

/** Answer the waiting messages, if any. Safe to call any time. */
export async function answer() {
  if (running) return;
  const waiting = useStore.getState().chat.filter((c) => c.role === 'user' && c.waiting);
  if (!waiting.length) return;
  running = true;
  useChatUi.setState({ typing: true, streamText: '', napping: false });
  const doneWaiting = () => {
    const s = useStore.getState();
    for (const c of s.chat) if (c.waiting) s.putChat({ ...c, waiting: false });
  };
  try {
    const s = useStore.getState();
    const messages = s.chat.slice(-20).map((c) => ({ role: c.role, text: c.text }));
    const tasks = selectOpenToday(s).map((t) => t.title);
    const result = await chatWithMochi({ messages, tasks }, (streamText) => useChatUi.setState({ streamText }));
    doneWaiting();
    useStore.getState().putChat({
      id: newId(),
      role: 'mochi',
      text: result.reply,
      ideas: result.ideas.map((i) => ({ ...i, taskId: null })),
      createdAt: new Date().toISOString(),
    });
    useChatUi.setState({ notice: null });
  } catch (e) {
    const kind = e instanceof MochiError ? e.kind : 'error';
    if (kind === 'offline') {
      // Keep the messages waiting: answered when the connection is back.
      useChatUi.setState({ notice: OFFLINE_TEXT, napping: true });
    } else if (kind === 'refusal') {
      doneWaiting();
      useStore.getState().putChat({ id: newId(), role: 'mochi', text: REFUSAL_TEXT, ideas: [], createdAt: new Date().toISOString() });
    } else {
      doneWaiting();
      const notice = kind === 'limit' ? NAP_TEXT : kind === 'login' ? LOGIN_TEXT : ERROR_TEXT;
      useChatUi.setState({ notice, napping: kind === 'limit' });
    }
  } finally {
    running = false;
    useChatUi.setState({ typing: false, streamText: '' });
  }
}

let started = false;
/** Retry waiting messages when the app comes back, when sync reaches the server, and every 30 s. */
export function startChatRetry() {
  if (started) return;
  started = true;
  AppState.addEventListener('change', (state) => {
    if (state === 'active') void answer();
  });
  useSyncStatus.subscribe((s, prev) => {
    if (s.status === 'synced' && prev.status !== 'synced') void answer();
  });
  setInterval(() => {
    if (useChatUi.getState().napping && useChatUi.getState().notice === OFFLINE_TEXT) void answer();
  }, 30_000);
}
