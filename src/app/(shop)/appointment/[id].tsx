import { router, useLocalSearchParams } from 'expo-router';
import { CalendarClock, CircleCheck, MessageCircle, Phone, QrCode, Scissors, StickyNote, UserRound } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Image, Linking } from 'react-native';

import { Box } from '@/components/gluestack/box';
import { StatusBadge } from '@/components/booking-card';
import { NoteSheet } from '@/components/note-sheet';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Icon,
  Reveal,
  Row,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
  Text,
  toast,
} from '@/components/ui';
import { env } from '@/config/env';
import { useCheckinQr, useShopWeek, useStaffBookingActions } from '@/hooks/manage';
import { ar } from '@/i18n/ar';
import type { StaffAction, StaffBooking } from '@/lib/api';
import { canCheckIn } from '@/lib/booking-actions';
import { errorMessage } from '@/lib/errors';
import {
  cancelReasonText,
  formatDuration,
  formatPhone,
  formatPrice,
  formatRelativeDay,
  formatTime,
  serviceLabel,
  whatsappUrl,
} from '@/lib/format';
import { useCurrentMembership } from '@/stores/mode';
import { radius } from '@/theme';

const t = ar.staff.appt;
const PENDING = ['BOOKED', 'CONFIRMED', 'UNCONFIRMED'];

/** Booking details for barber / owner. Read from the week list's cache, so it opens instantly and stays in sync. */
export default function AppointmentDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const m = useCurrentMembership();
  const shopId = m?.shopId ?? '';
  const q = useShopWeek(shopId);
  const { act, cancel } = useStaffBookingActions(shopId, id);
  const [askCancel, setAskCancel] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const { refetch } = q;

  const found = q.data?.find((x) => x.id === id);
  // the API refuses to start an app booking until the customer scans the code
  const needsScan =
    !!found?.checkinRequired && !found.customerCheckedInAt && [...PENDING, 'ARRIVED'].includes(found.status);
  const scanOpen = needsScan && canCheckIn(found, now);

  // while waiting: follow the clock, and once the code is on screen notice the scan quickly
  useEffect(() => {
    if (!needsScan) return;
    const timer = setInterval(() => {
      setNow(new Date());
      if (scanOpen) void refetch();
    }, 4_000);
    return () => clearInterval(timer);
  }, [needsScan, scanOpen, refetch]);

  const header = <ScreenHeader title={t.title} />;
  const b = found;

  if (q.isPending) {
    return (
      <Screen header={header}>
        <Stack>
          <Skeleton height={180} radius={radius.xl} />
          <Skeleton height={160} radius={radius.xl} />
        </Stack>
      </Screen>
    );
  }
  if (!q.data) {
    return (
      <Screen header={header}>
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      </Screen>
    );
  }
  // gone from the list: outside this week
  if (!b) {
    return (
      <Screen header={header}>
        <Box className="pt-12">
          <EmptyState icon={CalendarClock} title={t.notFound} action={{ label: ar.common.back, onPress: () => router.back() }} />
        </Box>
      </Screen>
    );
  }

  const run = (action: StaffAction) =>
    act.mutate(action, { onError: (e) => toast(errorMessage(e), 'error') });

  const cancelReason = cancelReasonText(b);
  const cancelledBy = b.cancelledBy ? t.cancelledBy[b.cancelledBy] : null;
  const pending = PENDING.includes(b.status);
  const canStart = pending || b.status === 'ARRIVED';
  const footer = needsScan ? (
    <Button label={t.startLocked} disabled />
  ) : canStart && b.checkinRequired ? (
    <Button label={t.start} loading={act.isPending} onPress={() => run('start')} />
  ) : pending ? (
    <Row className="gap-2">
      <Box className="flex-1">
        <Button label={t.arrive} loading={act.isPending} onPress={() => run('arrive')} />
      </Box>
      <Box className="flex-1">
        <Button label={t.start} variant="outline" disabled={act.isPending} onPress={() => run('start')} />
      </Box>
    </Row>
  ) : b.status === 'ARRIVED' ? (
    <Row className="gap-2">
      <Box className="flex-1">
        <Button label={t.start} loading={act.isPending} onPress={() => run('start')} />
      </Box>
      <Box className="flex-1">
        <Button label={t.finish} variant="outline" disabled={act.isPending} onPress={() => run('finish')} />
      </Box>
    </Row>
  ) : b.status === 'IN_PROGRESS' ? (
    <Button label={t.finish} loading={act.isPending} onPress={() => run('finish')} />
  ) : undefined;

  return (
    <Screen header={header} footer={footer} onRefresh={() => q.refetch()}>
      <Stack className="gap-6">
        <Reveal>
          <Hero b={b} />
        </Reveal>

        {cancelReason ? (
          <Reveal>
            <Card className="gap-1">
              <Text variant="caption" tone="danger">
                {ar.bookings.cancelReason}
                {cancelledBy ? ` (${cancelledBy})` : ''}
              </Text>
              <Text>{cancelReason}</Text>
            </Card>
          </Reveal>
        ) : null}

        {b.checkinRequired && canStart && (
          <Reveal>
            <CheckinCard shopId={shopId} needsScan={needsScan} open={scanOpen} />
          </Reveal>
        )}

        <Reveal index={1}>
          <CustomerCard b={b} />
        </Reveal>

        <Reveal index={2}>
          <ServicesCard b={b} showChair={m?.role === 'OWNER'} />
        </Reveal>

        {b.note ? (
          <Reveal index={3}>
            <Card>
              <Row className="items-start gap-3">
                <Icon icon={StickyNote} size="md" tone="textMuted" />
                <Box className="flex-1">
                  <Text variant="caption" tone="textSubtle">
                    {t.note}
                  </Text>
                  <Text>{b.note}</Text>
                </Box>
              </Row>
            </Card>
          </Reveal>
        ) : null}

        {(pending || b.status === 'ARRIVED') && (
          <Stack className="gap-2">
            {pending && (
              <Button label={t.noShow} variant="outline" disabled={act.isPending} onPress={() => run('no-show')} />
            )}
            <Button label={t.cancel} variant="danger" disabled={act.isPending} onPress={() => setAskCancel(true)} />
          </Stack>
        )}
      </Stack>

      {askCancel && (
        <NoteSheet
          title={t.cancelTitle}
          hint={t.cancelHint}
          label={t.cancelLabel}
          maxLength={300}
          loading={cancel.isPending}
          error={cancel.error}
          onClose={() => setAskCancel(false)}
          onSubmit={(reason) =>
            cancel.mutate(reason, {
              onSuccess: () => {
                setAskCancel(false);
                router.back();
              },
            })
          }
        />
      )}
    </Screen>
  );
}

function Hero({ b }: { b: StaffBooking }) {
  return (
    <Card tone="ink" className="gap-4 p-5">
      <Row className="justify-between">
        <StatusBadge status={b.status} />
        <Text variant="caption" tone="onInkMuted">
          {ar.bookings.code}:{' '}
          <Text variant="bodyStrong" tone="onInk" className="tracking-widest">
            {b.code}
          </Text>
        </Text>
      </Row>
      <Box>
        <Text variant="overline" tone="onInkMuted">
          {formatRelativeDay(b.startsAt, env.timezone)}
        </Text>
        <Text variant="display" tone="onInk">
          {formatTime(b.startsAt, env.timezone)}
        </Text>
        <Text variant="caption" tone="onInkMuted">
          {t.until} {formatTime(b.endsAt, env.timezone)} · {formatDuration(b.durationMin)}
          {b.delayMin ? ` · ${t.late(b.delayMin)}` : ''}
        </Text>
      </Box>
    </Card>
  );
}

function CheckinCard({ shopId, needsScan, open }: { shopId: string; needsScan: boolean; open: boolean }) {
  return (
    <Card className="gap-4">
      <Row className="items-start gap-3">
        <Icon icon={needsScan ? QrCode : CircleCheck} tone="primary" />
        <Box className="flex-1 gap-0.5">
          <Text variant="bodyStrong">{t.qrTitle}</Text>
          <Text variant="caption" tone="textMuted">
            {!needsScan ? t.qrDone : open ? t.qrHint : t.qrClosed}
          </Text>
        </Box>
      </Row>
      {open && <CheckinQrImage shopId={shopId} />}
    </Card>
  );
}

function CheckinQrImage({ shopId }: { shopId: string }) {
  const qr = useCheckinQr(shopId);
  if (qr.isPending) return <Skeleton height={240} radius={radius.xl} />;
  if (!qr.data) return <ErrorState error={qr.error} onRetry={() => qr.refetch()} />;
  // white on purpose, dark mode included: scanners need the contrast
  return (
    <Box className="self-center rounded-xl bg-white p-3">
      <Image
        source={{ uri: qr.data.qrPngDataUrl }}
        accessibilityLabel={t.qrTitle}
        resizeMode="contain"
        style={{ width: 240, height: 240 }}
      />
    </Box>
  );
}

function CustomerCard({ b }: { b: StaffBooking }) {
  const name = b.customer.name ?? ar.staff.walkInName;
  const phone = b.customer.phone;
  return (
    <Card className="gap-4">
      <Row className="gap-3">
        <Avatar name={name} size={48} />
        <Box className="flex-1">
          <Text variant="caption" tone="textSubtle">
            {t.customer}
          </Text>
          <Text variant="heading" numberOfLines={1}>
            {name}
          </Text>
          {phone ? (
            <Text variant="caption" tone="textMuted">
              {formatPhone(phone)}
            </Text>
          ) : null}
        </Box>
      </Row>
      {phone ? (
        <Row className="gap-2">
          <Box className="flex-1">
            <Button label={t.call} icon={Phone} variant="outline" onPress={() => void Linking.openURL(`tel:${phone}`)} />
          </Box>
          <Box className="flex-1">
            <Button
              label={t.whatsapp}
              icon={MessageCircle}
              variant="outline"
              onPress={() => void Linking.openURL(whatsappUrl(phone))}
            />
          </Box>
        </Row>
      ) : null}
    </Card>
  );
}

function ServicesCard({ b, showChair }: { b: StaffBooking; showChair: boolean }) {
  const items = b.services?.length ? b.services : null;
  return (
    <Card className="gap-3">
      <Text variant="caption" tone="textSubtle">
        {t.services}
      </Text>
      {items ? (
        items.map((s, i) => (
          <Row key={`${s.serviceId ?? s.name}:${i}`} className="justify-between gap-3">
            <Row className="flex-1 gap-2">
              <Icon icon={Scissors} size="sm" tone="textMuted" />
              <Text className="flex-1" numberOfLines={1}>
                {s.name}
              </Text>
            </Row>
            <Text tone="textMuted">{formatPrice(s.priceEgp)}</Text>
          </Row>
        ))
      ) : (
        <Text>{serviceLabel(b)}</Text>
      )}
      <Box className="h-px bg-border" />
      <Row className="justify-between">
        <Text variant="bodyStrong">{t.total}</Text>
        <Text variant="bodyStrong">{formatPrice(b.priceEgp)}</Text>
      </Row>
      {showChair && (
        <Row className="gap-2">
          <Icon icon={UserRound} size="sm" tone="textMuted" />
          <Text variant="caption" tone="textMuted">
            {t.chair}: {b.barberName}
          </Text>
        </Row>
      )}
      <Text variant="caption" tone="textSubtle">
        {t.source}: {t.sources[b.source] ?? b.source}
      </Text>
    </Card>
  );
}
