import { useEffect } from 'react';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { withUniwind } from 'uniwind';

import { Box } from '@/components/gluestack/box';
import { Pressable } from '@/components/gluestack/pressable';
import { springs } from '@/theme';

import { Text } from './text';

const AView = withUniwind(Animated.View);

/** Equal-width tabs that switch or filter the list below them. */
export function Segmented<K extends string>({
  items,
  value,
  onChange,
}: {
  items: { key: K; label: string }[];
  value: K;
  onChange: (v: K) => void;
}) {
  return (
    <Box className="flex-row rounded-lg bg-muted p-1" accessibilityRole="tablist">
      {items.map((it) => (
        <SegmentItem key={it.key} label={it.label} active={it.key === value} onPress={() => onChange(it.key)} />
      ))}
    </Box>
  );
}

/**
 * Each segment owns a thumb that fades and settles in when selected (same idea as the tab bar lens).
 * A single sliding thumb would need `translateX`, which native RTL does not mirror.
 */
function SegmentItem({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const on = useSharedValue(active ? 1 : 0);
  useEffect(() => {
    on.set(withSpring(active ? 1 : 0, springs.select));
  }, [active, on]);
  const thumb = useAnimatedStyle(() => ({
    opacity: Math.max(0, Math.min(1, on.value)),
    transform: [{ scale: interpolate(on.value, [0, 1], [0.92, 1]) }],
  }));
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      className="min-h-11 flex-1 items-center justify-center rounded-md">
      <AView pointerEvents="none" className="absolute inset-0 rounded-md bg-card shadow-sm" style={thumb} />
      <Text variant="label" tone={active ? 'text' : 'textMuted'} align="center">
        {label}
      </Text>
    </Pressable>
  );
}
