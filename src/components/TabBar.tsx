// Custom tab bar: 5 equal tabs, 24 px icon over a 12 px label. Active = yellow.
import type { Tabs } from 'expo-router';
import { Leaf, Lightbulb, ListChecks, Timer, User, type LucideIcon } from 'lucide-react-native';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, font } from '@/theme';

type BottomTabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const ICONS: Record<string, LucideIcon> = { index: ListChecks, 'brain-dump': Lightbulb, focus: Timer, relax: Leaf, me: User };

/** Height of the tab bar, including the home-indicator space. The mini player sits 10 px above it. */
export const tabBarHeight = (insetBottom: number) => 84 + Math.max(0, insetBottom - 10);

export function TabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { height: tabBarHeight(insets.bottom), paddingBottom: Math.max(10, insets.bottom) }]}>
      {state.routes.map((route, index) => {
        if (!ICONS[route.name]) return null; // hidden screens such as Nudges
        const active = state.index === index;
        const { options } = descriptors[route.key];
        const label = options.title ?? route.name;
        const Icon = ICONS[route.name];
        const color = active ? colors.yellow : colors.textMuted;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={label}
            onPress={() => {
              const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!active && !event.defaultPrevented) navigateToTab(route.key);
            }}
            style={styles.tab}
          >
            <Icon size={24} color={color} strokeWidth={2.2} />
            <Text style={[styles.label, { color, fontFamily: active ? font[800] : font[700] }]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: colors.bgDeep,
    borderTopWidth: 1,
    borderTopColor: colors.cardStrong,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 44 },
  label: { fontSize: 12 },
});
