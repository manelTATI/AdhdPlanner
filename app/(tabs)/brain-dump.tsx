// Brain dump: talk it out with Mochi, or see the plain list of everything you dropped in.
import { router } from 'expo-router';
import { ArrowUp, ImagePlus, X } from '@/components/icons';
import { useEffect, useRef, useState } from 'react';
import { Image, Keyboard, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ScrollViewInstance, type TextInputKeyPressEvent } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeInsets } from '@/lib/safeArea';

import { PLAYER_HEIGHT } from '@/components/MiniPlayer';
import { MochiAvatar } from '@/components/MochiAvatar';
import { MochiCard } from '@/components/MochiCard';
import { MovingBackground } from '@/components/MovingBackground';
import { tabBarHeight } from '@/components/TabBar';
import { PrimaryButton } from '@/components/ui';
import { MAX_MESSAGE, sendChat, setChatNotice, useChatUi } from '@/data/chat';
import { MAX_TEXT, selectName, useStore, type ChatMessage, type Thought } from '@/data/store';
import { stepTick } from '@/lib/feedback';
import { keepFocusOnSubmit } from '@/lib/keepFocus';
import { TIMER_WIDGET_ROOM, useTimerWidgetOn } from '@/components/TimerWidget';
import { pickImage } from '@/lib/pickImage';
import { colors, font, radius, space } from '@/theme';

const DARK = colors.bg; // dark text on yellow
/** One tap sends these to Mochi. They also work without AI (localCalls in mochiOps.ts). */
const QUICK = ['Make today lighter', 'Move today to tomorrow', 'Reschedule my week'];

/** Enter sends, also in a box with several lines. On web, only a key handler can do that and keep the cursor there. */
const enterSends = Platform.OS === 'web' ? {} : keepFocusOnSubmit;
/** Browsers draw their own ring around a box with several lines. */
const noRing = Platform.OS === 'web' ? ({ outlineStyle: 'none', resize: 'none' } as object) : null;

export default function BrainDumpScreen() {
  const insets = useSafeInsets();
  const [view, setView] = useState<'talk' | 'thoughts'>('talk');
  const count = useStore((s) => s.thoughts.length);
  const typing = useChatUi((s) => s.typing);
  const keyboard = useKeyboardHeight();

  // Tab screens already end above the tab bar: leave room for the mini player (and the floating timer) and a gap.
  // While typing, sit just above the keyboard (it covers the tab bar too).
  const timerOn = useTimerWidgetOn();
  const restBottom = 10 + PLAYER_HEIGHT + 12 + (timerOn ? TIMER_WIDGET_ROOM : 0);
  const bottom = keyboard > 0 ? Math.max(8, keyboard - tabBarHeight(insets.bottom) + 8) : restBottom;

  return (
    <View style={styles.screen}>
      <MovingBackground />
      <View style={[styles.column, { paddingTop: insets.top + space.screen, paddingBottom: view === 'talk' ? bottom : 0 }]}>
        <View style={styles.header}>
          <MochiAvatar size={44} circle={52} mood={typing ? 'thinking' : 'normal'} />
          <View style={styles.headerText}>
            <Text style={styles.title} accessibilityRole="header">
              Brain dump
            </Text>
            <Text style={styles.subtitle}>Mochi, your cat buddy 🐾 here to listen</Text>
          </View>
        </View>

        <View style={styles.switch} accessibilityRole="tablist">
          <SwitchPill label="💬 Talk it out" active={view === 'talk'} onPress={() => setView('talk')} />
          <SwitchPill label={`🗂️ My thoughts (${count})`} active={view === 'thoughts'} onPress={() => setView('thoughts')} />
        </View>

        {view === 'talk' ? <Talk /> : <Thoughts bottom={restBottom} />}
      </View>
    </View>
  );
}

function SwitchPill({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      style={[styles.switchPill, active && styles.switchPillActive]}
    >
      <Text style={[styles.switchText, active && styles.switchTextActive]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

function useKeyboardHeight() {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const show = Keyboard.addListener(showEvent, (e) => setHeight(e.endCoordinates.height));
    const hide = Keyboard.addListener(hideEvent, () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return height;
}

// ---- Talk it out ------------------------------------------------------------------------

function Talk() {
  const chat = useStore((s) => s.chat);
  const name = useStore(selectName);
  const { typing: busy, notice } = useChatUi();
  const [draft, setDraft] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const scroll = useRef<ScrollViewInstance>(null);
  const canSend = (!!draft.trim() || !!photo) && !busy;

  const send = () => {
    if (!canSend) return;
    if (sendChat(draft, photo)) {
      setDraft('');
      setPhoto(null);
    }
  };
  const onKey = (e: TextInputKeyPressEvent) => {
    if (Platform.OS !== 'web') return;
    const key = e as unknown as KeyboardEvent & { nativeEvent: KeyboardEvent };
    if (key.nativeEvent.key !== 'Enter' || key.nativeEvent.shiftKey || key.nativeEvent.isComposing) return;
    e.preventDefault();
    send();
  };
  const addPhoto = async () => {
    const picked = await pickImage().catch(() => null);
    if (picked) setPhoto(picked);
  };

  return (
    <>
      <ScrollView
        ref={scroll}
        style={styles.fill}
        contentContainerStyle={styles.chatContent}
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Bubble role="mochi" text={`Meow, hi ${name || 'friend'} 🐾 What's buzzing in your head? Messy is fine.`} />
        {chat.map((m) => (
          <Message key={m.id} message={m} />
        ))}
        {busy && <TypingDots />}
        {!busy && notice && <Bubble role="mochi" text={notice} />}
      </ScrollView>

      {!draft && !photo && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.quick} contentContainerStyle={styles.quickRow} keyboardShouldPersistTaps="handled">
          {QUICK.map((q) => (
            <Pressable key={q} onPress={() => sendChat(q)} disabled={busy} accessibilityRole="button" style={({ pressed }) => [styles.quickPill, (pressed || busy) && { opacity: 0.6 }]}>
              <Text style={styles.quickText}>{q}</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
      {photo && (
        <View style={styles.photoRow}>
          <Image source={{ uri: photo }} style={styles.photo} accessibilityLabel="Photo to send" />
          <Text style={styles.photoText}>Mochi will look at this photo</Text>
          <Pressable onPress={() => setPhoto(null)} accessibilityRole="button" accessibilityLabel="Remove photo" hitSlop={8} style={styles.photoX}>
            <X size={18} color={colors.text} strokeWidth={2.4} />
          </Pressable>
        </View>
      )}
      <View style={styles.inputBar}>
        <Pressable
          onPress={addPhoto}
          accessibilityRole="button"
          accessibilityLabel="Add a photo"
          style={({ pressed }) => [styles.photoButton, pressed && { opacity: 0.85 }]}
        >
          <ImagePlus size={22} color={colors.yellow} strokeWidth={2.2} />
        </Pressable>
        <TextInput
          style={[styles.input, noRing]}
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={send}
          onKeyPress={onKey}
          {...enterSends}
          placeholder="Dump it here, messy is fine…"
          placeholderTextColor={colors.textMuted}
          maxLength={MAX_MESSAGE}
          multiline // a pasted plan keeps its lines; Enter sends
          numberOfLines={Math.min(4, draft.split('\n').reduce((n, l) => n + 1 + Math.floor(l.length / 26), 0))}
          returnKeyType="send"
          accessibilityLabel="Message to Mochi"
        />
        <Pressable
          onPress={send}
          disabled={!canSend}
          accessibilityRole="button"
          accessibilityLabel="Send"
          accessibilityState={{ disabled: !canSend, busy }}
          style={({ pressed }) => [styles.send, !canSend && { opacity: 0.5 }, pressed && { opacity: 0.85 }]}
        >
          <ArrowUp size={24} color={DARK} strokeWidth={2.6} />
        </Pressable>
      </View>
    </>
  );
}

function Message({ message }: { message: ChatMessage }) {
  return (
    <>
      <Bubble role={message.role} text={message.text} />
      {message.role === 'mochi' && <MochiCard id={message.id} />}
      {message.ideas.map((idea, i) => (
        <Animated.View key={i} entering={FadeInDown.delay(120 * i).duration(250)} style={styles.ideaWrap}>
          <IdeaRow messageId={message.id} index={i} />
        </Animated.View>
      ))}
    </>
  );
}

function Bubble({ role, text }: { role: 'user' | 'mochi'; text: string }) {
  const mine = role === 'user';
  return (
    <View style={[styles.bubble, mine ? styles.mine : styles.mochi]} accessibilityLabel={`${mine ? 'You' : 'Mochi'}: ${text}`}>
      <Text style={[styles.bubbleText, mine && styles.mineText]}>{text}</Text>
    </View>
  );
}

function IdeaRow({ messageId, index }: { messageId: string; index: number }) {
  const idea = useStore((s) => s.chat.find((c) => c.id === messageId)?.ideas[index]);
  const toggleIdea = useStore((s) => s.toggleIdea);
  const inSomeday = useStore((s) => !!idea?.taskId && s.tasks.some((t) => t.id === idea.taskId && t.list === 'someday'));
  if (!idea) return null;
  const added = !!idea.taskId;

  const onPress = () => {
    const result = toggleIdea(messageId, index);
    if (result === 'added' || result === 'someday') stepTick();
    if (result === 'someday') setChatNotice('Today already has 5 things, so I put it in Someday for later 💚');
  };

  return (
    <View style={styles.idea}>
      <Text style={styles.ideaEmoji}>{idea.emoji}</Text>
      <Text style={styles.ideaTitle} numberOfLines={2}>
        {idea.title}
      </Text>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={added ? `${inSomeday ? 'In Someday' : 'Added'}: ${idea.title}. Tap to undo` : `Add to Today: ${idea.title}`}
        hitSlop={4}
        style={({ pressed }) => [styles.ideaButton, added ? styles.ideaAdded : styles.ideaAdd, pressed && { opacity: 0.85 }]}
      >
        <Text style={[styles.ideaButtonText, added && styles.ideaAddedText]}>{inSomeday ? 'In Someday ✓' : added ? 'Added ✓' : '+ Today'}</Text>
      </Pressable>
    </View>
  );
}

function TypingDots() {
  return (
    <View style={[styles.bubble, styles.mochi, styles.dots]} accessibilityLabel="Mochi is typing">
      {[0, 1, 2].map((i) => (
        <Dot key={i} delay={i * 200} />
      ))}
    </View>
  );
}

function Dot({ delay }: { delay: number }) {
  const opacity = useSharedValue(0.3);
  useEffect(() => {
    // Each dot blinks in turn; one cycle takes 1.2 s.
    opacity.set(
      withDelay(
        delay,
        withRepeat(withSequence(withTiming(1, { duration: 300 }), withTiming(0.3, { duration: 300 }), withTiming(0.3, { duration: 600 })), -1),
      ),
    );
  }, [delay, opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  return <Animated.View style={[styles.dot, style]} />;
}

// ---- My thoughts ------------------------------------------------------------------------

function Thoughts({ bottom }: { bottom: number }) {
  const thoughts = useStore((s) => s.thoughts);
  const addThought = useStore((s) => s.addThought);
  const [draft, setDraft] = useState('');

  function drop() {
    if (addThought(draft)) setDraft('');
  }

  return (
    <ScrollView
      style={styles.fill}
      contentContainerStyle={[styles.thoughtsContent, { paddingBottom: bottom }]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.inputCard}>
        <TextInput
          style={styles.dropInput}
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={drop}
          {...keepFocusOnSubmit}
          placeholder="What's on your mind?"
          placeholderTextColor={colors.textMuted}
          maxLength={MAX_TEXT}
          returnKeyType="done"
          accessibilityLabel="What's on your mind?"
        />
        <PrimaryButton title="Drop it in" onPress={drop} disabled={!draft.trim()} style={styles.drop} />
      </View>

      <View style={styles.rowBetween}>
        <Text style={styles.section}>In my head ({thoughts.length})</Text>
        <Text style={styles.newest}>Newest first</Text>
      </View>

      <View style={styles.list}>
        {thoughts.map((t) => (
          <Animated.View key={t.id} entering={FadeIn.duration(200)} exiting={FadeOut.duration(150)} layout={LinearTransition.duration(200)}>
            <ThoughtCard thought={t} />
          </Animated.View>
        ))}
        {thoughts.length === 0 && <Text style={styles.empty}>Nothing here yet. Anything on your mind can go here.</Text>}
      </View>
    </ScrollView>
  );
}

function ThoughtCard({ thought }: { thought: Thought }) {
  const letGo = useStore((s) => s.letGo);
  const task = useStore((s) => (thought.taskId ? s.tasks.find((t) => t.id === thought.taskId) : undefined));

  return (
    <View style={styles.card}>
      <Text style={styles.text}>{thought.text}</Text>
      <View style={styles.pills}>
        {thought.taskId ? (
          <Text style={styles.added}>Added to {task?.list === 'someday' ? 'Someday' : 'Today'} ✓</Text>
        ) : (
          <Pressable
            onPress={() => router.push({ pathname: '/add-task', params: { text: thought.text, thoughtId: thought.id } })}
            accessibilityRole="button"
            hitSlop={4}
            style={({ pressed }) => [styles.pill, styles.makeTask, pressed && { opacity: 0.85 }]}
          >
            <Text style={styles.makeTaskText}>Make it a task</Text>
          </Pressable>
        )}
        <Pressable
          onPress={() => letGo(thought.id)}
          accessibilityRole="button"
          accessibilityLabel={`Let it go: ${thought.text}`}
          hitSlop={4}
          style={({ pressed }) => [styles.pill, styles.letGo, pressed && { opacity: 0.85 }]}
        >
          <Text style={styles.letGoText}>Let it go</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  column: { flex: 1, paddingHorizontal: space.screen, gap: 12 },
  fill: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerText: { flex: 1, gap: 2 },
  title: { fontFamily: font[800], fontSize: 24, color: colors.text },
  subtitle: { fontFamily: font[700], fontSize: 13, color: colors.green },
  switch: { flexDirection: 'row', backgroundColor: 'rgba(11,33,24,0.8)', borderRadius: radius.pill, padding: 4, gap: 4 },
  switchPill: { flex: 1, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  switchPillActive: { backgroundColor: colors.yellow },
  switchText: { fontFamily: font[800], fontSize: 14, color: colors.textSoft },
  switchTextActive: { color: DARK },
  chatContent: { gap: 10, paddingVertical: 4 },
  bubble: { maxWidth: '82%', paddingVertical: 11, paddingHorizontal: 14 },
  mochi: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(23,58,43,0.94)',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderBottomRightRadius: 18,
    borderBottomLeftRadius: 6,
  },
  mine: {
    alignSelf: 'flex-end',
    backgroundColor: colors.yellow,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderBottomRightRadius: 6,
    borderBottomLeftRadius: 18,
  },
  bubbleText: { fontFamily: font[600], fontSize: 15, lineHeight: 21, color: colors.text },
  mineText: { color: DARK },
  dots: { flexDirection: 'row', gap: 6, paddingVertical: 16 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.text },
  ideaWrap: { width: '92%' },
  idea: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(23,58,43,0.92)',
    borderWidth: 1,
    borderColor: 'rgba(123,211,137,0.25)',
    borderRadius: 14,
    paddingTop: 6,
    paddingRight: 6,
    paddingBottom: 6,
    paddingLeft: 12,
  },
  ideaEmoji: { fontSize: 20 },
  ideaTitle: { flex: 1, fontFamily: font[700], fontSize: 14, color: colors.text },
  ideaButton: { height: 36, borderRadius: radius.pill, paddingHorizontal: 14, justifyContent: 'center' },
  ideaAdd: { backgroundColor: colors.yellow },
  ideaAdded: { backgroundColor: 'rgba(123,211,137,0.18)' },
  ideaButtonText: { fontFamily: font[800], fontSize: 13, color: DARK },
  ideaAddedText: { color: colors.green },
  quick: { flexGrow: 0 },
  quickRow: { gap: 8 },
  quickPill: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 2, borderColor: colors.line, backgroundColor: 'rgba(11,33,24,0.92)' },
  quickText: { fontFamily: font[700], fontSize: 14, color: colors.text },
  inputBar: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: {
    flex: 1,
    minHeight: 48,
    maxHeight: 120,
    backgroundColor: 'rgba(11,33,24,0.92)',
    borderWidth: 2,
    borderColor: colors.line,
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 11,
    fontFamily: font[600],
    fontSize: 15,
    color: colors.text,
    outlineWidth: 0,
  },
  send: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.yellow, alignItems: 'center', justifyContent: 'center' },
  photoButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: colors.line,
    backgroundColor: 'rgba(11,33,24,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
    padding: 8,
    borderRadius: 16,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  photo: { width: 44, height: 44, borderRadius: 10 },
  photoText: { flex: 1, fontFamily: font[600], fontSize: 14, color: colors.textSoft },
  photoX: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  thoughtsContent: { gap: 16, paddingTop: 4 },
  inputCard: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: 20,
    padding: 12,
    gap: 10,
  },
  dropInput: {
    backgroundColor: colors.bgDeep,
    borderWidth: 2,
    borderColor: colors.line,
    borderRadius: 14,
    padding: 14,
    fontFamily: font[600],
    fontSize: 16,
    color: colors.text,
    outlineWidth: 0,
  },
  drop: { height: 44, borderRadius: 12 },
  rowBetween: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  section: { fontFamily: font[800], fontSize: 16, color: colors.text },
  newest: { fontFamily: font[600], fontSize: 13, color: colors.textMuted },
  list: { gap: 10 },
  empty: { fontFamily: font[600], fontSize: 15, color: colors.textSoft, textAlign: 'center', paddingVertical: 12 },
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: 16,
    padding: 14,
    gap: 10,
  },
  text: { fontFamily: font[600], fontSize: 16, color: colors.text },
  pills: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  pill: { height: 36, paddingHorizontal: 14, borderRadius: radius.pill, justifyContent: 'center' },
  makeTask: { backgroundColor: colors.line },
  makeTaskText: { fontFamily: font[800], fontSize: 13, color: colors.yellow },
  letGo: { borderWidth: 2, borderColor: colors.line },
  letGoText: { fontFamily: font[700], fontSize: 13, color: colors.textSoft },
  added: { fontFamily: font[800], fontSize: 13, color: colors.green, paddingHorizontal: 4 },
});
