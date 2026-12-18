import { Redirect, Tabs } from 'expo-router';
import { useEffect, useState } from 'react';

import { TabBar } from '@/components/TabBar';
import { isAway, useStore } from '@/data/store';
import { colors } from '@/theme';

// The "is this a new app open?" check runs once per launch, not every time the tabs remount.
let openChecked = false;

export default function TabsLayout() {
  const guideSeen = useStore((s) => s.guideSeen);
  // Decide before registering the open (which updates lastOpenAt).
  const [away] = useState(() => !openChecked && isAway(useStore.getState().lastOpenAt));

  useEffect(() => {
    if (openChecked) return;
    openChecked = true;
    useStore.getState().registerOpen(); // also quietly moves old Today tasks to Someday after time away
  }, []);

  if (!guideSeen) return <Redirect href="/welcome-guide" />;
  if (away) return <Redirect href="/welcome-back" />;

  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}>
      <Tabs.Screen name="index" options={{ title: 'Today' }} />
      <Tabs.Screen name="brain-dump" options={{ title: 'Brain dump' }} />
      <Tabs.Screen name="focus" options={{ title: 'Focus' }} />
      <Tabs.Screen name="me" options={{ title: 'Me' }} />
    </Tabs>
  );
}
