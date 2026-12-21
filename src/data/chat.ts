// The Brain dump chat with Mochi. Mochi answers with AI (Groq, through /api/chat) and can read a photo.
// The task ideas under a reply ("+ Today") still come from simple rules (mochiBrain.ts).
// If the AI can't answer (no internet, busy, not logged in), Mochi says so kindly and answers with
// the simple rules instead, so the chat always works.
import { create } from 'zustand';

import { askMochi, type AiError, type ChatTurn } from '@/lib/ai';

import { chatReply } from './mochiBrain';
import { newId, selectName, selectOpenToday, useStore } from './store';

type ChatUi = {
  /** Mochi is thinking (shows the dots until the first words arrive). */
  typing: boolean;
  /** Mochi's answer so far, while it streams in. Not saved until it's complete. */
  streaming: string;
  /** A small Mochi line not saved in the chat (e.g. the Someday note). */
  notice: string | null;
};
export const useChatUi = create<ChatUi>(() => ({ typing: false, streaming: '', notice: null }));

const MAX_TEXT = 2000;
let replies = 0;

const SORRY: Record<AiError, string> = {
  rate_limit: "I'm a bit out of breath from thinking 😮‍💨 Try me again in a minute. A quick idea for now:",
  not_logged_in: 'Log in to chat with my smart brain. A quick idea for now:',
  offline: "I can't reach my thinking cloud right now ☁️ A quick idea for now:",
  failed: 'My thinking cloud hiccuped ☁️ A quick idea for now:',
};
const SORRY_PHOTO: Record<AiError, string> = {
  rate_limit: "I'm a bit out of breath from thinking 😮‍💨 Send the photo again in a minute.",
  not_logged_in: 'Log in so I can look at photos with you 📷',
  offline: "I can't reach my thinking cloud right now ☁️ Send the photo again when you're online.",
  failed: "I couldn't read that photo 📷 Try again, or tell me what's on it.",
};

/** Send a message (and maybe a photo). It is also saved as a thought, and Mochi answers. */
export function sendChat(raw: string, image: string | null = null): boolean {
  const text = raw.trim().slice(0, MAX_TEXT);
  if (!text && !image) return false;
  if (useChatUi.getState().typing || useChatUi.getState().streaming) return false; // one at a time
  const s = useStore.getState();
  if (text) s.addThought(text);
  const shown = image ? (text ? `📷 ${text}` : '📷 Photo') : text;
  s.putChat({ id: newId(), role: 'user', text: shown, ideas: [], createdAt: new Date().toISOString() });
  useChatUi.setState({ typing: true, streaming: '', notice: null });
  void answer(text, image);
  return true;
}

async function answer(text: string, image: string | null) {
  const st = useStore.getState();
  const tasks = selectOpenToday(st).map((t) => t.title);
  // The talk so far (the last message is the one just sent).
  const history: ChatTurn[] = st.chat
    .slice(-12)
    .map((m): ChatTurn => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.text }))
    .filter((m) => m.content.trim());
  if (image && history.length) {
    history[history.length - 1] = { role: 'user', content: text || 'What is on this photo? Help me start with tiny steps.' };
  }

  const ai = await askMochi(history, {
    image,
    name: selectName(st) || undefined,
    tasks,
    onText: (soFar) => useChatUi.setState({ typing: false, streaming: soFar }),
  });

  const local = text ? chatReply(text, tasks, replies++) : { reply: '', ideas: [] };
  let reply: string;
  if ('text' in ai) reply = ai.text;
  else if (image) reply = SORRY_PHOTO[ai.error];
  else reply = `${SORRY[ai.error]}\n\n${local.reply}`;

  useStore.getState().putChat({
    id: newId(),
    role: 'mochi',
    text: reply.slice(0, MAX_TEXT),
    ideas: local.ideas.map((i) => ({ ...i, taskId: null })),
    createdAt: new Date().toISOString(),
  });
  useChatUi.setState({ typing: false, streaming: '' });
}

export function setChatNotice(notice: string | null) {
  useChatUi.setState({ notice });
}
