import { useMutation } from '@tanstack/react-query';
import { Share2, Wallet } from 'lucide-react-native';
import { useState } from 'react';
import { Share } from 'react-native';

import { Box } from '@/components/gluestack/box';
import { Badge, Button, Card, Icon, Row, Sheet, Stack, Text, TextField, toast } from '@/components/ui';
import { ar } from '@/i18n/ar';
import type { Payout, ReferralItem, RewardWallet } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { formatDayMonth, formatPrice } from '@/lib/format';

const STATUS_TONE = { PENDING: 'info', QUALIFIED: 'success', VOID: 'danger' } as const;
const PAYOUT_TONE = { REQUESTED: 'info', PAID: 'success', REJECTED: 'danger' } as const;

/** Invite code, rewards wallet, referral and withdrawal rows: shared by the customer and owner screens. */
export function CodeCard({ code, shareText, hint }: { code: string; shareText: string; hint?: string }) {
  const share = () => {
    void Share.share({ message: shareText }).catch(() => undefined);
  };
  return (
    <Card className="gap-3">
      <Text variant="caption" tone="textSubtle">
        {ar.rewards.myCode}
      </Text>
      <Text
        variant="display"
        tone="primary"
        align="center"
        selectable
        accessibilityLabel={code.split('').join(' ')}
        style={{ letterSpacing: 4, writingDirection: 'ltr' }}>
        {code}
      </Text>
      {hint ? (
        <Text variant="caption" tone="textMuted">
          {hint}
        </Text>
      ) : null}
      <Button label={ar.rewards.share} icon={Share2} onPress={share} />
    </Card>
  );
}

export function WalletCard({
  wallet,
  pendingRewardEgp,
  onWithdraw,
}: {
  wallet: RewardWallet;
  pendingRewardEgp: number;
  onWithdraw: () => void;
}) {
  return (
    <Card className="gap-3">
      <Row className="gap-3">
        <Icon icon={Wallet} tone="primary" size="xl" />
        <Box className="flex-1">
          <Text variant="caption" tone="textSubtle">
            {ar.rewards.balance}
          </Text>
          <Text variant="title">{formatPrice(wallet.balanceEgp)}</Text>
        </Box>
      </Row>
      {pendingRewardEgp > 0 && (
        <Text variant="caption" tone="textMuted">
          {ar.rewards.pendingRewards(pendingRewardEgp)}
        </Text>
      )}
      {wallet.requestedEgp > 0 && (
        <Text variant="caption" tone="textMuted">
          {ar.rewards.requested(wallet.requestedEgp)}
        </Text>
      )}
      {wallet.paidOutEgp > 0 && (
        <Text variant="caption" tone="textMuted">
          {ar.rewards.paidOut(wallet.paidOutEgp)}
        </Text>
      )}
      <Button
        label={ar.rewards.withdraw}
        variant="secondary"
        disabled={!wallet.canWithdraw}
        onPress={onWithdraw}
      />
      {!wallet.canWithdraw && (
        <Text variant="caption" tone="textSubtle" align="center">
          {ar.rewards.withdrawMin(wallet.minPayoutEgp)}
        </Text>
      )}
    </Card>
  );
}

export function FriendRow({ item }: { item: ReferralItem }) {
  return (
    <Card>
      <Row className="gap-3">
        <Box className="flex-1 gap-0.5">
          <Text variant="bodyStrong">{item.name}</Text>
          <Text variant="caption" tone="textSubtle">
            {ar.rewards.friendProgress(Math.min(item.paidDone, item.requiredPaidBookings), item.requiredPaidBookings)}
          </Text>
        </Box>
        <Badge label={ar.rewards.status[item.status]} tone={STATUS_TONE[item.status]} />
      </Row>
    </Card>
  );
}

export function PayoutRow({ payout }: { payout: Payout }) {
  return (
    <Card>
      <Row className="gap-3">
        <Box className="flex-1 gap-0.5">
          <Text variant="bodyStrong">{formatPrice(payout.amountEgp)}</Text>
          <Text variant="caption" tone="textSubtle">
            {formatDayMonth(payout.createdAt)} · {payout.destination}
          </Text>
        </Box>
        <Badge label={ar.rewards.payoutStatus[payout.status]} tone={PAYOUT_TONE[payout.status]} />
      </Row>
    </Card>
  );
}

export function WithdrawSheet({
  amountEgp,
  onClose,
  submit,
  onDone,
}: {
  amountEgp: number;
  onClose: () => void;
  submit: (destination: string) => Promise<unknown>;
  onDone: () => unknown;
}) {
  const [destination, setDestination] = useState('');
  const send = useMutation({
    mutationFn: () => submit(destination.trim()),
    onSuccess: async () => {
      await onDone();
      toast(ar.rewards.withdrawSent);
      onClose();
    },
  });
  return (
    <Sheet visible onClose={onClose}>
      <Stack className="gap-4 self-stretch">
        <Text variant="heading" accessibilityRole="header">
          {ar.rewards.withdrawTitle} · {formatPrice(amountEgp)}
        </Text>
        <Text tone="textMuted">{ar.rewards.withdrawHint}</Text>
        <TextField
          label={ar.rewards.withdrawLabel}
          value={destination}
          onChangeText={setDestination}
          keyboardType="phone-pad"
          ltr
          autoFocus
          maxLength={30}
          error={send.error ? errorMessage(send.error) : null}
        />
        <Button
          label={ar.rewards.withdrawSend}
          disabled={destination.trim().length < 5}
          loading={send.isPending}
          onPress={() => send.mutate()}
        />
      </Stack>
    </Sheet>
  );
}
