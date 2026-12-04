import { Stack } from 'expo-router';

import { stackTransitions, useTheme } from '@/theme';

/** Shop mode: the tabs (النهارده / المحل) plus the setup screens pushed on top of them. */
export default function ShopLayout() {
  const { colors } = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        ...stackTransitions.push,
      }}>
      {/* listed first so it stays the stack's initial route */}
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="appointment/[id]" />
      <Stack.Screen name="hours" options={stackTransitions.form} />
      <Stack.Screen name="barber-hours" options={stackTransitions.form} />
    </Stack>
  );
}
