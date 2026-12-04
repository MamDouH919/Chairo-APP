import { UserRound } from 'lucide-react-native';

import { StaffTopBar } from '@/components/staff-top-bar';
import { AvatarMenuButton, openShop, ShopOption, switchToCustomerMode } from '@/components/mode-menu';
import { Button, Reveal, Screen, Stack, Text } from '@/components/ui';
import { ar } from '@/i18n/ar';
import { activeMemberships } from '@/lib/landing';
import { useMode } from '@/stores/mode';

/** 2+ shops and none remembered: pick one. The choice is remembered per user. */
export default function PickShop() {
  const shops = activeMemberships(useMode((s) => s.memberships));
  return (
    <Screen
      header={<StaffTopBar right={<AvatarMenuButton size={40} />} />}
      footer={<Button label={ar.staff.asCustomer} icon={UserRound} variant="outline" onPress={switchToCustomerMode} />}>
      <Stack className="gap-6 pt-4">
        <Stack className="gap-1">
          <Text variant="title" accessibilityRole="header">
            {ar.staff.pickTitle}
          </Text>
          <Text tone="textMuted">{ar.staff.pickHint}</Text>
        </Stack>
        <Stack className="gap-3">
          {shops.map((m, i) => (
            <Reveal key={m.shopId} index={i}>
              <ShopOption m={m} onPress={() => void openShop(m.shopId)} />
            </Reveal>
          ))}
        </Stack>
      </Stack>
    </Screen>
  );
}
