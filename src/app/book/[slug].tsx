import { useMutation } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import { router, useLocalSearchParams } from 'expo-router';
import { Gift, ShieldCheck } from 'lucide-react-native';
import { useMemo, useState } from 'react';

import { BarberStep, DayStrip, ServiceStep, SlotGrid, Stepper, SummaryLine } from '@/components/booking-steps';
import { RestrictionNotice } from '@/components/restriction-notice';
import {
  Button,
  Card,
  Divider,
  ErrorState,
  Icon,
  Row,
  Screen,
  Reveal,
  ScreenHeader,
  Skeleton,
  Stack,
  Text,
  TextField,
  toast,
} from '@/components/ui';
import { useAvailability, useBookingFee, useInvalidateBookings, useMyRecord, useShop } from '@/hooks/queries';
import { ar } from '@/i18n/ar';
import { api, type Slot } from '@/lib/api';
import { localDate } from '@/lib/dates';
import { firstOpenDay } from '@/lib/hours';
import { errorCode, errorMessage } from '@/lib/errors';
import { formatDuration, formatPrice, formatRelativeDay, formatTime } from '@/lib/format';
import { useAuth } from '@/stores/auth';
import { Box } from '@/components/gluestack/box';
import { Pressable } from '@/components/gluestack/pressable';

export default function BookFlow() {
  const params = useLocalSearchParams<{ slug: string; serviceId?: string; barberId?: string }>();
  const shopQ = useShop(params.slug);
  const shop = shopQ.data;

  const [serviceIds, setServiceIds] = useState<string[]>(params.serviceId ? [params.serviceId] : []);
  const toggleService = (id: string) => {
    setServiceIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
    setSlot(undefined);
  };
  const [barberId, setBarberId] = useState(params.barberId);
  const [step, setStep] = useState(params.serviceId ? (params.barberId ? 2 : 1) : 0);
  const [pickedDate, setDate] = useState<string>();
  const sameDayOnly = useMyRecord().data?.restriction === 'SAME_DAY_ONLY';
  const today = localDate(new Date(), shop?.timezone ?? 'Africa/Cairo');
  // Until the user picks a day, use the first day the shop is open (today may be its day off).
  const date = sameDayOnly
    ? today
    : (pickedDate ?? (shop ? firstOpenDay(shop.hours, shop.timezone, shop.maxAdvanceDays) : today));
  const [slot, setSlot] = useState<Slot>();
  const [note, setNote] = useState('');

  const availability = useAvailability(params.slug, { serviceIds, barberId: barberId ?? 'any', date });
  // the Rizerv app fee is shown before "confirm" (fee-free while the customer's offer lasts)
  const feeQ = useBookingFee(shop?.id, !!shop && step === 3);
  const fee = feeQ.data;
  const invalidate = useInvalidateBookings();

  // One key per (selection) so a network retry of the same tap never books twice.
  const idemKey = useMemo(() => Crypto.randomUUID(), [serviceIds, barberId, slot?.startsAt]); // eslint-disable-line react-hooks/exhaustive-deps

  const create = useMutation({
    mutationFn: async () => {
      const input = {
        shopId: shop!.id,
        serviceIds,
        barberId: barberId ?? 'any',
        startsAt: slot!.startsAt,
        note: note.trim() || undefined,
      };
      const auth = useAuth.getState();
      // Tapping "confirm" under the visible policy summary is the acceptance (POST /me/policy/accept).
      if (!auth.policyAccepted) {
        await api.me.acceptPolicy();
        await auth.markPolicyAccepted();
      }
      try {
        return await api.bookings.create(input, idemKey);
      } catch (e) {
        if (errorCode(e) !== 'POLICY_NOT_ACCEPTED') throw e;
        await api.me.acceptPolicy();
        await auth.markPolicyAccepted();
        return api.bookings.create(input, idemKey);
      }
    },
    onSuccess: async (b) => {
      await invalidate();
      router.replace({ pathname: '/book/success', params: { id: b.id } });
    },
    onError: (e) => {
      toast(errorMessage(e), 'error');
      if (['SLOT_TAKEN', 'SLOT_UNAVAILABLE', 'BARBER_UNAVAILABLE'].includes(errorCode(e))) {
        setSlot(undefined);
        setStep(2);
        void availability.refetch();
      }
    },
  });

  // Came from a barber card: the barber is already chosen, so the barber step is skipped both ways.
  const skipBarber = !!params.barberId && !params.serviceId;
  const goNext = () => setStep(step === 0 && skipBarber ? 2 : step + 1);
  const goBack = () => (step === 0 ? router.back() : setStep(step === 2 && skipBarber ? 0 : step - 1));

  if (!shop) {
    return (
      <Screen header={<ScreenHeader onBack={() => router.back()} />}>
        {shopQ.isError ? (
          <ErrorState error={shopQ.error} onRetry={() => shopQ.refetch()} />
        ) : (
          <Stack>
            <Skeleton height={68} radius={16} />
            <Skeleton height={68} radius={16} />
            <Skeleton height={68} radius={16} />
          </Stack>
        )}
      </Screen>
    );
  }

  // the picked services in the customer's order; a chosen barber may quote his own price / duration
  const picked = serviceIds.flatMap((id) => shop.services.find((s) => s.id === id) ?? []);
  const barber = barberId && barberId !== 'any' ? shop.barbers.find((b) => b.id === barberId) : undefined;
  const lines = picked.map((s) => {
    const o = barber?.services.find((x) => x.serviceId === s.id);
    return { id: s.id, name: s.name, priceEgp: o?.priceEgp ?? s.priceEgp, durationMin: o?.durationMin ?? s.durationMin };
  });
  const sum = (k: 'priceEgp' | 'durationMin') => lines.reduce((n, l) => n + l[k], 0);
  const price = barber ? sum('priceEgp') : (availability.data?.priceEgp ?? sum('priceEgp'));
  const duration = sum('durationMin');
  const total = price + (fee?.feeEgp ?? 0);

  const canNext = [serviceIds.length > 0, !!barberId, !!slot, true][step];
  const footer =
    step < 3 ? (
      <Row className="gap-3">
        {step === 0 && lines.length > 0 && (
          <Box className="flex-1">
            <Text variant="caption" tone="textSubtle">
              {lines.length > 1 ? `${ar.book.servicesCount(lines.length)} · ` : ''}
              {formatDuration(duration)}
            </Text>
            <Text variant="bodyStrong">{formatPrice(price)}</Text>
          </Box>
        )}
        {step === 2 && slot && (
          <Box className="flex-1">
            <Text variant="caption" tone="textSubtle">
              {formatRelativeDay(slot.startsAt, shop.timezone)}
            </Text>
            <Text variant="bodyStrong">{formatTime(slot.startsAt, shop.timezone)}</Text>
          </Box>
        )}
        <Box style={{ flex: (step === 2 && slot) || (step === 0 && lines.length > 0) ? 1.4 : 1 }}>
          <Button label={ar.common.continue} disabled={!canNext} onPress={goNext} />
        </Box>
      </Row>
    ) : (
      <Button
        label={`${ar.book.confirm} · ${formatPrice(total)}`}
        loading={create.isPending}
        disabled={!fee && feeQ.isPending}
        onPress={() => create.mutate()}
      />
    );

  return (
    <Screen
      keyboard={step === 3}
      header={
        <Box>
          <ScreenHeader title={shop.name} onBack={goBack} />
          <Stepper step={step} />
        </Box>
      }
      footer={footer}>
      <Reveal key={step} className="gap-4 pt-3">
        <RestrictionNotice />
        {step === 0 && (
          <ServiceStep
            shop={shop}
            barber={params.barberId ? shop.barbers.find((b) => b.id === params.barberId) : undefined}
            value={serviceIds}
            onToggle={toggleService}
          />
        )}
        {step === 1 && serviceIds.length > 0 && (
          <BarberStep
            shop={shop}
            serviceIds={serviceIds}
            value={barberId}
            onChange={(id) => {
              setBarberId(id);
              setSlot(undefined);
            }}
          />
        )}
        {step === 2 && (
          <Stack className="gap-5">
            <Text variant="title" accessibilityRole="header">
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
            <SlotGrid query={availability} tz={shop.timezone} value={slot?.startsAt} onChange={setSlot} />
          </Stack>
        )}
        {step === 3 && slot && picked.length > 0 && (
          <Stack className="gap-5">
            <Text variant="title" accessibilityRole="header">
              {ar.book.review}
            </Text>
            <Card>
              {lines.map((l) => (
                <SummaryLine key={l.id} label={ar.bookings.service} value={`${l.name} · ${formatPrice(l.priceEgp)}`} />
              ))}
              <SummaryLine label={ar.bookings.barber} value={barber?.displayName ?? ar.book.anyBarber} />
              <SummaryLine
                label={ar.bookings.when}
                value={`${formatRelativeDay(slot.startsAt, shop.timezone)}، ${formatTime(slot.startsAt, shop.timezone)}`}
              />
              <SummaryLine label={ar.bookings.duration} value={formatDuration(duration)} />
              <SummaryLine label={ar.bookings.where} value={shop.name} />
              <Divider />
              {fee && (lines.length > 1 || fee.feeEgp > 0 || fee.waived) && (
                <SummaryLine label={ar.book.services} value={formatPrice(price)} />
              )}
              {fee && (fee.feeEgp > 0 || fee.waived) && (
                <SummaryLine
                  label={ar.book.appFee}
                  value={fee.waived ? ar.book.appFeeFree : formatPrice(fee.feeEgp)}
                />
              )}
              <SummaryLine label={ar.book.total} value={formatPrice(total)} strong />
              <Text variant="caption" tone="textSubtle">
                {ar.book.payAtShop}
              </Text>
            </Card>

            {fee?.waived ? (
              <Card tone="muted">
                <Row className="gap-3 items-start">
                  <Icon icon={Gift} tone="primary" />
                  <Text variant="caption" tone="textMuted" className="flex-1">
                    {ar.book.appFeeFreeHint(fee.freeRemainingAfter)}
                  </Text>
                </Row>
              </Card>
            ) : fee && fee.feeEgp > 0 ? (
              <Text variant="caption" tone={fee.shopPaused ? 'danger' : 'textSubtle'}>
                {fee.shopPaused ? ar.book.shopPaused : ar.book.appFeeHint(fee.feeEgp)}
              </Text>
            ) : null}

            <TextField
              label={ar.book.note}
              placeholder={ar.book.notePlaceholder}
              value={note}
              onChangeText={setNote}
              maxLength={300}
              multiline
            />

            <Card tone="muted">
              <Row className="gap-3 items-start">
                <Icon icon={ShieldCheck} tone="primary" />
                <Box className="flex-1 gap-1">
                  <Text variant="bodyStrong">{ar.book.policyTitle}</Text>
                  <Text variant="caption" tone="textMuted">
                    {ar.book.policySummary}
                  </Text>
                  <Pressable
                    accessibilityRole="link"
                    onPress={() => router.push('/policy')}
                    hitSlop={8}
                    className="min-h-8 justify-center self-start">
                    <Text variant="label" tone="primary">
                      {ar.book.policyLink}
                    </Text>
                  </Pressable>
                </Box>
              </Row>
            </Card>
          </Stack>
        )}
      </Reveal>
    </Screen>
  );
}
