import { Image } from 'expo-image';
import { Tabs } from 'expo-router';
import { Bell, CalendarDays, House, UserRound, type LucideIcon } from 'lucide-react-native';
import { type ColorValue } from 'react-native';

import { FloatingTabBar } from '@/components/floating-tab-bar';
import { useUnreadCount } from '@/hooks/queries';
import { ar } from '@/i18n/ar';
import { useAuth } from '@/stores/auth';
import { iconStroke, motion, useTheme } from '@/theme';

const tabIcon = (Glyph: LucideIcon) =>
  function TabIcon({ color, focused }: { color: ColorValue; focused: boolean }) {
    return <Glyph size={24} color={color as string} strokeWidth={focused ? 2.3 : iconStroke} />;
  };

export default function TabsLayout() {
  const unread = useUnreadCount().data ?? 0;
  const { colors } = useTheme();

  return (
    <Tabs
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        // Tabs are peers, not a hierarchy: a quick cross-fade (direction-neutral, so RTL-safe) instead of a slide.
        animation: 'fade',
        transitionSpec: { animation: 'timing', config: { duration: motion.tabFade } },
        sceneStyle: { backgroundColor: colors.background },
      }}>
      <Tabs.Screen name="home" options={{ title: ar.tabs.home, tabBarIcon: tabIcon(House) }} />
      <Tabs.Screen name="bookings" options={{ title: ar.tabs.bookings, tabBarIcon: tabIcon(CalendarDays) }} />
      <Tabs.Screen
        name="notifications"
        options={{
          title: ar.tabs.notifications,
          tabBarIcon: tabIcon(Bell),
          tabBarBadge: unread > 0 ? (unread > 9 ? '9+' : unread) : undefined,
        }}
      />
      <Tabs.Screen name="account" options={{ title: ar.tabs.account, tabBarIcon: AccountTabIcon }} />
    </Tabs>
  );
}

/** The user's photo once they have one (ringed in the tab colour when focused), otherwise the generic glyph. */
function AccountTabIcon({ color, focused }: { color: ColorValue; focused: boolean }) {
  const avatarUrl = useAuth((s) => s.user?.avatarUrl);
  if (!avatarUrl) return <UserRound size={24} color={color as string} strokeWidth={focused ? 2.3 : iconStroke} />;
  return (
    <Image
      source={avatarUrl}
      accessible={false}
      contentFit="cover"
      transition={150}
      style={{ width: 26, height: 26, borderRadius: 13, borderWidth: focused ? 2 : 0, borderColor: color }}
    />
  );
}
