import { useMutation } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { CircleAlert } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView } from 'react-native';

import { DayStrip, SlotGrid } from '@/components/booking-steps';
import { RestrictionNotice } from '@/components/restriction-notice';
import {
  Button,
  Card,
  Chip,
  ErrorState,
  Icon,
  Row,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
  Text,
  toast,
} from '@/components/ui';
import { useAvailability, useBooking, useInvalidateBookings, useMyRecord, useShop } from '@/hooks/queries';
import { useTransitionEnd } from '@/hooks/use-transition-end';
import { ar } from '@/i18n/ar';
import { api, type Slot } from '@/lib/api';
import { localDate } from '@/lib/dates';
import { errorCode, errorMessage } from '@/lib/errors';
import { formatRelativeDay, formatTime } from '@/lib/format';
import { radius } from '@/theme';
import { Box } from '@/components/gluestack/box';

export default function Reschedule() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const arrived = useTransitionEnd();
  const bookingQ = useBooking(id);
  const b = bookingQ.data;
  const shopQ = useShop(b?.shop.slug ?? '');
  const shop = shopQ.data;
  const sameDayOnly = useMyRecord().data?.restriction === 'SAME_DAY_ONLY';

  const [pickedBarber, setBarber] = useState<string>();
  const [pickedDate, setDate] = useState<string>();
  const [slot, setSlot] = useState<Slot>();
  const [tooLate, setTooLate] = useState(false);

  const barberId = pickedBarber ?? b?.barber.id;
  // every service of the booking (older bookings only have the one main service)
  const bookedIds = b?.services?.length
    ? b.services.flatMap((s) => s.serviceId ?? [])
    : b?.service
      ? [b.service.id]
      : [];
  const today = localDate(new Date(), b?.shop.timezone ?? 'Africa/Cairo');
  const date = sameDayOnly ? today : (pickedDate ?? (b ? localDate(b.startsAt, b.shop.timezone) : today));
  const availability = useAvailability(b?.shop.slug ?? '', { serviceIds: bookedIds, barberId, date });
  const invalidate = useInvalidateBookings();

  const save = useMutation({
    mutationFn: () =>
      api.bookings.reschedule(id, {
        startsAt: slot!.startsAt,
        barberId: barberId !== b!.barber.id ? barberId : undefined,
      }),
    onSuccess: async () => {
      await invalidate();
      toast(ar.bookings.rescheduled);
      router.back();
    },
    onError: (e) => {
      const code = errorCode(e);
      if (code === 'RESCHEDULE_TOO_LATE') return setTooLate(true);
      toast(errorMessage(e), 'error');
      if (['SLOT_TAKEN', 'SLOT_UNAVAILABLE', 'BARBER_UNAVAILABLE'].includes(code)) {
        setSlot(undefined);
        void availability.refetch();
      }
    },
  });

  const header = <ScreenHeader title={ar.bookings.reschedule} />;
  const error = bookingQ.error ?? shopQ.error;
  // the day strip and slot grid are many controls: they mount once the screen has arrived
  if (!arrived || !b || !shop) {
    return (
      <Screen header={header}>
        {error && (!b || !shop) ? (
          <ErrorState
            error={error}
            onRetry={() => {
              void bookingQ.refetch();
              void shopQ.refetch();
            }}
          />
        ) : (
          <Stack>
            <Skeleton height={76} radius={radius.xl} />
            <Skeleton height={220} radius={radius.xl} />
          </Stack>
        )}
      </Screen>
    );
  }

  if (tooLate || !b.canReschedule) {
    return (
      <Screen header={header}>
        <Card tone="muted">
          <Stack>
            <Row className="gap-3 items-start">
              <Icon icon={CircleAlert} tone="warning" />
              <Text className="flex-1">{ar.bookings.rescheduleTooLate}</Text>
            </Row>
            {b.canCancel && (
              <Button
                label={ar.bookings.cancelInstead}
                variant="danger"
                size="md"
                onPress={() => router.replace({ pathname: '/booking/[id]', params: { id: b.id, cancel: '1' } })}
              />
            )}
          </Stack>
        </Card>
      </Screen>
    );
  }

  const tz = b.shop.timezone;
  const team = shop.barbers.filter((x) => x.acceptsBookings && bookedIds.every((id) => x.services.some((o) => o.serviceId === id)));

  return (
    <Screen
      header={header}
      footer={
        <Button
          label={ar.bookings.rescheduleConfirm}
          disabled={!slot}
          loading={save.isPending}
          onPress={() => save.mutate()}
        />
      }>
      <Stack className="gap-5">
        <RestrictionNotice />

        <Box>
          <Text variant="caption" tone="textSubtle">
            {ar.bookings.rescheduleCurrent}
          </Text>
          <Text variant="bodyStrong">
            {formatRelativeDay(b.startsAt, tz)}، {formatTime(b.startsAt, tz)} {ar.book.with} {b.barber.displayName}
          </Text>
        </Box>

        {team.length > 1 && (
          <Stack className="gap-2">
            <Text variant="heading" accessibilityRole="header">
              {ar.book.chooseBarber}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2 py-1">
              {team.map((x) => (
                <Chip
                  key={x.id}
                  label={x.displayName}
                  selected={barberId === x.id}
                  onPress={() => {
                    setBarber(x.id);
                    setSlot(undefined);
                  }}
                />
              ))}
            </ScrollView>
          </Stack>
        )}

        <Stack className="gap-2">
          <Text variant="heading" accessibilityRole="header">
            {ar.book.chooseTime}
          </Text>
          <DayStrip
            shop={shop}
            value={date}
            sameDayOnly={sameDayOnly}
            onChange={(d) => {
              setDate(d);
              setSlot(undefined);
            }}
          />
        </Stack>

        <SlotGrid query={availability} tz={tz} value={slot?.startsAt} onChange={setSlot} />
      </Stack>
    </Screen>
  );
}
