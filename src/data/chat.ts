// The Brain dump chat with Mochi. No AI: Mochi answers with simple, kind rules (mochiBrain.ts),
// right on the phone, for free, even offline.
import { create } from 'zustand';

import { chatReply } from './mochiBrain';
import { newId, selectOpenToday, useStore } from './store';

type ChatUi = {
  /** Mochi is "typing" for a moment (shows the dots). */
  typing: boolean;
  /** A small Mochi line not saved in the chat (e.g. the Someday note). */
  notice: string | null;
};
export const useChatUi = create<ChatUi>(() => ({ typing: false, notice: null }));

let replies = 0;

/** Send a message. It is also saved as a thought, and Mochi answers after a short pause. */
export function sendChat(raw: string): boolean {
  const text = raw.trim().slice(0, 2000);
  if (!text) return false;
  const s = useStore.getState();
  s.addThought(text);
  s.putChat({ id: newId(), role: 'user', text, ideas: [], createdAt: new Date().toISOString() });
  useChatUi.setState({ typing: true, notice: null });
  setTimeout(() => {
    const st = useStore.getState();
    const { reply, ideas } = chatReply(text, selectOpenToday(st).map((t) => t.title), replies++);
    st.putChat({
      id: newId(),
      role: 'mochi',
      text: reply,
      ideas: ideas.map((i) => ({ ...i, taskId: null })),
      createdAt: new Date().toISOString(),
    });
    useChatUi.setState({ typing: false });
  }, 700);
  return true;
}

export function setChatNotice(notice: string | null) {
  useChatUi.setState({ notice });
}
