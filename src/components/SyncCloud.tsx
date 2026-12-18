// The tiny cloud in the Me header: green when synced, muted when offline (still saved on this device),
// gently spinning while syncing. Tap it for the details and to log in or out. Never a scary error.
import { router } from 'expo-router';
import { Cloud } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { hasUnsyncedChanges, logOut, useAuth } from '@/data/auth';
import { useSyncStatus } from '@/data/sync';
import { syncConfigured } from '@/lib/env';
import { colors, font } from '@/theme';

import { PrimaryButton, SecondaryButton, Sheet } from './ui';

const TEXT = {
  synced: 'All synced. Your tasks are the same on your phone and laptop.',
  syncing: 'Syncing your tasks…',
  offline: 'Saved on this device. It syncs by itself when you are back online.',
  local: 'Saved on this device.',
} as const;

export function SyncCloud() {
  const status = useSyncStatus((s) => s.status);
  const email = useAuth((s) => s.session?.user.email ?? null);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<'info' | 'confirm' | 'unsynced'>('info');
  const reduceMotion = useReducedMotion();

  const spin = useSharedValue(0);
  useEffect(() => {
    if (status === 'syncing' && !reduceMotion) {
      spin.set(withRepeat(withTiming(360, { duration: 1400, easing: Easing.linear }), -1, false));
    } else {
      cancelAnimation(spin);
      spin.set(withTiming(0, { duration: 200 }));
    }
  }, [status, reduceMotion, spin]);
  const spinStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.get()}deg` }] }));

  const color = status === 'synced' ? colors.green : status === 'syncing' ? colors.textSoft : colors.textMuted;
  const close = () => {
    setOpen(false);
    setStep('info');
  };

  const askLogOut = async () => {
    setStep((await hasUnsyncedChanges()) ? 'unsynced' : 'confirm');
  };
  const doLogOut = async () => {
    close();
    await logOut();
    router.replace('/login');
  };

  const label = email ? `Sync: ${status === 'synced' ? 'synced' : status === 'syncing' ? 'syncing' : 'saved on this device'}` : 'Saved on this device';

  return (
    <>
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={label} style={styles.button} hitSlop={4}>
        <Animated.View style={spinStyle}>
          <Cloud size={22} color={color} strokeWidth={2.2} />
        </Animated.View>
      </Pressable>

      <Sheet visible={open} onClose={close}>
        {step === 'info' && (
          <View style={styles.body}>
            <Text style={styles.title}>{email ? '☁️ Sync' : '📱 On this device'}</Text>
            <Text style={styles.text}>{email ? TEXT[status] : TEXT.local}</Text>
            {email ? (
              <>
                <Text style={styles.small}>Logged in as {email}</Text>
                <SecondaryButton title="Log out" onPress={askLogOut} />
              </>
            ) : syncConfigured ? (
              <>
                <Text style={styles.small}>Log in to keep your tasks on your phone and laptop.</Text>
                <PrimaryButton
                  title="Log in"
                  onPress={() => {
                    close();
                    router.push('/login');
                  }}
                />
              </>
            ) : null}
          </View>
        )}
        {step === 'confirm' && (
          <View style={styles.body}>
            <Text style={styles.title}>Log out?</Text>
            <Text style={styles.text}>Your tasks stay safe in your account.</Text>
            <PrimaryButton title="Log out" onPress={doLogOut} />
            <SecondaryButton title="Stay logged in" onPress={close} />
          </View>
        )}
        {step === 'unsynced' && (
          <View style={styles.body}>
            <Text style={styles.title}>Almost saved 🌱</Text>
            <Text style={styles.text}>
              A few changes are still only on this device. Connect to the internet for a moment so they reach your account.
            </Text>
            <PrimaryButton title="Stay logged in" onPress={close} />
            <SecondaryButton title="Log out anyway" onPress={doLogOut} />
          </View>
        )}
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  button: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  body: { gap: 12 },
  title: { fontFamily: font[800], fontSize: 20, color: colors.text },
  text: { fontFamily: font[400], fontSize: 16, lineHeight: 22, color: colors.textSoft },
  small: { fontFamily: font[600], fontSize: 14, color: colors.textMuted },
});
