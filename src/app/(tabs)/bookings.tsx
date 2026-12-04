import { router } from 'expo-router';
import { CalendarPlus, History } from 'lucide-react-native';
import { useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Box } from '@/components/gluestack/box';

import { BookingCard, BookingCardSkeleton } from '@/components/booking-card';
import { EmptyState, ErrorState, ListReveal, LoadMore, Screen, Segmented, Stack, Text } from '@/components/ui';
import { useMyBookings } from '@/hooks/queries';
import { ar } from '@/i18n/ar';
import { space } from '@/theme';

type Scope = 'upcoming' | 'past';

const SCOPES: { key: Scope; label: string }[] = [
  { key: 'upcoming', label: ar.bookings.upcoming },
  { key: 'past', label: ar.bookings.past },
];

const BookingGap = () => <Box className="h-3" />;

export default function Bookings() {
  const insets = useSafeAreaInsets();
  const [scope, setScope] = useState<Scope>('upcoming');
  const q = useMyBookings(scope);

  return (
    <Screen
      edgeBottom={false}
      header={
        <Box className="w-full max-w-170 gap-4 self-center px-5" style={{ paddingTop: insets.top + 16 }}>
          <Text variant="title" accessibilityRole="header">
            {ar.tabs.bookings}
          </Text>
          <Segmented items={SCOPES} value={scope} onChange={setScope} />
        </Box>
      }
      onRefresh={() => q.refetch()}
      contentStyle={{ paddingTop: space.lg }}
      list={{
        data: q.data ?? [],
        // keyed by scope too: switching the segment replays the entrance for the new list
        keyExtractor: (b) => `${scope}:${b.id}`,
        renderItem: ({ item, index }) => (
          <ListReveal index={index}>
            <BookingCard booking={item} />
          </ListReveal>
        ),
        ItemSeparatorComponent: BookingGap,
        ListEmptyComponent: q.isPending ? (
          <Stack>
            <BookingCardSkeleton />
            <BookingCardSkeleton />
            <BookingCardSkeleton />
          </Stack>
        ) : !q.data ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : scope === 'upcoming' ? (
          <EmptyState
            icon={CalendarPlus}
            title={ar.bookings.emptyUpcoming}
            hint={ar.bookings.emptyUpcomingHint}
            action={{ label: ar.bookings.browse, onPress: () => router.navigate('/home') }}
          />
        ) : (
          <EmptyState icon={History} title={ar.bookings.emptyPast} />
        ),
        ListFooterComponent: q.data?.length ? (
          <Box className="pt-3">
            <LoadMore query={q} />
          </Box>
        ) : undefined,
      }}
    />
  );
}
