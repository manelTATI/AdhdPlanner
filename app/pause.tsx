// "/pause": the iPhone's Shortcuts app opens this page when you open a distracting app.
// It works without logging in: Safari does not share the login of the Home Screen app.
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BreathBall } from '@/components/BreathBall';
import { MochiAvatar } from '@/components/MochiAvatar';
import { PrimaryButton, Screen, SecondaryButton } from '@/components/ui';
import { useAuth } from '@/data/auth';
import { useFocus } from '@/data/focus';
import { useStore } from '@/data/store';
import { useAwake } from '@/lib/useAwake';
import { colors, font } from '@/theme';

const IN = 4;
const OUT = 6;
const BREATHS = 3;

export default function PauseScreen() {
  const [step, setStep] = useState<'ask' | 'breathe' | 'done'>('ask');
  const focusing = useFocus((s) => s.mode === 'running' && s.endsAt != null && s.endsAt > Date.now());
  const guideSeen = useStore((s) => s.guideSeen);
  const known = useAuth((s) => !!s.session || s.localOnly) && guideSeen;

  return (
    <Screen scroll contentStyle={styles.content}>
      {step === 'ask' && (
        <>
          <MochiAvatar size={96} />
          <Text style={styles.title} accessibilityRole="header">
            Wait a second 🌱
          </Text>
          <Text style={styles.text}>{focusing ? 'Your plant is still growing. Do you want this app right now?' : 'Do you want this app right now, or did your thumb open it?'}</Text>
          <View style={styles.buttons}>
            <PrimaryButton title="Not now" onPress={() => setStep('done')} />
            <SecondaryButton title={`Take ${BREATHS} slow breaths`} onPress={() => setStep('breathe')} />
          </View>
          <Text style={styles.small}>Really need it? Turn this off in the Shortcuts app, under Automation. That is okay too.</Text>
        </>
      )}

      {step === 'breathe' && <Breaths onDone={() => setStep('done')} />}

      {step === 'done' && (
        <>
          <MochiAvatar size={96} mood="cheering" />
          <Text style={styles.title} accessibilityRole="header">
            Nice, you paused 💚
          </Text>
          <Text style={styles.text}>That is the hard part. Now go back to what matters to you.</Text>
          {known && (
            <View style={styles.buttons}>
              <PrimaryButton title={focusing ? 'Back to focus' : 'Open my planner'} onPress={() => router.replace(focusing ? '/focus' : '/')} />
            </View>
          )}
          {!known && <Text style={styles.small}>You can close this page and open the planner from your Home Screen.</Text>}
        </>
      )}
    </Screen>
  );
}

function Breaths({ onDone }: { onDone: () => void }) {
  const [second, setSecond] = useState(0);
  useAwake(true);
  useEffect(() => {
    const startedAt = Date.now();
    const timer = setInterval(() => setSecond(Math.floor((Date.now() - startedAt) / 1000)), 200);
    return () => clearInterval(timer);
  }, []);
  const finished = second >= BREATHS * (IN + OUT);
  useEffect(() => {
    if (finished) onDone();
  }, [finished, onDone]);

  const at = second % (IN + OUT);
  const breathingIn = at < IN;
  const breath = Math.min(BREATHS, Math.floor(second / (IN + OUT)) + 1);
  return (
    <>
      <BreathBall scale={breathingIn ? 1 : 0.62} seconds={breathingIn ? IN : OUT}>
        <Text style={styles.phase} accessibilityLiveRegion="polite">
          {breathingIn ? 'Breathe in' : 'Breathe out'}
        </Text>
        <Text style={styles.count}>{breathingIn ? IN - at : IN + OUT - at}</Text>
      </BreathBall>
      <Text style={styles.text}>
        Breath {breath} of {BREATHS}
      </Text>
      <View style={styles.buttons}>
        <SecondaryButton title="I'm okay now" onPress={onDone} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 18 },
  title: { fontFamily: font[800], fontSize: 26, color: colors.text, textAlign: 'center' },
  text: { fontFamily: font[600], fontSize: 17, lineHeight: 24, color: colors.textSoft, textAlign: 'center', maxWidth: 320 },
  small: { fontFamily: font[600], fontSize: 14, lineHeight: 20, color: colors.textMuted, textAlign: 'center', maxWidth: 320 },
  buttons: { alignSelf: 'stretch', gap: 10, marginTop: 6 },
  phase: { fontFamily: font[800], fontSize: 17, color: '#0F2A1F' },
  count: { fontFamily: font[800], fontSize: 28, color: '#0F2A1F', fontVariant: ['tabular-nums'] },
});
