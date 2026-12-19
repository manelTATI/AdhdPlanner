import { Redirect, Tabs } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";

import { MiniPlayer } from "@/components/MiniPlayer";
import { MenuEdgeSwipe, SideMenu } from "@/components/SideMenu";
import { TabBar } from "@/components/TabBar";
import { useAuth } from "@/data/auth";
import { isAway, useStore } from "@/data/store";
import { syncConfigured } from "@/lib/env";
import { colors } from "@/theme";

// The "is this a new app open?" check runs once per launch, not every time the tabs remount.
let openChecked = false;

export default function TabsLayout() {
  const guideSeen = useStore((s) => s.guideSeen);
  // Log in first (unless sync isn't set up in .env, or you chose to stay local).
  const needsLogin = useAuth(
    (s) => syncConfigured && !s.session && !s.localOnly,
  );
  // Decide before registering the open (which updates lastOpenAt).
  const [away] = useState(
    () => !openChecked && isAway(useStore.getState().lastOpenAt),
  );

  useEffect(() => {
    if (openChecked) return;
    openChecked = true;
    useStore.getState().registerOpen(); // also quietly moves old Today tasks to Someday after time away
  }, []);

  if (needsLogin) return <Redirect href="/login" />;
  if (!guideSeen) return <Redirect href="/welcome-guide" />;
  if (away) return <Redirect href="/welcome-back" />;

  return (
    <View style={{ flex: 1 }}>
      <Tabs
        tabBar={(props) => <TabBar {...props} />}
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: colors.bg },
        }}
      >
        <Tabs.Screen name="index" options={{ title: "Today" }} />
        <Tabs.Screen name="brain-dump" options={{ title: "Brain dump" }} />
        <Tabs.Screen name="focus" options={{ title: "Focus" }} />
        <Tabs.Screen name="relax" options={{ title: "Relax" }} />
        <Tabs.Screen name="me" options={{ title: "Me" }} />
        {/* Opens from the side menu and the bell on Today; not in the tab bar. */}
        <Tabs.Screen name="nudges" options={{ title: "Mochi's nudges", href: null }} />
      </Tabs>
      {/* The lofi mini player floats above the tab bar on every tab. */}
      <MiniPlayer />
      {/* Swipe right from the left edge, or tap ☰ on Today, to open the side menu. */}
      <MenuEdgeSwipe />
      <SideMenu />
    </View>
  );
}
