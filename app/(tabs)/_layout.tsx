import { Tabs } from 'expo-router';

import { tokens } from '@/theme/tokens';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarIconStyle: { display: 'none' },
        tabBarActiveTintColor: tokens.accent,
        tabBarInactiveTintColor: tokens.muted,
        tabBarLabelStyle: { fontFamily: tokens.font.bold, fontSize: 15 },
        tabBarStyle: { backgroundColor: tokens.bgBottom, borderTopColor: tokens.glassBorder },
        sceneStyle: { backgroundColor: tokens.bgBottom },
      }}
    >
      <Tabs.Screen name="brain-dump" options={{ title: 'Brain dump' }} />
      <Tabs.Screen name="today" options={{ title: 'Today' }} />
      <Tabs.Screen name="focus" options={{ title: 'Focus' }} />
    </Tabs>
  );
}
