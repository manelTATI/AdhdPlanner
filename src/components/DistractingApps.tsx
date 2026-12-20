// "My distracting apps" on Focus: choose your own list, then a short guide to block them with the phone itself.
import { ChevronLeft, ChevronRight, PhoneOff } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { listApps, MAX_APP_NAME, SUGGESTED_APPS, useDistractions } from '@/data/distractions';
import { phoneKind, type PhoneKind } from '@/lib/homeScreen';
import { colors, font, radius } from '@/theme';

import { Chip, PrimaryButton, SecondaryButton, Sheet } from './ui';

const GUIDE: Record<PhoneKind, { label: string; steps: string[]; note: string }> = {
  iphone: {
    label: 'iPhone',
    steps: [
      'Open Settings, then Screen Time. Turn it on if it asks.',
      'Tap App Limits, then Add Limit.',
      'Choose your apps, then tap Next.',
      'Pick how much time a day is okay, then tap Add.',
    ],
    note: 'When the time is used up, the app is paused until midnight. You can change or delete the limit any time.',
  },
  android: {
    label: 'Android',
    steps: [
      'Open Settings, then Digital Wellbeing & parental controls.',
      'Tap Focus mode.',
      'Choose your apps.',
      'Tap Turn on now when you start to focus, and turn it off after.',
    ],
    note: 'Paused apps do not open and send no notifications. The names can be a little different on your phone.',
  },
};

export function DistractingApps() {
  const { apps, add, remove } = useDistractions();
  const [open, setOpen] = useState(false);
  const [guide, setGuide] = useState(false);
  const [phone, setPhone] = useState<PhoneKind>(() => phoneKind() ?? 'iphone');
  const [draft, setDraft] = useState('');

  const addDraft = () => {
    add(draft);
    setDraft('');
  };
  const choices = [...SUGGESTED_APPS, ...apps.filter((a) => !SUGGESTED_APPS.includes(a))];

  return (
    <>
      <Pressable
        onPress={() => {
          setGuide(false);
          setOpen(true);
        }}
        accessibilityRole="button"
        style={({ pressed }) => [styles.card, pressed && { opacity: 0.9 }]}
      >
        <PhoneOff size={22} color={colors.textSoft} strokeWidth={2.2} />
        <View style={styles.cardText}>
          <Text style={styles.cardTitle}>My distracting apps</Text>
          <Text style={styles.cardSub} numberOfLines={1}>
            {apps.length > 0 ? listApps(apps) : 'Choose the apps that pull you away'}
          </Text>
        </View>
        <ChevronRight size={22} color={colors.textSoft} strokeWidth={2.2} />
      </Pressable>

      <Sheet visible={open} onClose={() => setOpen(false)}>
        {guide ? (
          <View style={styles.body}>
            <View style={styles.titleRow}>
              <Pressable onPress={() => setGuide(false)} accessibilityRole="button" accessibilityLabel="Back to my apps" style={styles.back}>
                <ChevronLeft size={24} color={colors.text} strokeWidth={2.2} />
              </Pressable>
              <Text style={[styles.title, styles.flex]} accessibilityRole="header">
                Block them for free
              </Text>
              <View style={styles.back} />
            </View>
            <Text style={styles.hint}>Your phone can do this by itself{apps.length > 0 ? ` for ${listApps(apps)}` : ''}. You only set it up once.</Text>
            <View style={styles.row}>
              {(Object.keys(GUIDE) as PhoneKind[]).map((k) => (
                <Chip key={k} label={GUIDE[k].label} selected={phone === k} onPress={() => setPhone(k)} style={styles.flex} />
              ))}
            </View>
            {GUIDE[phone].steps.map((text, i) => (
              <View key={text} style={styles.row}>
                <View style={styles.number}>
                  <Text style={styles.numberText}>{i + 1}</Text>
                </View>
                <Text style={styles.step}>{text}</Text>
              </View>
            ))}
            <Text style={styles.hint}>{GUIDE[phone].note}</Text>
            <PrimaryButton title="Got it" onPress={() => setOpen(false)} />
          </View>
        ) : (
          <View style={styles.body}>
            <Text style={styles.title} accessibilityRole="header">
              What pulls you away?
            </Text>
            <Text style={styles.hint}>Tap your apps. Mochi will remind you they can wait when you start to focus.</Text>
            <ScrollView style={styles.choices} contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
              {choices.map((a) => {
                const on = apps.includes(a);
                return <Chip key={a} label={a} selected={on} onPress={() => (on ? remove(a) : add(a))} />;
              })}
            </ScrollView>
            <View style={styles.row}>
              <TextInput
                value={draft}
                onChangeText={setDraft}
                onSubmitEditing={addDraft}
                placeholder="Another app"
                placeholderTextColor={colors.textMuted}
                accessibilityLabel="Another app"
                autoCorrect={false}
                returnKeyType="done"
                maxLength={MAX_APP_NAME}
                style={styles.input}
              />
              <SecondaryButton title="Add" onPress={addDraft} style={styles.addButton} />
            </View>
            <SecondaryButton title="How to block them" onPress={() => setGuide(true)} />
            <PrimaryButton title="Done" onPress={() => setOpen(false)} />
          </View>
        )}
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.card,
    padding: 14,
  },
  cardText: { flex: 1, gap: 2 },
  cardTitle: { fontFamily: font[700], fontSize: 15, color: colors.text },
  cardSub: { fontFamily: font[600], fontSize: 13, color: colors.textMuted },
  body: { gap: 14 },
  flex: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center' },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: font[800], fontSize: 18, color: colors.text, textAlign: 'center' },
  hint: { fontFamily: font[600], fontSize: 14, lineHeight: 20, color: colors.textSoft, textAlign: 'center' },
  choices: { maxHeight: 220, flexGrow: 0 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: {
    flex: 1,
    minWidth: 0,
    height: 56,
    backgroundColor: colors.bgDeep,
    borderWidth: 2,
    borderColor: colors.line,
    borderRadius: 16,
    paddingHorizontal: 14,
    fontFamily: font[700],
    fontSize: 16,
    color: colors.text,
    outlineWidth: 0,
  },
  addButton: { width: 84 },
  number: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.bgDeep, alignItems: 'center', justifyContent: 'center' },
  numberText: { fontFamily: font[800], fontSize: 15, color: colors.green },
  step: { flex: 1, fontFamily: font[700], fontSize: 16, lineHeight: 22, color: colors.text },
});
