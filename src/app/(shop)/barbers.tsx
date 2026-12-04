import { router } from 'expo-router';
import { Plus, UserRound } from 'lucide-react-native';
import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';

import { PhotoSheet } from '@/components/photo-sheet';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  ErrorState,
  ListReveal,
  PressableScale,
  Row,
  Screen,
  ScreenHeader,
  Sheet,
  Skeleton,
  Stack,
  Text,
  TextField,
  toast,
} from '@/components/ui';
import { env } from '@/config/env';
import { useBarberLeave, useBarberMutations, useManagedBarbers, useManagedServices } from '@/hooks/manage';
import { ar } from '@/i18n/ar';
import { api } from '@/lib/api';
import type { BarberLeaveResult, ManagedBarber } from '@/lib/api/types';
import { addDays, localDate, zonedTime } from '@/lib/dates';
import { ApiError } from '@/lib/api/http';
import { errorMessage } from '@/lib/errors';
import { formatPhone, formatTime, normalizeEgyptPhone, toE164 } from '@/lib/format';
import { useCurrentMembership } from '@/stores/mode';

/** Owner: the chairs under this shop. Add a barber (name, optional phone), open his hours, remove him. */
export default function Barbers() {
  const m = useCurrentMembership();
  const shopId = m?.shopId ?? '';
  const list = useManagedBarbers(shopId, m?.role === 'OWNER');
  const menu = useManagedServices(shopId);
  const { add, remove, account } = useBarberMutations(shopId);
  const [sheet, setSheet] = useState<'add' | ManagedBarber | null>(null);
  const [photoOf, setPhotoOf] = useState<ManagedBarber | null>(null);
  const [leaveOf, setLeaveOf] = useState<ManagedBarber | null>(null);
  const leave = useBarberLeave(shopId);
  // the barber whose photo is being changed; a ref so it survives the sheet re-rendering while the picker is open
  const photoBarber = useRef<ManagedBarber | null>(null);
  const qc = useQueryClient();

  const items = (list.data ?? []).filter((b) => b.isActive);

  return (
    <Screen
      header={<ScreenHeader title={ar.manage.barbersManageTitle} />}
      onRefresh={() => list.refetch()}
      footer={
        items.length > 0 ? (
          <Button label={ar.manage.addBarber} icon={Plus} onPress={() => setSheet('add')} />
        ) : undefined
      }>
      <Stack className="gap-3 pt-2">
        <Text tone="textMuted">{ar.manage.barbersManageHint}</Text>
        {list.isPending && [0, 1].map((i) => <Skeleton key={i} height={72} />)}
        {list.isError && <ErrorState error={list.error} onRetry={() => void list.refetch()} />}
        {list.isSuccess && items.length === 0 && (
          <Stack className="gap-4">
            <EmptyState icon={UserRound} title={ar.manage.noBarbersTitle} hint={ar.manage.noBarbersHint} />
            <Button label={ar.manage.addBarber} icon={Plus} onPress={() => setSheet('add')} />
          </Stack>
        )}
        {items.map((b, i) => (
          <ListReveal key={b.id} index={i}>
            <Card>
              <Row className="gap-3">
                <PressableScale
                  accessibilityRole="button"
                  accessibilityLabel={ar.photo.barberPhoto}
                  scaleTo={0.92}
                  hitSlop={6}
                  onPress={() => {
                    photoBarber.current = b;
                    setPhotoOf(b);
                  }}>
                  <Avatar name={b.displayName} url={b.photoUrl} size={44} />
                </PressableScale>
                <PressableScale
                  className="flex-1 self-stretch justify-center"
                  accessibilityRole="button"
                  accessibilityLabel={b.displayName}
                  scaleTo={0.98}
                  onPress={() => setSheet(b)}>
                  <Text variant="bodyStrong">{b.displayName}</Text>
                  <Text variant="caption" tone={b.account ? 'textMuted' : 'warning'}>
                    {!b.account
                      ? ar.manage.accountNone
                      : b.account.hasLoggedIn
                        ? formatPhone(b.account.phone)
                        : ar.manage.accountWaiting(formatPhone(b.account.phone))}
                  </Text>
                </PressableScale>
                <Button
                  variant="secondary"
                  size="md"
                  fullWidth={false}
                  label={ar.manage.hoursOf}
                  onPress={() =>
                    router.push({ pathname: '/barber-hours', params: { barberId: b.id, name: b.displayName } })
                  }
                />
                <Button
                  variant="secondary"
                  size="md"
                  fullWidth={false}
                  label={ar.manage.leave}
                  onPress={() => {
                    leave.reset();
                    setLeaveOf(b);
                  }}
                />
              </Row>
            </Card>
          </ListReveal>
        ))}
      </Stack>

      <Sheet visible={sheet !== null} onClose={() => setSheet(null)}>
        {sheet === 'add' && (
          <AddForm
            saving={add.isPending}
            onSave={(input) =>
              add.mutate(input, {
                onSuccess: () => {
                  toast(
                    menu.data && menu.data.length > 0 ? ar.manage.barberAdded : ar.manage.barberAddedNoMenu,
                    'success',
                  );
                  setSheet(null);
                },
                onError: (e) => toast(accountError(e), 'error'),
              })
            }
          />
        )}
        {sheet && sheet !== 'add' && (
          <ManageForm
            barber={sheet}
            saving={account.isPending}
            onAccount={(phone) =>
              account.mutate(
                { id: sheet.id, phone },
                {
                  onSuccess: () => {
                    toast(phone ? ar.manage.accountSaved : ar.manage.accountRemoved, 'success');
                    setSheet(null);
                  },
                  onError: (e) => toast(accountError(e), 'error'),
                },
              )
            }
            removing={remove.isPending}
            onRemove={() =>
              remove.mutate(sheet.id, {
                onSuccess: () => setSheet(null),
                onError: (e) => toast(errorMessage(e), 'error'),
              })
            }
          />
        )}
      </Sheet>

      <Sheet visible={leaveOf !== null} onClose={() => setLeaveOf(null)}>
        {leaveOf && (
          <LeaveForm
            barber={leaveOf}
            saving={leave.isPending}
            result={leave.data ?? null}
            onSend={(range, reason) =>
              leave.mutate(
                { barberId: leaveOf.id, ...range, reason },
                { onError: (e) => toast(errorMessage(e), 'error') },
              )
            }
            onClose={() => setLeaveOf(null)}
          />
        )}
      </Sheet>

      <PhotoSheet
        visible={photoOf !== null}
        onClose={() => setPhotoOf(null)}
        title={photoOf?.displayName ?? ar.photo.barberPhoto}
        hasPhoto={!!photoOf?.photoUrl}
        target={{ purpose: 'BARBER_PHOTO', shopId, barberId: photoOf?.id }}
        attach={async (mediaId) => {
          const barber = photoBarber.current;
          if (!barber) return;
          await api.manage.setBarberPhoto(shopId, barber.id, mediaId);
          await Promise.all([list.refetch(), qc.invalidateQueries({ queryKey: ['shops'] })]);
        }}
      />
    </Screen>
  );
}

function AddForm({
  onSave,
  saving,
}: {
  onSave: (input: { displayName: string; phone: string | null }) => void;
  saving: boolean;
}) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [touched, setTouched] = useState(false);
  const local = phone.trim() ? normalizeEgyptPhone(phone) : null;
  const nameError = name.trim().length < 2 ? ar.staff.tooShort(2) : null;
  const phoneError = phone.trim() && !local ? ar.auth.phoneInvalid : null;

  return (
    <Stack className="gap-4 w-full">
      <Text variant="heading" align="center">
        {ar.manage.newBarber}
      </Text>
      <TextField
        label={ar.manage.barberName}
        placeholder={ar.manage.barberNamePlaceholder}
        value={name}
        onChangeText={setName}
        maxLength={60}
        error={touched ? nameError : null}
      />
      <TextField
        label={ar.manage.barberPhone}
        helper={ar.manage.barberPhoneHint}
        placeholder={ar.auth.phonePlaceholder}
        prefix="+20"
        ltr
        keyboardType="phone-pad"
        value={phone}
        onChangeText={setPhone}
        maxLength={14}
        error={touched ? phoneError : null}
      />
      <Button
        label={ar.manage.addBarber}
        loading={saving}
        onPress={() => {
          setTouched(true);
          if (!nameError && !phoneError) onSave({ displayName: name.trim(), phone: local ? toE164(local) : null });
        }}
      />
    </Stack>
  );
}

/** The only conflict here is a phone another chair already uses. */
const accountError = (e: unknown) =>
  e instanceof ApiError && e.code === 'CONFLICT' ? ar.manage.accountTaken : errorMessage(e);

/** One barber: the phone he logs in with, then taking away his login or the whole chair (each asks first). */
function ManageForm({
  barber,
  onAccount,
  onRemove,
  saving,
  removing,
}: {
  barber: ManagedBarber;
  onAccount: (phone: string | null) => void;
  onRemove: () => void;
  saving: boolean;
  removing: boolean;
}) {
  const [ask, setAsk] = useState<'login' | 'barber' | null>(null);
  const [phone, setPhone] = useState(barber.account ? `0${barber.account.phone.slice(3)}` : '');
  const [touched, setTouched] = useState(false);
  const local = normalizeEgyptPhone(phone);
  const e164 = local ? toE164(local) : null;

  if (ask === 'login') {
    return (
      <Stack className="gap-4 w-full">
        <Text variant="heading" align="center">
          {ar.manage.accountRemove}
        </Text>
        <Text tone="textMuted" align="center">
          {ar.manage.accountRemoveHint(barber.displayName)}
        </Text>
        <Button variant="danger" label={ar.manage.accountRemove} loading={saving} onPress={() => onAccount(null)} />
        <Button variant="ghost" label={ar.common.cancel} onPress={() => setAsk(null)} />
      </Stack>
    );
  }
  if (ask === null) {
    return (
      <Stack className="gap-4 w-full">
        <Text variant="heading" align="center">
          {barber.displayName}
        </Text>
        <Text tone="textMuted" align="center">
          {ar.manage.accountHint}
        </Text>
        <TextField
          label={ar.manage.accountPhone}
          helper={barber.account ? ar.manage.accountReplaceHint : undefined}
          placeholder={ar.auth.phonePlaceholder}
          prefix="+20"
          ltr
          keyboardType="phone-pad"
          value={phone}
          onChangeText={setPhone}
          maxLength={14}
          error={touched && !e164 ? ar.auth.phoneInvalid : null}
        />
        <Button
          label={ar.manage.accountSave}
          loading={saving}
          disabled={!!e164 && e164 === barber.account?.phone}
          onPress={() => {
            setTouched(true);
            if (e164) onAccount(e164);
          }}
        />
        {barber.account && (
          <Button variant="outline" label={ar.manage.accountRemove} onPress={() => setAsk('login')} />
        )}
        <Button variant="ghost" label={ar.manage.removeBarber} onPress={() => setAsk('barber')} />
      </Stack>
    );
  }
  return (
    <Stack className="gap-4 w-full">
      <Text variant="heading" align="center">
        {ar.manage.removeBarberTitle}
      </Text>
      <Text tone="textMuted" align="center">
        {ar.manage.removeBarberHint(barber.displayName)}
      </Text>
      <Button variant="danger" label={ar.manage.removeBarber} loading={removing} onPress={onRemove} />
      <Button variant="ghost" label={ar.common.cancel} onPress={() => setAsk(null)} />
    </Stack>
  );
}

type LeaveRange = 'today' | 'tomorrow' | 'both';

/** [from, to) in shop time; `to` runs to 06:00 so after-midnight shifts are covered. */
function leaveRange(r: LeaveRange) {
  const today = localDate(new Date(), env.timezone);
  const end = (days: number) => zonedTime(addDays(today, days), 360, env.timezone).toISOString();
  if (r === 'today') return { from: new Date().toISOString(), to: end(1) };
  if (r === 'tomorrow') return { from: zonedTime(addDays(today, 1), 0, env.timezone).toISOString(), to: end(2) };
  return { from: new Date().toISOString(), to: end(2) };
}

/** Owner: "this barber isn't coming". Sends the leave, then shows who was told / cancelled / needs a call. */
function LeaveForm({
  barber,
  onSend,
  onClose,
  saving,
  result,
}: {
  barber: ManagedBarber;
  onSend: (range: { from: string; to: string }, reason: string) => void;
  onClose: () => void;
  saving: boolean;
  result: BarberLeaveResult | null;
}) {
  const [range, setRange] = useState<LeaveRange>('today');
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const reasonError = reason.trim().length < 2 ? ar.staff.tooShort(2) : null;

  if (result) {
    return (
      <Stack className="w-full gap-3">
        <Text variant="heading" align="center">
          {ar.manage.leaveDone}
        </Text>
        <Text align="center">{ar.manage.leaveNotified(result.notified)}</Text>
        {result.cancelled > 0 && (
          <Text tone="textMuted" align="center">
            {ar.manage.leaveCancelled(result.cancelled)}
          </Text>
        )}
        {result.manual.length > 0 && (
          <Stack className="gap-1">
            <Text tone="warning" align="center">
              {ar.manage.leaveManual(result.manual.length)}
            </Text>
            {result.manual.map((m) => (
              <Text key={m.bookingId} variant="caption" tone="textMuted" align="center">
                {m.code} · {formatTime(m.startsAt, env.timezone)}
              </Text>
            ))}
          </Stack>
        )}
        <Button label={ar.common.done} onPress={onClose} />
      </Stack>
    );
  }

  const options: [LeaveRange, string][] = [
    ['today', ar.manage.leaveToday],
    ['tomorrow', ar.manage.leaveTomorrow],
    ['both', ar.manage.leaveTwoDays],
  ];
  return (
    <Stack className="w-full gap-4">
      <Text variant="heading" align="center">
        {ar.manage.leaveTitle(barber.displayName)}
      </Text>
      <Text tone="textMuted" align="center">
        {ar.manage.leaveHint}
      </Text>
      <Text variant="bodyStrong">{ar.manage.leaveWhen}</Text>
      <Row className="gap-2">
        {options.map(([value, label]) => (
          <Stack key={value} className="flex-1">
            <Button
              label={label}
              size="md"
              variant={range === value ? 'primary' : 'secondary'}
              onPress={() => setRange(value)}
            />
          </Stack>
        ))}
      </Row>
      <TextField
        label={ar.manage.leaveReason}
        placeholder={ar.manage.leaveReasonPlaceholder}
        value={reason}
        onChangeText={setReason}
        maxLength={300}
        error={touched ? reasonError : null}
      />
      <Button
        label={ar.manage.leaveSend}
        variant="danger"
        loading={saving}
        onPress={() => {
          setTouched(true);
          if (!reasonError) onSend(leaveRange(range), reason.trim());
        }}
      />
    </Stack>
  );
}
