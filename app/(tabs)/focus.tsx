import { StyleSheet, Text } from 'react-native';

import { ForestScreen } from '@/components/ui/ForestScreen';
import { tokens } from '@/theme/tokens';

// Built in the next step.
export default function FocusScreen() {
  return (
    <ForestScreen>
      <Text style={styles.title}>Focus</Text>
      <Text style={styles.muted}>Coming in the next step.</Text>
    </ForestScreen>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: tokens.font.black, fontSize: 32, color: tokens.text },
  muted: { fontFamily: tokens.font.regular, fontSize: 16, color: tokens.muted, marginTop: 8 },
});
