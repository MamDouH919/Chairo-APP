import { router, useLocalSearchParams } from 'expo-router';
import { CalendarClock, CircleAlert, Gift, MapPin, Scissors, UserRound } from 'lucide-react-native';
import { useState } from 'react';

import { Box } from '@/components/gluestack/box';
import { Pressable } from '@/components/gluestack/pressable';
import { BookingActionCard, RunningLateCard } from '@/components/booking-action-card';
import { StatusBadge } from '@/components/booking-card';
import { LeaveNoticeCard } from '@/components/leave-notice';
import { NoteSheet } from '@/components/note-sheet';
import {
  Avatar,
  Button,
  Card,
  ErrorState,
  Icon,
  Reveal,
  Row,
  Screen,
  ScreenHeader,
  SectionHeader,
  Sheet,
  Skeleton,
  Stack,
  Text,
  TextField,
  toast,
} from '@/components/ui';
import { useBooking, useBookingAction, useMyRecord, usePendingReviews } from '@/hooks/queries';
import { ar } from '@/i18n/ar';
import { api, type BookingDetail } from '@/lib/api';
import { canDispute, canReportLate } from '@/lib/booking-actions';
import { errorMessage } from '@/lib/errors';
import { cancelReasonText, formatDuration, formatPrice, formatRelativeDay, formatTime, serviceLabel, timeAgo } from '@/lib/format';
import { useReviewPrompt } from '@/stores/review-prompt';
import { radius } from '@/theme';

export default function BookingDetails() {
  const { id, cancel: cancelParam } = useLocalSearchParams<{ id: string; cancel?: string }>();
  const q = useBooking(id);
  const record = useMyRecord().data;
  const toReview = usePendingReviews().data?.find((p) => p.bookingId === id);
  const [askCancel, setAskCancel] = useState(cancelParam === '1');
  const [sheet, setSheet] = useState<'dispute' | 'reportLate' | null>(null);

  const cancel = useBookingAction((reason: string) => api.bookings.cancel(id, reason || undefined));
  const dispute = useBookingAction((note: string) => api.bookings.dispute(id, note));
  const reportLate = useBookingAction((note: string) => api.bookings.reportLate(id, note || undefined));

  const header = <ScreenHeader title={ar.bookings.details} />;
  if (q.isPending) {
    return (
      <Screen header={header}>
        <Stack>
          <Skeleton height={180} radius={radius.xl} />
          <Skeleton height={220} radius={radius.xl} />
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

  const b = q.data;
  const tz = b.shop.timezone;
  const cancelReason = cancelReasonText(b);
  // The API waives the penalty once the barber reports a delay, but isLateIfCancelledNow doesn't account for it.
  const lateCancel = b.isLateIfCancelledNow && !b.delayMin;
  const alreadyDisputed = [...(record?.active ?? []), ...(record?.history ?? [])].some(
    (s) => s.bookingId === b.id && s.appealStatus !== 'NONE',
  );

  // While the barber is late, RunningLateCard already offers both.
  const footer =
    !b.delayMin && !b.leaveNotice && (b.canReschedule || b.canCancel) ? (
      <Row className="gap-2">
        {b.canReschedule && (
          <Box className="flex-1">
            <Button
              label={ar.bookings.reschedule}
              variant="outline"
              onPress={() => router.push({ pathname: '/reschedule/[id]', params: { id: b.id } })}
            />
          </Box>
        )}
        {b.canCancel && (
          <Box className="flex-1">
            <Button label={ar.bookings.cancelBooking} variant="danger" onPress={() => setAskCancel(true)} />
          </Box>
        )}
      </Row>
    ) : undefined;

  return (
    <Screen header={header} footer={footer} onRefresh={() => q.refetch()}>
      <Stack className="gap-6">
        <LeaveNoticeCard booking={b} />
        <RunningLateCard booking={b} onCancel={() => setAskCancel(true)} />
        <BookingActionCard booking={b} hideLate />

        <Reveal>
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
                {formatRelativeDay(b.startsAt, tz)}
              </Text>
              <Text variant="display" tone="onInk">
                {formatTime(b.startsAt, tz)}
              </Text>
            </Box>
            <Row className="gap-3">
              <Avatar name={b.barber.displayName} url={b.barber.photoUrl} size={44} />
              <Box className="flex-1">
                <Text variant="bodyStrong" tone="onInk">
                  {serviceLabel(b)} {ar.book.with} {b.barber.displayName}
                </Text>
                <Text variant="caption" tone="onInkMuted">
                  {formatDuration(b.durationMin)} · {formatPrice(b.totalEgp ?? b.priceEgp)}
                </Text>
                {b.feeWaived || (b.platformFeeEgp ?? 0) > 0 ? (
                  <Text variant="caption" tone="onInkMuted">
                    {ar.book.appFee}: {b.feeWaived ? ar.book.appFeeFree : formatPrice(b.platformFeeEgp ?? 0)}
                  </Text>
                ) : null}
              </Box>
            </Row>
          </Card>
        </Reveal>

        {cancelReason ? (
          <Reveal>
            <Card className="gap-1">
              <Text variant="caption" tone="danger">
                {ar.bookings.cancelReason}
              </Text>
              <Text>{cancelReason}</Text>
            </Card>
          </Reveal>
        ) : null}

        <Reveal index={1}>
          <Card>
            <InfoRow
              icon={MapPin}
              label={ar.bookings.where}
              value={b.shop.name}
              sub={b.shop.address ?? undefined}
              onPress={() => router.push({ pathname: '/shop/[slug]', params: { slug: b.shop.slug } })}
            />
            <InfoRow icon={UserRound} label={ar.bookings.barber} value={b.barber.displayName} />
            <InfoRow icon={Scissors} label={ar.bookings.service} value={serviceLabel(b)} />
            <InfoRow
              icon={CalendarClock}
              label={ar.bookings.when}
              value={`${formatRelativeDay(b.startsAt, tz)}، ${formatTime(b.startsAt, tz)} – ${formatTime(b.endsAt, tz)}`}
              last
            />
          </Card>
        </Reveal>

        {b.note ? (
          <Box>
            <SectionHeader title={ar.book.note.replace(' (اختياري)', '')} />
            <Card tone="muted">
              <Text tone="textMuted">{b.note}</Text>
            </Card>
          </Box>
        ) : null}

        {b.timeline.length > 0 && <Timeline booking={b} />}

        {toReview && <Button label={ar.review.cta} onPress={() => useReviewPrompt.getState().open(toReview)} />}
        {b.status === 'DONE' && (
          <Card tone="muted">
            <Row className="gap-3 items-start">
              <Icon icon={Gift} tone="primary" />
              <Box className="flex-1 gap-2">
                <Text variant="bodyStrong">{ar.home.inviteTitle}</Text>
                <Text variant="caption" tone="textMuted">
                  {ar.rewards.afterVisit}
                </Text>
                <Button
                  label={ar.rewards.share}
                  variant="secondary"
                  size="md"
                  fullWidth={false}
                  onPress={() => router.push('/account/rewards')}
                />
              </Box>
            </Row>
          </Card>
        )}
        {canDispute(b) && !alreadyDisputed && (
          <Button label={ar.bookings.dispute} variant="secondary" onPress={() => setSheet('dispute')} />
        )}
        {canReportLate(b) && (
          <Button label={ar.bookings.reportLate} variant="outline" onPress={() => setSheet('reportLate')} />
        )}
      </Stack>

      {sheet === 'dispute' && (
        <NoteSheet
          title={ar.bookings.disputeTitle}
          hint={ar.bookings.disputeHint}
          label={ar.bookings.disputeLabel}
          loading={dispute.isPending}
          error={dispute.error}
          onClose={() => {
            setSheet(null);
            dispute.reset();
          }}
          onSubmit={(note) =>
            dispute.mutate(note, {
              onSuccess: () => {
                setSheet(null);
                toast(ar.bookings.disputeSent);
              },
            })
          }
        />
      )}
      {sheet === 'reportLate' && (
        <NoteSheet
          title={ar.bookings.reportLateTitle}
          hint={ar.bookings.reportLateHint}
          label={ar.bookings.reportLateLabel}
          optional
          loading={reportLate.isPending}
          error={reportLate.error}
          onClose={() => {
            setSheet(null);
            reportLate.reset();
          }}
          onSubmit={(note) =>
            reportLate.mutate(note, {
              onSuccess: () => {
                setSheet(null);
                toast(ar.bookings.reportLateSent);
              },
            })
          }
        />
      )}

      <CancelSheet
        visible={askCancel}
        late={lateCancel}
        loading={cancel.isPending}
        onClose={() => setAskCancel(false)}
        onConfirm={(reason) =>
          cancel.mutate(reason, {
            onSuccess: () => {
              setAskCancel(false);
              toast(ar.bookings.cancelled);
            },
            onError: (e) => toast(errorMessage(e), 'error'),
          })
        }
      />
    </Screen>
  );
}

function InfoRow({
  icon,
  label,
  value,
  sub,
  onPress,
  last,
}: {
  icon: typeof MapPin;
  label: string;
  value: string;
  sub?: string;
  onPress?: () => void;
  last?: boolean;
}) {
  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      accessibilityRole={onPress ? 'link' : undefined}
      accessibilityLabel={`${label}: ${value}`}
      className={`flex-row items-center gap-3 py-3 data-[active=true]:opacity-70 ${last ? '' : 'border-b border-border'}`}>
      <Box className="h-10 w-10 items-center justify-center rounded-md bg-muted">
        <Icon icon={icon} size="md" tone="textMuted" />
      </Box>
      <Box className="flex-1">
        <Text variant="caption" tone="textSubtle">
          {label}
        </Text>
        <Text variant="bodyStrong" tone={onPress ? 'primary' : 'text'}>
          {value}
        </Text>
        {sub && (
          <Text variant="caption" tone="textMuted">
            {sub}
          </Text>
        )}
      </Box>
    </Pressable>
  );
}

function Timeline({ booking }: { booking: BookingDetail }) {
  return (
    <Box>
      <SectionHeader title={ar.bookings.timeline} />
      <Card>
        {booking.timeline.map((e, i) => {
          const last = i === booking.timeline.length - 1;
          return (
            <Row key={i} className="items-start gap-3">
              <Box className="w-3.5 items-center">
                <Box className={`mt-1.75 h-3 w-3 rounded-full ${last ? 'bg-primary' : 'bg-border-strong'}`} />
                {!last && <Box className="mt-1 w-0.5 flex-1 bg-border" />}
              </Box>
              <Box className={`flex-1 ${last ? '' : 'pb-4'}`}>
                <Text variant="bodyStrong">{ar.bookings.status[e.toStatus]}</Text>
                <Text variant="caption" tone="textSubtle">
                  {ar.bookings.actor[e.actorType]} · {timeAgo(e.at)}
                </Text>
              </Box>
            </Row>
          );
        })}
      </Card>
    </Box>
  );
}

function CancelSheet({
  visible,
  late,
  loading,
  onClose,
  onConfirm,
}: {
  visible: boolean;
  late: boolean;
  loading: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState('');
  return (
    <Sheet visible={visible} onClose={onClose}>
      <Box
        className={`h-16 w-16 items-center justify-center rounded-full ${late ? 'bg-warning-soft' : 'bg-destructive-soft'}`}>
        <Icon icon={CircleAlert} size="xl" tone={late ? 'warning' : 'danger'} />
      </Box>
      <Text variant="heading" align="center" accessibilityRole="header">
        {ar.bookings.cancelTitle}
      </Text>
      <Text tone={late ? 'warning' : 'textMuted'} align="center">
        {late ? ar.bookings.cancelLate : ar.bookings.cancelFree}
      </Text>
      <Stack className="mt-2 gap-2 self-stretch">
        <TextField
          label={ar.bookings.cancelReasonLabel}
          value={reason}
          onChangeText={setReason}
          multiline
          maxLength={300}
        />
        <Button label={ar.bookings.cancelConfirm} variant="danger" loading={loading} onPress={() => onConfirm(reason.trim())} />
        <Button label={ar.bookings.keep} variant="ghost" onPress={onClose} />
      </Stack>
    </Sheet>
  );
}
