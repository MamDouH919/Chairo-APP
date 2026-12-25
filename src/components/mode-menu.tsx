import { router } from 'expo-router';
import { Check, LogOut, Scissors, Store, UserRound } from 'lucide-react-native';
import { useState } from 'react';

import { Box } from '@/components/gluestack/box';
import { Pressable } from '@/components/gluestack/pressable';

import { LogoutConfirm } from '@/components/logout-card';
import { Avatar, Badge, Icon, ListRow, Sheet, Stack, Text } from '@/components/ui';
import { ar } from '@/i18n/ar';
import type { StaffMembership } from '@/lib/api/types';
import { formatPhone } from '@/lib/format';
import { activeMemberships } from '@/lib/landing';
import { useAuth } from '@/stores/auth';
import { useManagedBarbers } from '@/hooks/manage';
import { useCurrentMembership, useMode } from '@/stores/mode';

/** Customer → shop: re-checks memberships, then lands on the last shop, the picker, or "no shop". */
export async function switchToShopMode() {
  await useMode.getState().resolve({ intent: 'barber' });
  router.replace('/');
}

export async function switchToCustomerMode() {
  await useMode.getState().enterCustomer();
  router.replace('/');
}

export async function openShop(shopId: string) {
  await useMode.getState().enterShop(shopId);
  router.replace('/');
}

export const roleLine = (m: StaffMembership) =>
  m.role === 'BARBER' && m.barberName
    ? `${ar.staff.roles.BARBER} · ${ar.staff.chairOf(m.barberName)}`
    : ar.staff.roles[m.role];

/**
 * The face of the account in the current mode. In shop mode: the chair's photo when this account has
 * a chair there, else the shop cover, else the user's own photo. In customer mode: the user's photo.
 */
function useModeAvatarUrl() {
  const userUrl = useAuth((s) => s.user?.avatarUrl ?? null);
  const m = useCurrentMembership();
  // same query as the shop hub and barbers screen, so a new chair photo shows here once they refetch
  const barbers = useManagedBarbers(m?.shopId ?? '', !!m?.barberId);
  if (!m) return userUrl;
  const chair = m.barberId ? barbers.data?.find((b) => b.id === m.barberId) : undefined;
  return chair?.photoUrl || m.coverThumbUrl || m.coverUrl || userUrl;
}

/** Header avatar: opens the mode menu. */
export function AvatarMenuButton({ size = 44 }: { size?: number }) {
  const name = useAuth((s) => s.user?.name ?? '?');
  const avatarUrl = useModeAvatarUrl();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={ar.staff.menuTitle}
        hitSlop={6}
        onPress={() => setOpen(true)}
        className="min-w-12 items-center data-[active=true]:opacity-70">
        <Avatar name={name} url={avatarUrl} size={size} />
      </Pressable>
      <ModeMenu visible={open} onClose={() => setOpen(false)} />
    </>
  );
}

/** Who am I, which shop, and the mode switch. Big rows, no typing. */
export function ModeMenu({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <Sheet visible={visible} onClose={onClose}>
      <ModeMenuBody onClose={onClose} />
    </Sheet>
  );
}

/** Lives inside the sheet so `confirmingLogout` resets each time the sheet unmounts. */
function ModeMenuBody({ onClose }: { onClose: () => void }) {
  const [confirmingLogout, setConfirmingLogout] = useState(false);
  const user = useAuth((s) => s.user);
  const mode = useMode((s) => s.mode);
  const shopId = useMode((s) => s.shopId);
  const shops = activeMemberships(useMode((s) => s.memberships));
  const inShop = mode === 'shop';

  const run = (fn: () => Promise<void>) => {
    onClose();
    void fn();
  };

  // Swapped in place: iOS can't reliably open a second modal while this one closes.
  if (confirmingLogout) return <LogoutConfirm onCancel={() => setConfirmingLogout(false)} onDone={onClose} />;

  return (
    <Stack className="gap-4 self-stretch">
      <Box className="flex-row items-center gap-3">
        <Avatar name={user?.name ?? '?'} url={user?.avatarUrl} size={52} />
        <Box className="flex-1">
          <Text variant="heading" numberOfLines={1}>
            {user?.name}
          </Text>
          <Text variant="label" tone="textMuted">
            {user ? formatPhone(user.phone) : ''}
          </Text>
        </Box>
      </Box>

      {inShop && shops.length > 1 && (
        <Stack className="gap-2">
          <Text variant="overline" tone="textSubtle">
            {ar.staff.switchShop}
          </Text>
          {shops.map((m) => (
            <ShopOption
              key={m.shopId}
              m={m}
              selected={m.shopId === shopId}
              onPress={() => run(() => openShop(m.shopId))}
            />
          ))}
        </Stack>
      )}

      <Box className="overflow-hidden rounded-lg border border-border">
        {inShop ? (
          <ListRow
            icon={UserRound}
            title={ar.staff.customerMode}
            subtitle={ar.staff.customerModeHint}
            onPress={() => run(switchToCustomerMode)}
          />
        ) : (
          <ListRow
            icon={shops.length ? Store : Scissors}
            title={shops.length ? ar.staff.shopMode : ar.staff.imBarber}
            subtitle={shops.length ? ar.staff.shopModeHint : undefined}
            onPress={() => run(switchToShopMode)}
          />
        )}
        <ListRow
          icon={LogOut}
          title={ar.account.logout}
          danger
          last
          onPress={() => setConfirmingLogout(true)}
        />
      </Box>
    </Stack>
  );
}

export function ShopOption({ m, selected, onPress }: { m: StaffMembership; selected?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: !!selected }}
      accessibilityLabel={`${m.shopName}، ${roleLine(m)}`}
      onPress={onPress}
      className={`min-h-18 flex-row items-center gap-3 rounded-lg bg-card p-3 data-[active=true]:bg-muted ${
        selected ? 'border-2 border-primary-strong' : 'border border-border'
      }`}>
      <Avatar name={m.shopName} url={m.coverThumbUrl ?? m.coverUrl} size={48} />
      <Box className="flex-1 gap-0.5">
        <Text variant="bodyStrong" numberOfLines={1}>
          {m.shopName}
        </Text>
        <Box className="flex-row">
          <Badge label={roleLine(m)} tone={m.role === 'OWNER' ? 'accent' : 'primary'} />
        </Box>
      </Box>
      {selected && <Icon icon={Check} tone="primary" size="lg" />}
    </Pressable>
  );
}
