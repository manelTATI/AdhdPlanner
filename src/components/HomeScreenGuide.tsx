// "Add to Home Screen": a small card on Today (until you answer it) and the how-to itself, also in Settings.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/data/auth';
import { selectName, useStore } from '@/data/store';
import { syncConfigured } from '@/lib/env';
import { canAddToHomeScreen, type PhoneKind } from '@/lib/homeScreen';
import { colors, font } from '@/theme';

import { MochiAvatar } from './MochiAvatar';
import { Card, PrimaryButton, SecondaryButton, Sheet } from './ui';

const ANSWERED_KEY = 'adhd-planner/home-screen-card';

const STEPS: Record<PhoneKind, string[]> = {
  iphone: [
    'Open this page in Safari.',
    'Tap the Share button (a square with an arrow up). If you don’t see it, tap ••• first.',
    'Scroll down and tap “Add to Home Screen”.',
    'Tap “Add”. Mochi is now on your Home Screen.',
  ],
  android: ['Open this page in Chrome.', 'Tap the ⋮ menu at the top.', 'Tap “Add to Home screen” or “Install app”.', 'Tap “Install” or “Add”. Mochi is now on your Home Screen.'],
};

export function HomeScreenCard() {
  const [phone] = useState(canAddToHomeScreen);
  const nameDone = useStore((s) => s.nameAsked || !!selectName(s)); // one question at a time
  const [answered, setAnswered] = useState(true);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (phone) void AsyncStorage.getItem(ANSWERED_KEY).then((v) => setAnswered(v != null), () => {});
  }, [phone]);

  if (!phone) return null;

  const answer = () => {
    setAnswered(true);
    void AsyncStorage.setItem(ANSWERED_KEY, '1').catch(() => {});
  };

  return (
    <>
      {nameDone && !answered && (
        <Card style={styles.card}>
          <View style={styles.row}>
            <MochiAvatar size={36} />
            <View style={styles.flex}>
              <Text style={styles.cardTitle}>Keep me on your phone?</Text>
              <Text style={styles.hint}>Full screen, one tap away. It&apos;s free.</Text>
            </View>
          </View>
          <View style={styles.row}>
            <SecondaryButton title="Not now" onPress={answer} style={styles.flex} />
            <PrimaryButton
              title="Show me how"
              onPress={() => {
                answer();
                setOpen(true);
              }}
              style={styles.flex}
            />
          </View>
        </Card>
      )}
      <HomeScreenSheet phone={phone} visible={open} onClose={() => setOpen(false)} />
    </>
  );
}

export function HomeScreenSheet({ phone, visible, onClose }: { phone: PhoneKind; visible: boolean; onClose: () => void }) {
  const loggedIn = useAuth((s) => s.session != null);
  return (
    <Sheet visible={visible} onClose={onClose}>
      <View style={styles.sheet}>
        <Text style={styles.title} accessibilityRole="header">
          Add to Home Screen
        </Text>
        {STEPS[phone].map((text, i) => (
          <View key={text} style={styles.row}>
            <View style={styles.number}>
              <Text style={styles.numberText}>{i + 1}</Text>
            </View>
            <Text style={styles.step}>{text}</Text>
          </View>
        ))}
        {syncConfigured && (
          // On iPhone, the Home Screen app does not share Safari's saved data.
          <Text style={styles.hint}>
            {loggedIn
              ? 'You may need to log in once more in the new app. Your tasks come with you.'
              : 'Log in or create your account first, so your tasks come with you.'}
          </Text>
        )}
        {syncConfigured && !loggedIn && (
          <SecondaryButton
            title="Log in first"
            onPress={() => {
              onClose();
              router.push('/login');
            }}
          />
        )}
        <PrimaryButton title="Got it" onPress={onClose} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  flex: { flex: 1 },
  cardTitle: { fontFamily: font[800], fontSize: 17, color: colors.text },
  hint: { fontFamily: font[600], fontSize: 14, lineHeight: 20, color: colors.textSoft },
  sheet: { gap: 14 },
  title: { fontFamily: font[800], fontSize: 18, color: colors.text, textAlign: 'center' },
  number: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.bgDeep, alignItems: 'center', justifyContent: 'center' },
  numberText: { fontFamily: font[800], fontSize: 15, color: colors.green },
  step: { flex: 1, fontFamily: font[700], fontSize: 16, lineHeight: 22, color: colors.text },
});
