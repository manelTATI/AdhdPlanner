// The Brain dump chat with Mochi. Mochi answers with AI (through src/lib/ai.ts), can read a photo, and can
// change your tasks and calendar (mochi.ts checks and saves that).
// If the AI can't answer (no internet, limit reached, not logged in), Mochi says so kindly and the simple
// rules in mochiBrain.ts answer instead, so the chat always works.
import { create } from 'zustand';

import { askMochi, type AiError, type ChatTurn } from '@/lib/ai';

import { mochiSummary, runCalls, undoLast } from './mochi';
import { chatReply, detectLang } from './mochiBrain';
import { localCalls, wantsUndo } from './mochiOps';
import { threeSentences, words, type Lang } from './mochiWords';
import { isMedication, withoutMedication } from './private';
import { newId, selectName, selectOpenToday, useStore, type ChatMessage } from './store';

type ChatUi = {
  /** Mochi is thinking (shows the dots). */
  typing: boolean;
  /** A small Mochi line not saved in the chat (e.g. the Someday note). */
  notice: string | null;
};
export const useChatUi = create<ChatUi>(() => ({ typing: false, notice: null }));

export const MAX_MESSAGE = 2000;
let replies = 0;

type Sorry = Record<AiError, string> & { photo: string };
const SORRY: Record<Lang, Sorry> = {
  en: {
    busy: 'My thinking cloud is very busy right now ☁️ Try me again in a minute.',
    free_limit: "I've used up all my free thinking for today 😴 I'm back tomorrow, and everything else in the app still works.",
    daily_limit: "We've talked a lot today 💚 My smart brain rests until tomorrow, and everything else in the app still works.",
    not_logged_in: 'Log in to chat with my smart brain 🐾',
    not_set_up: 'My smart brain is not switched on yet 🌱 Everything else in the app still works.',
    offline: "I can't reach my thinking cloud right now ☁️",
    failed: 'My thinking cloud hiccuped ☁️ Try me again in a moment.',
    photo: 'You can also write the plan here in words.',
  },
  fr: {
    busy: 'Mon nuage à idées est très occupé ☁️ Réessaie dans une minute.',
    free_limit: 'J’ai utilisé toute ma réflexion gratuite pour aujourd’hui 😴 Je reviens demain, et tout le reste de l’appli marche.',
    daily_limit: 'On a beaucoup parlé aujourd’hui 💚 Mon cerveau se repose jusqu’à demain, et tout le reste de l’appli marche.',
    not_logged_in: 'Connecte-toi pour parler avec mon cerveau malin 🐾',
    not_set_up: 'Mon cerveau malin n’est pas encore allumé 🌱 Tout le reste de l’appli marche.',
    offline: 'Je n’arrive pas à joindre mon nuage à idées ☁️',
    failed: 'Mon nuage à idées a eu le hoquet ☁️ Réessaie dans un instant.',
    photo: 'Tu peux aussi écrire le plan ici.',
  },
  ar: {
    busy: 'سحابة أفكاري مشغولة جدًا الآن ☁️ جرّب بعد دقيقة.',
    free_limit: 'استعملت كل تفكيري المجاني لليوم 😴 أعود غدًا، وبقية التطبيق تعمل.',
    daily_limit: 'تحدثنا كثيرًا اليوم 💚 عقلي يرتاح حتى الغد، وبقية التطبيق تعمل.',
    not_logged_in: 'سجّل الدخول لتتحدث مع عقلي الذكي 🐾',
    not_set_up: 'عقلي الذكي لم يعمل بعد 🌱 بقية التطبيق تعمل.',
    offline: 'لا أستطيع الوصول إلى سحابة أفكاري الآن ☁️',
    failed: 'حدث خطأ صغير في سحابة أفكاري ☁️ جرّب بعد لحظة.',
    photo: 'يمكنك أيضًا كتابة الخطة هنا.',
  },
};

/** The language of the last thing you wrote (a photo alone has no words). */
function chatLang(text: string, chat: ChatMessage[]): Lang {
  const last = text || [...chat].reverse().find((m) => m.role === 'user' && !m.text.startsWith('📷'))?.text;
  return last ? detectLang(last) : 'en';
}

/** Send a message (and maybe a photo). It is also saved as a thought, unless it was something for Mochi to do. */
export function sendChat(raw: string, image: string | null = null): boolean {
  const text = raw.trim().slice(0, MAX_MESSAGE);
  if (!text && !image) return false;
  if (useChatUi.getState().typing) return false; // one at a time
  const shown = image ? (text ? `📷 ${text}`.slice(0, MAX_MESSAGE) : '📷 Photo') : text;
  useStore.getState().putChat({ id: newId(), role: 'user', text: shown, ideas: [], createdAt: new Date().toISOString() });
  useChatUi.setState({ typing: true, notice: null });
  void answer(text, image).finally(() => useChatUi.setState({ typing: false }));
  return true;
}

function say(id: string, text: string, ideas: ChatMessage['ideas'] = []) {
  useStore.getState().putChat({ id, role: 'mochi', text: text.slice(0, MAX_MESSAGE), ideas, createdAt: new Date().toISOString() });
}

async function answer(text: string, image: string | null) {
  const st = useStore.getState();
  const id = newId();
  const lang = chatLang(text, st.chat);
  const W = words(lang);

  if (text && !image && wantsUndo(text)) return say(id, undoLast(lang));

  const mine = withoutMedication(text);
  if (text && !mine.text && !image) {
    // Only about medication: nothing is sent, and Mochi never answers about doses or timing.
    st.addThought(text);
    return say(id, /\?|؟|\b(how|when|can i|should|combien|quand|puis-je)\b/i.test(text) ? W.medical : W.private);
  }

  // The talk so far (the last message is the one just sent).
  const history: ChatTurn[] = st.chat
    .slice(-10)
    .map((m): ChatTurn => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.text }))
    .filter((m) => m.content.trim());
  if (image && history.length) history[history.length - 1] = { role: 'user', content: mine.text || 'What is on this photo?' };

  const { text: summary, refs } = mochiSummary();
  const ai = await askMochi(history, { image, name: selectName(st) || undefined, summary });
  const note = mine.removed ? ` ${W.removed}` : '';

  if ('text' in ai) {
    const said = history.filter((m) => m.role === 'user').map((m) => m.content);
    const did = ai.calls.length ? runCalls(id, ai.calls, refs, said, lang) : null;
    if (!did && text) useStore.getState().addThought(text);
    if (did) return say(id, did + note);
    if (!ai.text) return say(id, W.issue.which + note);
    return say(id, (isMedication(ai.text) ? W.medical : threeSentences(ai.text)) + note);
  }

  // No AI: the app's own rules do what they can.
  const S = SORRY[lang];
  if (image) {
    if (text) st.addThought(text);
    return say(id, `${S[ai.error]} ${S.photo}`);
  }
  const did = runCalls(id, localCalls(text), refs, [text], lang);
  if (did) return say(id, did);
  st.addThought(text);
  const local = chatReply(text, selectOpenToday(st).map((t) => t.title), replies++);
  say(id, `${S[ai.error]}\n\n${local.reply}`, local.ideas.map((i) => ({ ...i, taskId: null })));
}

export function setChatNotice(notice: string | null) {
  useChatUi.setState({ notice });
}
