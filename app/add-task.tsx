// Add task (full screen, slides up): emoji + title, type chips, small steps, Today or Someday.
// Can be opened with ?text=...&thoughtId=... from Brain dump ("Make it a task").
import { router, useLocalSearchParams } from 'expo-router';
import { Check, Plus, RotateCcw, Sparkles, X } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MochiAvatar } from '@/components/MochiAvatar';
import { MovingBackground } from '@/components/MovingBackground';
import { Chip, PrimaryButton, Sheet } from '@/components/ui';
import { MAX_TEXT, MAX_TODAY, selectOpenToday, suggestEmoji, TAGS, useStore, type Tag } from '@/data/store';
import { useSplit } from '@/data/useSplit';
import { stepTick } from '@/lib/feedback';
import { keepFocusOnSubmit } from '@/lib/keepFocus';
import { colors, font, radius, space } from '@/theme';

const EMOJIS = ['📚', '✉️', '🧹', '💧', '🛒', '✨', '💼', '🏠', '🌱', '📝', '💻', '📞', '🍳', '🧺', '🏃', '🧘', '💊', '🐶', '🎨', '🎵', '🚗', '💰', '🛏️', '🎁'];
const TAG_ORDER: Tag[] = ['study', 'work', 'home', 'easy'];

type DraftStep = { id: number; title: string; done: boolean; fromMochi?: boolean };

export default function AddTaskScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ text?: string; thoughtId?: string }>();
  const addTask = useStore((s) => s.addTask);
  const linkThought = useStore((s) => s.linkThought);
  const todayFull = useStore((s) => selectOpenToday(s).length >= MAX_TODAY);

  const [title, setTitle] = useState(params.text ?? '');
  const [pickedEmoji, setPickedEmoji] = useState<string | null>(null);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [tag, setTag] = useState<Tag>('study');
  const [steps, setSteps] = useState<DraftStep[]>([]);
  const [stepDraft, setStepDraft] = useState('');
  const [addingStep, setAddingStep] = useState(false);
  const [list, setList] = useState<'today' | 'someday'>(todayFull ? 'someday' : 'today');

  const { thinking, message: splitMessage, split } = useSplit();
  const hasMochiSteps = steps.some((s) => s.fromMochi);

  const emoji = pickedEmoji ?? suggestEmoji(title);
  const showFull = list === 'today' && todayFull;

  function commitStep() {
    const text = stepDraft.trim();
    if (text) setSteps((s) => [...s, { id: Date.now(), title: text, done: false }]);
    setStepDraft('');
  }

  function splitIt() {
    void split(
      title,
      tag,
      (text, i) => setSteps((s) => [...s, { id: Date.now() + i, title: text, done: false, fromMochi: true }]),
      // Re-split: Mochi's earlier steps make way for the new ones; your own steps stay.
      () => setSteps((s) => s.filter((x) => !x.fromMochi)),
    );
  }

  const removeStep = (id: number) => setSteps((s) => s.filter((x) => x.id !== id));

  function onSave() {
    const kept = steps.filter((s) => s.title.trim());
    const result = addTask({ title, emoji, tag, list, steps: [...kept, ...(stepDraft.trim() ? [{ title: stepDraft, done: false }] : [])] });
    if (!result.ok) return;
    if (params.thoughtId) linkThought(params.thoughtId, result.id);
    router.back();
  }

  return (
    <View style={styles.screen}>
      <MovingBackground />
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.fill, { paddingTop: insets.top + space.screen, paddingBottom: insets.bottom + space.screen }]}>
          {/* Header */}
          <View style={styles.header}>
            <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Close" style={styles.close}>
              <X size={22} color={colors.text} strokeWidth={2.2} />
            </Pressable>
            <Text style={styles.headerTitle} accessibilityRole="header">
              New task
            </Text>
            <View style={styles.spacer} />
          </View>

          <ScrollView style={styles.fill} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {/* Title + emoji */}
            <View style={styles.group}>
              <Text style={styles.label}>What do you want to do?</Text>
              <View style={styles.titleRow}>
                <Pressable
                  onPress={() => setEmojiOpen(true)}
                  accessibilityRole="button"
                  accessibilityLabel={`Emoji ${emoji}. Change emoji`}
                  style={({ pressed }) => [styles.emojiButton, pressed && { opacity: 0.85 }]}
                >
                  <Text style={styles.emoji}>{emoji}</Text>
                </Pressable>
                <TextInput
                  style={styles.titleInput}
                  value={title}
                  onChangeText={setTitle}
                  placeholder="Revise chapter 3"
                  placeholderTextColor={colors.textMuted}
                  maxLength={MAX_TEXT}
                  autoFocus={!params.text}
                  returnKeyType="done"
                  accessibilityLabel="Task title"
                />
              </View>
              <Text style={styles.hint}>{pickedEmoji ? 'Tap the emoji to change it.' : 'Emoji picked for you. Tap it to change.'}</Text>
            </View>

            {/* Type */}
            <View style={styles.group}>
              <Text style={styles.label}>Type</Text>
              <View style={styles.chips} accessibilityRole="radiogroup">
                {TAG_ORDER.map((t) => (
                  <Chip key={t} label={`${TAGS[t].emoji} ${TAGS[t].label}`} selected={tag === t} onPress={() => setTag(t)} style={styles.chip} />
                ))}
              </View>
            </View>

            {/* Small steps */}
            <View style={styles.stepsCard}>
              <View style={styles.stepsHeader}>
                <Text style={styles.stepsTitle}>Small steps</Text>
                <Pressable
                  onPress={splitIt}
                  disabled={thinking || !title.trim()}
                  accessibilityRole="button"
                  accessibilityLabel={hasMochiSteps ? 'Split it again' : 'Split it for me'}
                  accessibilityState={{ disabled: thinking || !title.trim(), busy: thinking }}
                  hitSlop={6}
                  style={({ pressed }) => [styles.splitPill, (!title.trim() || thinking) && styles.splitOff, pressed && { opacity: 0.85 }]}
                >
                  {hasMochiSteps ? (
                    <RotateCcw size={14} color={colors.yellow} strokeWidth={2.4} />
                  ) : (
                    <Sparkles size={14} color={colors.yellow} strokeWidth={2.2} />
                  )}
                  <Text style={styles.splitText}>{hasMochiSteps ? 'Split again' : 'Split it for me'}</Text>
                </Pressable>
              </View>
              <Text style={styles.stepsHint}>Each step moves the bar a little. Tiny steps are fine.</Text>
              {thinking && (
                <View style={styles.thinking} accessibilityLiveRegion="polite">
                  <MochiAvatar size={26} circle={32} mood="thinking" />
                  <ActivityIndicator color={colors.yellow} />
                  <Text style={styles.thinkingText}>Thinking… 🐾</Text>
                </View>
              )}
              {splitMessage && !thinking && <Text style={styles.splitMessage}>{splitMessage}</Text>}

              {steps.map((step) => (
                <Animated.View key={step.id} entering={FadeIn.duration(200)} exiting={FadeOut.duration(150)} layout={LinearTransition.duration(200)}>
                  <View style={styles.stepRow}>
                    <Pressable
                      onPress={() => {
                        if (!step.done) stepTick();
                        setSteps((s) => s.map((x) => (x.id === step.id ? { ...x, done: !x.done } : x)));
                      }}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: step.done }}
                      accessibilityLabel={step.title}
                      hitSlop={10}
                      style={[styles.stepCircle, step.done && styles.stepCircleDone]}
                    >
                      {step.done && <Check size={13} color={colors.bg} strokeWidth={3} />}
                    </Pressable>
                    <TextInput
                      style={[styles.stepText, styles.stepEdit, step.done && styles.stepTextDone]}
                      value={step.title}
                      onChangeText={(text) => setSteps((s) => s.map((x) => (x.id === step.id ? { ...x, title: text } : x)))}
                      maxLength={MAX_TEXT}
                      accessibilityLabel={`Edit step: ${step.title}`}
                      returnKeyType="done"
                    />
                    <Pressable
                      onPress={() => removeStep(step.id)}
                      accessibilityRole="button"
                      accessibilityLabel={`Delete step: ${step.title}`}
                      hitSlop={8}
                      style={styles.stepDelete}
                    >
                      <X size={16} color={colors.textMuted} strokeWidth={2.4} />
                    </Pressable>
                  </View>
                </Animated.View>
              ))}

              {addingStep && (
                <TextInput
                  style={styles.stepInput}
                  value={stepDraft}
                  onChangeText={setStepDraft}
                  onSubmitEditing={commitStep}
                  onBlur={() => {
                    commitStep();
                    setAddingStep(false);
                  }}
                  {...keepFocusOnSubmit}
                  placeholder="A tiny step, then Enter"
                  placeholderTextColor={colors.textMuted}
                  maxLength={MAX_TEXT}
                  autoFocus
                  returnKeyType="done"
                  accessibilityLabel="New step"
                />
              )}
              <Pressable onPress={() => setAddingStep(true)} accessibilityRole="button" style={styles.addStep}>
                <Plus size={16} color={colors.yellow} strokeWidth={2.6} />
                <Text style={styles.addStepText}>Add a step</Text>
              </Pressable>
              {steps.length > 0 && <Text style={styles.deleteHint}>Tap a step to change its words.</Text>}
            </View>

            {/* Today / Someday */}
            <View style={styles.group}>
              <View style={styles.listRow} accessibilityRole="radiogroup">
                {(['today', 'someday'] as const).map((l) => (
                  <Pressable
                    key={l}
                    onPress={() => setList(l)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: list === l }}
                    style={({ pressed }) => [styles.listButton, list === l && styles.listSelected, pressed && { opacity: 0.85 }]}
                  >
                    <Text style={styles.listText}>{l === 'today' ? 'Today' : 'Someday'}</Text>
                  </Pressable>
                ))}
              </View>
              {showFull && (
                <Pressable onPress={() => setList('someday')} accessibilityRole="button">
                  <Text style={styles.full}>Today is full. Save it for Someday?</Text>
                </Pressable>
              )}
            </View>
          </ScrollView>

          <PrimaryButton title="Add task" onPress={onSave} disabled={!title.trim() || showFull} style={styles.save} />
        </View>
      </KeyboardAvoidingView>

      <Sheet visible={emojiOpen} onClose={() => setEmojiOpen(false)}>
        <Text style={styles.sheetTitle}>Pick an emoji</Text>
        <View style={styles.emojiGrid}>
          {EMOJIS.map((e) => (
            <Pressable
              key={e}
              onPress={() => {
                setPickedEmoji(e);
                setEmojiOpen(false);
              }}
              accessibilityRole="button"
              accessibilityLabel={e}
              style={({ pressed }) => [styles.emojiCell, e === emoji && styles.emojiCellSelected, pressed && { opacity: 0.7 }]}
            >
              <Text style={styles.emojiCellText}>{e}</Text>
            </Pressable>
          ))}
        </View>
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  fill: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.screen, marginBottom: 20 },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  spacer: { width: 44, height: 44 },
  headerTitle: { fontFamily: font[800], fontSize: 18, color: colors.text },
  content: { paddingHorizontal: space.screen, paddingBottom: 20, gap: 20 },
  group: { gap: 10 },
  label: { fontFamily: font[700], fontSize: 14, color: colors.textMuted },
  titleRow: { flexDirection: 'row', gap: 10 },
  emojiButton: {
    width: 60,
    height: 60,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: colors.yellow,
    backgroundColor: 'rgba(245,200,76,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: { fontSize: 28 },
  titleInput: {
    flex: 1,
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: colors.line,
    borderRadius: radius.input,
    padding: 16,
    fontFamily: font[700],
    fontSize: 18,
    color: colors.text,
    outlineWidth: 0,
  },
  hint: { fontFamily: font[400], fontSize: 12, color: colors.textMuted, marginTop: -2 },
  chips: { flexDirection: 'row', gap: 6 },
  chip: { flex: 1, paddingHorizontal: 4 },
  stepsCard: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: 20,
    padding: 16,
    gap: 12,
  },
  stepsHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  stepsTitle: { fontFamily: font[800], fontSize: 16, color: colors.text },
  splitPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 32,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    backgroundColor: colors.line,
  },
  splitOff: { opacity: 0.55 },
  splitText: { fontFamily: font[800], fontSize: 12, color: colors.yellow },
  thinking: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  thinkingText: { fontFamily: font[700], fontSize: 14, color: colors.textSoft },
  splitMessage: { fontFamily: font[600], fontSize: 14, color: colors.textSoft },
  stepEdit: { paddingVertical: 0, outlineWidth: 0 },
  stepDelete: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  stepsHint: { fontFamily: font[400], fontSize: 13, color: colors.textSoft, marginTop: -4 },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.bgDeep, borderRadius: 12, padding: 12, minHeight: 46 },
  stepCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2.5,
    borderColor: colors.ringIdle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCircleDone: { backgroundColor: colors.green, borderColor: colors.green },
  stepText: { flex: 1, fontFamily: font[600], fontSize: 15, color: colors.text },
  stepTextDone: { color: colors.textMuted, textDecorationLine: 'line-through' },
  stepInput: {
    backgroundColor: colors.bgDeep,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.line,
    padding: 12,
    fontFamily: font[600],
    fontSize: 15,
    color: colors.text,
    outlineWidth: 0,
  },
  addStep: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, alignSelf: 'flex-start' },
  addStepText: { fontFamily: font[700], fontSize: 14, color: colors.yellow },
  deleteHint: { fontFamily: font[400], fontSize: 12, color: colors.textMuted, marginTop: -8 },
  listRow: { flexDirection: 'row', gap: 10 },
  listButton: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listSelected: { borderColor: colors.yellow },
  listText: { fontFamily: font[700], fontSize: 16, color: colors.text },
  full: { fontFamily: font[700], fontSize: 14, color: colors.textSoft, textAlign: 'center', paddingVertical: 10 },
  save: { marginHorizontal: space.screen },
  sheetTitle: { fontFamily: font[800], fontSize: 18, color: colors.text, textAlign: 'center' },
  emojiGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  emojiCell: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bgDeep },
  emojiCellSelected: { borderWidth: 2, borderColor: colors.yellow },
  emojiCellText: { fontSize: 26 },
});
