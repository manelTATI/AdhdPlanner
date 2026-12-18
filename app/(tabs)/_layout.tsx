import { Tabs } from 'expo-router';

import { CloudIcon, SproutIcon, SunIcon } from '@/components/ui/TabIcons';
import { tokens } from '@/theme/tokens';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: tokens.accent,
        tabBarInactiveTintColor: tokens.muted,
        tabBarLabelStyle: { fontFamily: tokens.font.bold, fontSize: 13 },
        tabBarStyle: {
          backgroundColor: tokens.tabBar,
          borderTopColor: tokens.glassBorder,
          paddingTop: 6,
        },
        sceneStyle: { backgroundColor: tokens.bgBottom },
      }}
    >
      <Tabs.Screen name="brain-dump" options={{ title: 'Brain dump', tabBarIcon: ({ color }) => <CloudIcon color={color} /> }} />
      <Tabs.Screen name="today" options={{ title: 'Today', tabBarIcon: ({ color }) => <SunIcon color={color} /> }} />
      <Tabs.Screen name="focus" options={{ title: 'Focus', tabBarIcon: ({ color }) => <SproutIcon color={color} /> }} />
    </Tabs>
  );
}
