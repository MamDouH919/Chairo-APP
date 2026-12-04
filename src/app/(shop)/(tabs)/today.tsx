import { router } from 'expo-router';
import { CalendarClock, Phone, UserRoundSearch } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Linking } from 'react-native';

import { Box } from '@/components/gluestack/box';
import { Pressable } from '@/components/gluestack/pressable';
import { BookingCardSkeleton, StatusBadge } from '@/components/booking-card';
import { ShopHeader } from '@/components/shop-header';
import { Card, EmptyState, ErrorState, Icon, ListReveal, LoadMore, Row, Screen, Segmented, Stack, Text } from '@/components/ui';
import { env } from '@/config/env';
import { useShopWeek } from '@/hooks/manage';
import { ar } from '@/i18n/ar';
import type { BookingStatus, StaffBooking } from '@/lib/api';
import { localDate } from '@/lib/dates';
import { ApiError } from '@/lib/api/http';
import { cancelReasonText, formatPhone, formatRelativeDay, formatTime, serviceLabel } from '@/lib/format';
import { useCurrentMembership, useMode } from '@/stores/mode';

type Item = { type: 'day'; key: string; at: string; count: number } | { type: 'booking'; key: string; b: StaffBooking };

type Filter = 'all' | 'upcoming' | 'inShop' | 'finished' | 'cancelled';

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: ar.staff.filters.all },
  { key: 'upcoming', label: ar.staff.filters.upcoming },
  { key: 'inShop', label: ar.staff.filters.inShop },
  { key: 'finished', label: ar.staff.filters.finished },
  { key: 'cancelled', label: ar.staff.filters.cancelled },
];

/** The tab each status falls under; a new status won't compile until it gets one. */
const FILTER_OF: Record<BookingStatus, Filter> = {
  BOOKED: 'upcoming',
  CONFIRMED: 'upcoming',
  UNCONFIRMED: 'upcoming',
  ARRIVED: 'inShop',
  IN_PROGRESS: 'inShop',
  DONE: 'finished',
  NO_SHOW: 'finished',
  CANCELLED: 'cancelled',
};

/** Bookings are already sorted by start time, so grouping is one pass over shop-local dates. */
function groupByDay(bookings: StaffBooking[]): Item[] {
  const days = new Map<string, StaffBooking[]>();
  for (const b of bookings) {
    const day = localDate(b.startsAt, env.timezone);
    days.set(day, [...(days.get(day) ?? []), b]);
  }
  return [...days.entries()].flatMap(([day, rows]) => [
    { type: 'day' as const, key: `day:${day}`, at: rows[0].startsAt, count: rows.length },
    ...rows.map((b) => ({ type: 'booking' as const, key: b.id, b })),
  ]);
}

/** "النهارده" tab: today and the next 6 days, grouped by day, with who booked each slot. */
export default function Today() {
  const m = useCurrentMembership();
  const shopId = m?.shopId ?? '';
  const isOwner = m?.role === 'OWNER';

  const q = useShopWeek(shopId);
  const [filter, setFilter] = useState<Filter>('all');
  const items = useMemo(
    () => groupByDay((q.data ?? []).filter((b) => {
          const f = FILTER_OF[b.status];
          // a cancelled slot is free again: it only shows in its own tab
          return filter === 'all' ? f !== 'cancelled' : f === filter;
        })),
    [q.data, filter],
  );
  const noChair = m?.role === 'BARBER' && !m.barberId;

  // The owner took away his login while the app was open: leave the shop instead of showing old bookings.
  const removed = q.error instanceof ApiError && q.error.code === 'NOT_SHOP_MEMBER';
  useEffect(() => {
    if (removed)
      void useMode
        .getState()
        .resolve()
        .then(() => router.replace('/'));
  }, [removed]);

  return (
    <Screen
      edgeBottom={false}
      header={
        <>
          <ShopHeader />
          {noChair ? null : (
            <Box className="w-full max-w-170 self-center px-5 pb-2">
              <Segmented items={FILTERS} value={filter} onChange={setFilter} />
            </Box>
          )}
        </>
      }
      onRefresh={() => (noChair ? useMode.getState().resolve() : q.refetch())}
      contentStyle={{ paddingTop: 12 }}
      list={{
        data: items,
        // keyed by filter too: switching tabs replays the entrance
        keyExtractor: (it: Item) => `${filter}:${it.key}`,
        renderItem: ({ item, index }: { item: Item; index: number }) =>
          item.type === 'day' ? (
            <DayHeader at={item.at} count={item.count} first={index === 0} />
          ) : (
            <ListReveal index={index}>
              <BookingRow b={item.b} showBarber={isOwner} />
            </ListReveal>
          ),
        ItemSeparatorComponent: () => <Box className="h-2" />,
        ListEmptyComponent: noChair ? (
          <Box className="pt-12">
            <EmptyState icon={UserRoundSearch} title={ar.manage.noChairTitle} hint={ar.manage.noChairHint} />
          </Box>
        ) : q.isPending ? (
          <Stack>
            <BookingCardSkeleton />
            <BookingCardSkeleton />
          </Stack>
        ) : !q.data ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : filter !== 'all' ? (
          // more pages may still hold a match: leave only the "load more" button
          q.hasNextPage ? undefined : (
            <Box className="pt-12">
              <EmptyState icon={CalendarClock} title={ar.staff.emptyFilter} hint={ar.staff.emptyFilterHint} />
            </Box>
          )
        ) : (
          <Box className="pt-12">
            <EmptyState icon={CalendarClock} title={ar.staff.emptyBookings} hint={ar.staff.emptyBookingsHint} />
          </Box>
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

function DayHeader({ at, count, first }: { at: string; count: number; first: boolean }) {
  return (
    <Row className={`items-end justify-between pb-1 ${first ? '' : 'pt-5'}`}>
      <Text variant="heading" accessibilityRole="header">
        {formatRelativeDay(at, env.timezone)}
      </Text>
      <Text variant="caption" tone="textMuted">
        {ar.staff.dayCount(count)}
      </Text>
    </Row>
  );
}

function BookingRow({ b, showBarber }: { b: StaffBooking; showBarber: boolean }) {
  const name = b.customer.name ?? ar.staff.walkInName;
  const phone = b.customer.phone;
  const reason = cancelReasonText(b);
  return (
    <Card
      onPress={() => router.push({ pathname: '/appointment/[id]', params: { id: b.id } })}
      accessibilityLabel={`${name}، ${formatTime(b.startsAt, env.timezone)}، ${serviceLabel(b)}${reason ? `، ${ar.bookings.cancelReasonOf(reason)}` : ''}`}>
      <Row className="items-start gap-3">
        <Box className="min-h-14 w-19 items-center justify-center rounded-md bg-primary/10 py-2">
          <Text variant="bodyStrong" tone="onPrimarySoft" align="center">
            {formatTime(b.startsAt, env.timezone)}
          </Text>
        </Box>
        <Box className="flex-1 gap-0.5">
          <Row className="justify-between gap-2">
            <Text variant="bodyStrong" numberOfLines={1} className="flex-1">
              {name}
            </Text>
            <StatusBadge status={b.status} />
          </Row>
          <Text variant="caption" tone="textMuted" numberOfLines={1}>
            {serviceLabel(b)}
            {showBarber ? ` · ${ar.staff.chairOf(b.barberName)}` : ''}
          </Text>
          {reason ? (
            <Text variant="caption" tone="danger" numberOfLines={2}>
              {ar.bookings.cancelReasonOf(reason)}
            </Text>
          ) : null}
          {b.note ? (
            <Text variant="caption" tone="textSubtle" numberOfLines={1}>
              {b.note}
            </Text>
          ) : null}
        </Box>
        {phone ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${ar.shop.call} ${formatPhone(phone)}`}
            hitSlop={8}
            onPress={() => void Linking.openURL(`tel:${phone}`)}
            className="size-11 items-center justify-center rounded-full bg-muted">
            <Icon icon={Phone} size={18} tone="textMuted" />
          </Pressable>
        ) : null}
      </Row>
    </Card>
  );
}
