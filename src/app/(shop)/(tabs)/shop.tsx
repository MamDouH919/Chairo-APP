import { router } from 'expo-router';
import { CalendarClock, Camera, Gift, Image as ImageIcon, Scissors, Star, Store, UserRound } from 'lucide-react-native';
import { useState } from 'react';

import { LogoutCard } from '@/components/logout-card';
import { PhotoSheet } from '@/components/photo-sheet';
import { ShopHeader } from '@/components/shop-header';
import { Card, ListRow, Reveal, Screen, Stack, Text } from '@/components/ui';
import { useManagedBarbers, useManagedServices } from '@/hooks/manage';
import { useShopGrowth } from '@/hooks/queries';
import { ar } from '@/i18n/ar';
import { api } from '@/lib/api';
import { queryClient } from '@/lib/query-client';
import { useCurrentMembership, useMode } from '@/stores/mode';

/** "المحل": the setup hub. Owner: services, shop hours, every chair's hours. Barber: his own hours. */
export default function ShopHub() {
  const m = useCurrentMembership();
  const shopId = m?.shopId ?? '';
  const isOwner = m?.role === 'OWNER';
  const services = useManagedServices(shopId);
  const barbers = useManagedBarbers(shopId, isOwner || !!m?.barberId);
  const [sheet, setSheet] = useState<'cover' | 'me' | null>(null);
  const growth = useShopGrowth(isOwner ? shopId : '');
  const myChair = barbers.data?.find((b) => b.id === m?.barberId);

  if (!m)
    return (
      <Screen header={<ShopHeader />}>
        <Text>{''}</Text>
      </Screen>
    );

  const activeCount = services.data?.filter((s) => s.isActive).length;

  return (
    <Screen
      edgeBottom={false}
      header={<ShopHeader />}
      onRefresh={() => Promise.all([services.refetch(), isOwner ? barbers.refetch() : null])}>
      <Stack className="gap-4 pt-3">
        <Reveal>
          <Card padded={false}>
            <ListRow
              icon={Scissors}
              title={ar.manage.servicesTitle}
              subtitle={activeCount === undefined ? undefined : ar.manage.servicesCount(activeCount)}
              onPress={() => router.push('/services')}
              last={!isOwner && !m.barberId}
            />
            {isOwner && (
              <ListRow
                icon={UserRound}
                title={ar.manage.barbersManageTitle}
                subtitle={
                  barbers.data ? ar.manage.barbersCount(barbers.data.filter((b) => b.isActive).length) : undefined
                }
                onPress={() => router.push('/barbers')}
              />
            )}
            {isOwner && (
              <ListRow
                icon={ImageIcon}
                title={ar.photo.shopCover}
                subtitle={ar.photo.shopCoverHint}
                value={m.coverUrl ? undefined : ar.photo.optional}
                onPress={() => setSheet('cover')}
              />
            )}
            {isOwner && (
              <ListRow
                icon={Gift}
                title={ar.shopGrowth.entry}
                subtitle={growth.data ? ar.shopGrowth.entryHint(growth.data.fees.balanceEgp) : undefined}
                onPress={() => router.push('/growth')}
              />
            )}
            {isOwner && (
              <ListRow
                icon={Star}
                title={ar.manage.reviewsTitle}
                subtitle={ar.manage.reviewsHint}
                onPress={() => router.push('/reviews')}
              />
            )}
            {isOwner && (
              <ListRow
                icon={Store}
                title={ar.manage.shopHoursTitle}
                subtitle={ar.manage.shopHoursHint}
                onPress={() => router.push('/hours')}
                last={!m.barberId}
              />
            )}
            {m.barberId && (
              <ListRow
                icon={Camera}
                title={ar.photo.barberPhoto}
                value={myChair?.photoUrl ? undefined : ar.photo.optional}
                onPress={() => setSheet('me')}
              />
            )}
            {m.barberId && (
              <ListRow
                icon={CalendarClock}
                title={ar.manage.myHoursTitle}
                subtitle={ar.manage.myHoursHint}
                onPress={() =>
                  router.push({
                    pathname: '/barber-hours',
                    params: { barberId: m.barberId!, name: m.barberName ?? '' },
                  })
                }
                last
              />
            )}
          </Card>
        </Reveal>

        <Reveal index={1}>
          <LogoutCard />
        </Reveal>
      </Stack>

      <PhotoSheet
        visible={sheet === 'cover'}
        onClose={() => setSheet(null)}
        title={ar.photo.shopCover}
        hint={ar.photo.shopCoverHint}
        hasPhoto={!!m.coverUrl}
        target={{ purpose: 'SHOP_COVER', shopId }}
        aspect={[16, 9]}
        attach={async (mediaId) => {
          await api.manage.setShopCover(shopId, mediaId);
          await Promise.all([useMode.getState().resolve(), queryClient.invalidateQueries({ queryKey: ['shops'] })]);
        }}
      />
      {m.barberId && (
        <PhotoSheet
          visible={sheet === 'me'}
          onClose={() => setSheet(null)}
          title={ar.photo.barberPhoto}
          hasPhoto={!!myChair?.photoUrl}
          target={{ purpose: 'BARBER_PHOTO', shopId, barberId: m.barberId }}
          attach={async (mediaId) => {
            await api.manage.setBarberPhoto(shopId, m.barberId!, mediaId);
            await Promise.all([barbers.refetch(), queryClient.invalidateQueries({ queryKey: ['shops'] })]);
          }}
        />
      )}
    </Screen>
  );
}
