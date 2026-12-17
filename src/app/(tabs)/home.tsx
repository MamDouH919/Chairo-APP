import { router } from 'expo-router';
import { Bell, ChevronDown, Gift, MapPin, Search, Store } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Linking } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Box } from '@/components/gluestack/box';
import { Input, InputField, InputIcon, InputSlot } from '@/components/gluestack/input';
import { Pressable } from '@/components/gluestack/pressable';
import { PlacePicker } from '@/components/place-picker';
import { AvatarMenuButton } from '@/components/mode-menu';
import { BookingActionCard } from '@/components/booking-action-card';
import { NextBookingHero } from '@/components/booking-card';
import { RestrictionNotice } from '@/components/restriction-notice';
import { ShopCard, ShopCardSkeleton } from '@/components/shop-card';
import {
  Card,
  EmptyState,
  ErrorState,
  Icon,
  IconButton,
  ListReveal,
  LoadMore,
  Reveal,
  Row,
  Screen,
  SectionHeader,
  Stack,
  Text,
} from '@/components/ui';
import { useBookingFee, useMyBookings, useShopFeed, useUnreadCount } from '@/hooks/queries';
import { ar } from '@/i18n/ar';
import { useAuth } from '@/stores/auth';
import { useHasShops } from '@/stores/mode';
import { usePlace } from '@/stores/place';
import { space } from '@/theme';

const ShopGap = () => <Box className="h-4" />;

export default function Home() {
  const insets = useSafeAreaInsets();
  const user = useAuth((s) => s.user);
  const upcoming = useMyBookings('upcoming');
  const unread = useUnreadCount().data ?? 0;
  const fee = useBookingFee().data;
  const hasShops = useHasShops();
  const [q, setQ] = useState('');

  const next = upcoming.data?.[0];
  const [term, setTerm] = useState('');
  const [picking, setPicking] = useState(false);
  const place = usePlace();
  const { load } = place;

  // First open asks for the location: the customer's city decides which shops come first.
  useEffect(() => void load(), [load]);

  useEffect(() => {
    const t = setTimeout(() => setTerm(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  const city = place.city;
  // Wait for the first answer about the city, so the list doesn't load once and then reorder.
  const settled = place.loaded && (!!city || place.status !== 'locating') && place.status !== 'idle';
  const shops = useShopFeed(
    { cityId: city?.id, coords: place.coords ?? undefined, q: term || undefined },
    settled,
  );
  const rows = shops.data ?? [];

  /** The heading above a row, when a new group starts there. */
  const headingAt = (i: number) => {
    if (term) return null;
    if (!city) return i === 0 ? ar.home.allShops : null;
    const here = (n: number) => rows[n]?.cityId === city.id;
    if (i === 0) return here(0) ? ar.home.shopsIn(city.nameAr) : ar.home.otherShops;
    return here(i - 1) && !here(i) ? ar.home.otherShops : null;
  };

  return (
    <Screen
      edgeBottom={false}
      header={<Box style={{ height: insets.top }} />}
      scrollTitle={ar.tabs.home}
      onRefresh={() => Promise.all([shops.refetch(), upcoming.refetch()])}
      contentStyle={{ paddingTop: space.lg }}
      list={{
        data: rows,
        keyExtractor: (shop) => shop.id,
        renderItem: ({ item, index }) => (
          <ListReveal index={index}>
            <Heading title={headingAt(index)} spaced={index > 0} />
            <ShopCard shop={item} />
          </ListReveal>
        ),
        ListFooterComponent: rows.length ? (
          <Box className="pt-3">
            <LoadMore query={shops} />
          </Box>
        ) : undefined,
        ItemSeparatorComponent: ShopGap,
        ListHeaderComponent: (
          <Stack className="gap-6">
            {/* greeting */}
            <Row className="justify-between">
              <Box className="flex-1 gap-0.5">
                <Row>
                  <Text variant="title">{ar.home.greeting(user?.name)}</Text>
                </Row>
                <Text tone="textMuted">{ar.home.subtitle}</Text>
              </Box>
              <IconButton
                icon={Bell}
                label={ar.tabs.notifications}
                badge={unread > 0}
                onPress={() => router.navigate('/notifications')}
              />
              {hasShops && <AvatarMenuButton />}
            </Row>

            <PlaceBar onPick={() => setPicking(true)} />

            <Input className="h-13.5 rounded-full border shadow-sm">
              <InputSlot className="ps-4">
                <InputIcon as={Search} className="text-subtle-foreground" />
              </InputSlot>
              <InputField
                value={q}
                onChangeText={setQ}
                placeholder={ar.home.searchPlaceholder}
                accessibilityLabel={ar.home.searchPlaceholder}
                returnKeyType="search"
              />
            </Input>

            {!q && <RestrictionNotice linkToRecord />}

            {next && !q && (
              <Reveal style={{ gap: 12 }}>
                <NextBookingHero booking={next} />
                <BookingActionCard booking={next} />
              </Reveal>
            )}

            {!next && !q && fee && fee.standardFeeEgp > 0 && fee.freeRemaining > 0 && (
              <Reveal>
                <Pressable accessibilityRole="button" onPress={() => router.push('/account/rewards')}>
                  <Card tone="muted">
                    <Row className="gap-3 items-start">
                      <Icon icon={Gift} tone="primary" />
                      <Box className="flex-1 gap-0.5">
                        <Text variant="bodyStrong">{ar.home.offerTitle(fee.freeRemaining)}</Text>
                        <Text variant="caption" tone="textMuted">
                          {ar.home.offerBody}
                        </Text>
                      </Box>
                    </Row>
                  </Card>
                </Pressable>
              </Reveal>
            )}

            {city && !term && rows.length > 0 && rows[0].cityId !== city.id && (
              <Text tone="textMuted">{ar.home.noneInCity(city.nameAr)}</Text>
            )}
            <Box />
          </Stack>
        ),
        ListEmptyComponent: shops.isPending ? (
          <Stack className="gap-4">
            <ShopCardSkeleton />
            <ShopCardSkeleton />
          </Stack>
        ) : shops.isError ? (
          <ErrorState error={shops.error} onRetry={() => shops.refetch()} />
        ) : (
          <EmptyState icon={Store} title={term ? ar.home.noResults : ar.home.noShops} />
        ),
      }}
      overlay={
        <PlacePicker
          visible={picking}
          onClose={() => setPicking(false)}
          onPick={(c) => void place.pick(c)}
          onUseLocation={() => void place.locate()}
        />
      }
    />
  );
}

function Heading({ title, spaced }: { title: string | null; spaced: boolean }) {
  if (!title) return null;
  return (
    <Box className={spaced ? 'pt-4' : ''}>
      <SectionHeader title={title} />
    </Box>
  );
}

/** Which city the list is for, and what to do when we don't know it. */
function PlaceBar({ onPick }: { onPick: () => void }) {
  const { status, city } = usePlace();
  const problem =
    status === 'denied' ? ar.place.denied : status === 'failed' ? ar.place.failed : status === 'outside' ? ar.place.outside : null;
  return (
    <Box className="gap-2">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={city ? `${city.nameAr}، ${ar.place.change}` : ar.place.pickCity}
        onPress={onPick}
        className="min-h-11 flex-row items-center gap-2 self-start rounded-full border border-border bg-card px-4">
        <Icon icon={MapPin} size={16} tone="primary" />
        <Text variant="label">
          {city?.nameAr ?? (status === 'locating' || status === 'idle' ? ar.place.locating : ar.place.pickCity)}
        </Text>
        <Icon icon={ChevronDown} size={16} tone="textSubtle" />
      </Pressable>
      {problem && !city && (
        <Text variant="caption" tone="textMuted">
          {problem}
        </Text>
      )}
      {status === 'denied' && !city && (
        <Pressable accessibilityRole="button" hitSlop={10} onPress={() => void Linking.openSettings()}>
          <Text variant="label" tone="primary">
            {ar.place.openSettings}
          </Text>
        </Pressable>
      )}
    </Box>
  );
}
