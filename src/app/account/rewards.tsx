import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Gift, Ticket } from 'lucide-react-native';
import { useState } from 'react';

import { Box } from '@/components/gluestack/box';
import { CodeCard, FriendRow, PayoutRow, WalletCard, WithdrawSheet } from '@/components/rewards';
import {
  Button,
  Card,
  ErrorState,
  Icon,
  Row,
  Screen,
  ScreenHeader,
  SectionHeader,
  Skeleton,
  Stack,
  Text,
  TextField,
  toast,
} from '@/components/ui';
import { qk, useMyPayouts, useMyReferrals, useMyRewards } from '@/hooks/queries';
import { ar } from '@/i18n/ar';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { getDeviceId } from '@/stores/auth';
import { radius } from '@/theme';

/** "ادعي صحابك واكسب": the fee-free offer, the invite code, referrals, rewards and withdrawals. */
export default function RewardsScreen() {
  const qc = useQueryClient();
  const q = useMyRewards();
  const referrals = useMyReferrals();
  const payouts = useMyPayouts();
  const [withdrawing, setWithdrawing] = useState(false);
  const refresh = () => qc.invalidateQueries({ queryKey: qk.allGrowth() });

  const header = <ScreenHeader title={ar.rewards.title} />;
  if (!q.data) {
    return (
      <Screen header={header}>
        {q.isError ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : (
          <Stack>
            <Skeleton height={110} radius={radius.xl} />
            <Skeleton height={160} radius={radius.xl} />
            <Skeleton height={120} radius={radius.xl} />
          </Stack>
        )}
      </Screen>
    );
  }

  const r = q.data;
  return (
    <Screen header={header} onRefresh={refresh}>
      <Stack className="gap-6">
        <OfferCard offer={r.offer} />

        <CodeCard code={r.code} shareText={r.shareText} />

        <Card tone="muted" className="gap-2">
          <Text variant="bodyStrong">{ar.rewards.how}</Text>
          {ar.rewards
            .howSteps(r.rules.freeBookingsReferred, r.rules.paidBookingsRequired, r.rules.rewardEgp)
            .map((s, i) => (
              <Text key={i} variant="caption" tone="textMuted">
                {`${i + 1}. ${s}`}
              </Text>
            ))}
          <Text variant="caption" tone="textSubtle">
            {ar.rewards.slowNote}
          </Text>
        </Card>

        <Row className="gap-2">
          <Stat label={ar.rewards.stats.signups} value={r.referrals.signups} />
          <Stat label={ar.rewards.stats.pending} value={r.referrals.pending} />
          <Stat label={ar.rewards.stats.qualified} value={r.referrals.qualified} />
        </Row>

        <WalletCard
          wallet={r.rewards}
          pendingRewardEgp={r.referrals.pendingRewardEgp}
          onWithdraw={() => setWithdrawing(true)}
        />

        {r.canApplyCode && <ApplyCodeCard />}
        {r.referredBy && (
          <Text variant="caption" tone="textSubtle" align="center">
            {ar.rewards.referredBy[r.referredBy.kind]}
          </Text>
        )}

        {!!referrals.data?.length && (
          <Box>
            <SectionHeader title={ar.rewards.friends} />
            <Stack className="gap-2">
              {referrals.data.map((f) => (
                <FriendRow key={f.id} item={f} />
              ))}
            </Stack>
          </Box>
        )}

        {!!payouts.data?.length && (
          <Box>
            <SectionHeader title={ar.rewards.payouts} />
            <Stack className="gap-2">
              {payouts.data.map((p) => (
                <PayoutRow key={p.id} payout={p} />
              ))}
            </Stack>
          </Box>
        )}
      </Stack>

      {withdrawing && (
        <WithdrawSheet
          amountEgp={r.rewards.balanceEgp}
          onClose={() => setWithdrawing(false)}
          submit={(destination) => api.growth.requestPayout(destination)}
          onDone={refresh}
        />
      )}
    </Screen>
  );
}

function OfferCard({ offer }: { offer: { feeEgp: number; freeBookings: number; freeRemaining: number } }) {
  if (offer.feeEgp <= 0) return null;
  return (
    <Card tone="ink" className="p-5 gap-2">
      <Row className="gap-3">
        <Icon icon={Ticket} tone="onInk" size="xl" />
        <Box className="flex-1">
          <Text variant="heading" tone="onInk">
            {ar.rewards.offerTitle}
          </Text>
          <Text variant="bodyStrong" tone="onInk">
            {offer.freeRemaining > 0
              ? ar.rewards.offerLeft(offer.freeRemaining, offer.freeBookings)
              : ar.rewards.offerDone(offer.feeEgp)}
          </Text>
        </Box>
      </Row>
      <Text variant="caption" tone="onInkMuted">
        {ar.rewards.offerExplain}
      </Text>
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <Card className="flex-1 items-center gap-1">
      <Text variant="heading">{value.toLocaleString('en-US')}</Text>
      <Text variant="caption" tone="textSubtle" align="center">
        {label}
      </Text>
    </Card>
  );
}

function ApplyCodeCard() {
  const qc = useQueryClient();
  const [code, setCode] = useState('');
  const apply = useMutation({
    mutationFn: async () => api.growth.applyCode(code.trim(), await getDeviceId()),
    onSuccess: async (data) => {
      qc.setQueryData(qk.rewards(), data);
      await qc.invalidateQueries({ queryKey: qk.allGrowth() });
      toast(ar.rewards.applied);
    },
  });
  return (
    <Card className="gap-3">
      <Row className="gap-3 items-start">
        <Icon icon={Gift} tone="primary" />
        <Box className="flex-1 gap-1">
          <Text variant="bodyStrong">{ar.rewards.haveCode}</Text>
          <Text variant="caption" tone="textMuted">
            {ar.rewards.haveCodeHint}
          </Text>
        </Box>
      </Row>
      <TextField
        label={ar.rewards.applyLabel}
        value={code}
        onChangeText={(t) => {
          setCode(t);
          if (apply.error) apply.reset();
        }}
        placeholder={ar.auth.inviteCodePlaceholder}
        autoCapitalize="characters"
        autoCorrect={false}
        ltr
        maxLength={20}
        error={apply.error ? errorMessage(apply.error) : null}
      />
      <Button
        label={ar.rewards.apply}
        variant="secondary"
        disabled={code.trim().length < 3}
        loading={apply.isPending}
        onPress={() => apply.mutate()}
      />
    </Card>
  );
}
