import { router } from 'expo-router';
import { CalendarOff } from 'lucide-react-native';
import { useEffect, useState } from 'react';

import { Box } from '@/components/gluestack/box';
import { useBookingAction, useLeaveOptions } from '@/hooks/queries';
import { ar } from '@/i18n/ar';
import { api, type Booking } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { formatPrice } from '@/lib/format';

import { Avatar, Button, Card, Icon, PressableScale, Row, Sheet, Skeleton, Stack, Text, toast } from './ui';

/** "N د" / "N س" until `iso`; null once it passed. Re-renders every 15 s while the notice is open. */
function useTimeLeft(iso: string) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(t);
  }, []);
  const min = Math.ceil((new Date(iso).getTime() - now) / 60_000);
  if (min <= 0) return null;
  return min < 60 ? `${min} ${ar.common.min}` : `${Math.round(min / 60)} ${ar.common.hourShort}`;
}

/**
 * The shop put this booking's barber on leave. The customer has a short window to move to another
 * barber (same time, same price) or cancel with no penalty; silence cancels it.
 * `compact` (lists): just the warning and a button to the booking, where the answer happens.
 */
export function LeaveNoticeCard({ booking: b, compact }: { booking: Booking; compact?: boolean }) {
  const notice = b.leaveNotice;
  const left = useTimeLeft(notice?.expiresAt ?? new Date(0).toISOString());
  const [sheet, setSheet] = useState<'pick' | 'cancel' | null>(null);
  const cancel = useBookingAction(api.bookings.leaveCancel);
  const switchTo = useBookingAction((barberId: string) => api.bookings.leaveSwitch(b.id, barberId));
  const options = useLeaveOptions(b.id, sheet === 'pick');
  if (!notice) return null;

  return (
    <Card>
      <Stack className="gap-3">
        <Row className="items-start gap-3">
          <Icon icon={CalendarOff} tone="warning" />
          <Box className="flex-1 gap-0.5">
            <Text variant="bodyStrong">{ar.actions.leaveTitle(b.barber.displayName)}</Text>
            <Text variant="caption" tone="textMuted">
              {ar.actions.leaveHint}
            </Text>
            <Text variant="caption" tone="warning">
              {left ? ar.actions.leaveLeft(left) : ar.actions.leaveExpired}
            </Text>
          </Box>
        </Row>
        {compact ? (
          <Button
            label={ar.actions.leaveReply}
            size="md"
            onPress={() => router.push({ pathname: '/booking/[id]', params: { id: b.id } })}
          />
        ) : (
          <Row className="gap-2">
            <Box className="flex-1">
              <Button label={ar.actions.leaveSwitch} size="md" disabled={!left} onPress={() => setSheet('pick')} />
            </Box>
            <Box className="flex-1">
              <Button
                label={ar.actions.leaveCancel}
                variant="danger"
                size="md"
                disabled={!left}
                onPress={() => setSheet('cancel')}
              />
            </Box>
          </Row>
        )}
      </Stack>

      <Sheet visible={sheet === 'pick'} onClose={() => setSheet(null)}>
        <Stack className="w-full gap-4">
          <Text variant="heading" align="center">
            {ar.actions.leavePickTitle}
          </Text>
          <Text tone="textMuted" align="center">
            {ar.actions.leavePickHint(formatPrice(b.priceEgp))}
          </Text>
          {options.isPending && [0, 1].map((i) => <Skeleton key={i} height={64} />)}
          {options.isError && (
            <Text tone="danger" align="center">
              {errorMessage(options.error)}
            </Text>
          )}
          {options.isSuccess && options.data.barbers.length === 0 && (
            <Text tone="textMuted" align="center">
              {ar.actions.leaveNobody}
            </Text>
          )}
          {options.data?.barbers.map((o) => (
            <PressableScale
              key={o.barberId}
              accessibilityRole="button"
              accessibilityLabel={o.displayName}
              scaleTo={0.98}
              disabled={switchTo.isPending}
              onPress={() =>
                switchTo.mutate(o.barberId, {
                  onSuccess: () => {
                    setSheet(null);
                    toast(ar.actions.leaveMoved);
                  },
                  onError: (e) => toast(errorMessage(e), 'error'),
                })
              }>
              <Card tone="muted">
                <Row className="gap-3">
                  <Avatar name={o.displayName} url={o.photoThumbUrl ?? o.photoUrl} size={44} />
                  <Text variant="bodyStrong" className="flex-1">
                    {o.displayName}
                  </Text>
                </Row>
              </Card>
            </PressableScale>
          ))}
        </Stack>
      </Sheet>

      <Sheet visible={sheet === 'cancel'} onClose={() => setSheet(null)}>
        <Stack className="w-full gap-4">
          <Text variant="heading" align="center">
            {ar.actions.leaveCancelTitle}
          </Text>
          <Text tone="textMuted" align="center">
            {ar.actions.leaveCancelHint}
          </Text>
          <Button
            label={ar.bookings.cancelConfirm}
            variant="danger"
            loading={cancel.isPending}
            onPress={() =>
              cancel.mutate(b.id, {
                onSuccess: () => {
                  setSheet(null);
                  toast(ar.bookings.cancelled);
                },
                onError: (e) => toast(errorMessage(e), 'error'),
              })
            }
          />
          <Button label={ar.bookings.keep} variant="ghost" onPress={() => setSheet(null)} />
        </Stack>
      </Sheet>
    </Card>
  );
}
