import { LogOut } from 'lucide-react-native';
import { useState } from 'react';

import { Button, Card, ListRow, Sheet, Stack, Text } from '@/components/ui';
import { ar } from '@/i18n/ar';
import { useAuth } from '@/stores/auth';

/** The logout row with its confirm sheet. Shared by the customer account tab and the shop hub. */
export function LogoutCard() {
  const [confirming, setConfirming] = useState(false);
  const close = () => setConfirming(false);

  return (
    <>
      <Card padded={false} className="overflow-hidden">
        <ListRow icon={LogOut} title={ar.account.logout} danger onPress={() => setConfirming(true)} last />
      </Card>
      <Sheet visible={confirming} onClose={close}>
        <LogoutConfirm onCancel={close} onDone={close} />
      </Sheet>
    </>
  );
}

/** Sheet content: asks before signing out. `onDone` closes the sheet it sits in. */
export function LogoutConfirm({ onCancel, onDone }: { onCancel: () => void; onDone: () => void }) {
  return (
    <Stack className="gap-4 self-stretch">
      <Text variant="heading" align="center">
        {ar.account.logoutConfirm}
      </Text>
      <Stack className="gap-2">
        <Button
          label={ar.account.logout}
          variant="danger"
          onPress={() => {
            onDone();
            void useAuth.getState().signOut();
          }}
        />
        <Button label={ar.common.cancel} variant="ghost" onPress={onCancel} />
      </Stack>
    </Stack>
  );
}
