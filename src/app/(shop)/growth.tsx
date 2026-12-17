import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { CircleAlert, Receipt } from 'lucide-react-native';
import { useState } from 'react';

import { Box } from '@/components/gluestack/box';
import { CodeCard, WalletCard, WithdrawSheet } from '@/components/rewards';
import {
  Card,
  Divider,
  ErrorState,
  Icon,
  Row,
  Screen,
  ScreenHeader,
  SectionHeader,
  Skeleton,
  Stack,
  Text,
} from '@/components/ui';
import { qk, useShopGrowth } from '@/hooks/queries';
import { ar } from '@/i18n/ar';
import { api, type ShopFeeEntry } from '@/lib/api';
import { formatDayMonth, formatPrice } from '@/lib/format';
import { useCurrentMembership } from '@/stores/mode';
import { radius } from '@/theme';

const t = ar.shopGrowth;

/**
 * Owner: the Rizerv app fees the shop collected in cash and owes (with the debt limit), how to
 * settle them, the shop's invite code and the rewards it earned. The barber pays no subscription.
 */
export default function ShopGrowthScreen() {
  const qc = useQueryClient();
  const m = useCurrentMembership();
  const shopId = m?.role === 'OWNER' ? m.shopId : '';
  const q = useShopGrowth(shopId);
  const [withdrawing, setWithdrawing] = useState(false);
  const refresh = () => qc.invalidateQueries({ queryKey: qk.shopGrowth(shopId) });

  const header = <ScreenHeader title={t.title} onBack={() => router.back()} />;
  if (!q.data) {
    return (
      <Screen header={header}>
        {q.isError ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : (
          <Stack>
            <Skeleton height={150} radius={radius.xl} />
            <Skeleton height={160} radius={radius.xl} />
          </Stack>
        )}
      </Screen>
    );
  }

  const g = q.data;
  const { fees } = g;
  const near = !fees.paused && fees.limitEgp > 0 && fees.balanceEgp >= fees.limitEgp * 0.75;
  const instructions = g.paymentInstructions.ar.trim();

  return (
    <Screen header={header} onRefresh={refresh}>
      <Stack className="gap-6">
        <Card tone="ink" className="p-5 gap-2">
          <Text variant="caption" tone="onInkMuted">
            {t.balance}
          </Text>
          <Text variant="display" tone="onInk">
            {formatPrice(fees.balanceEgp)}
          </Text>
          <Text variant="caption" tone="onInkMuted">
            {t.collected(fees.feesEgp, fees.paidBookings)}
            {fees.settledEgp > 0 ? ` · ${t.settled(fees.settledEgp)}` : ''}
            {fees.limitEgp > 0 ? ` · ${t.limit(fees.limitEgp)}` : ''}
          </Text>
        </Card>

        {(fees.paused || near) && (
          <Card tone="muted">
            <Row className="gap-3 items-start">
              <Icon icon={CircleAlert} tone={fees.paused ? 'danger' : 'warning'} />
              <Text variant="caption" tone="textMuted" className="flex-1">
                {fees.paused ? t.paused : t.nearLimit}
              </Text>
            </Row>
          </Card>
        )}

        <Text variant="caption" tone="textMuted">
          {t.feesExplain(fees.feePerBookingEgp)}
        </Text>

        {instructions ? (
          <Box>
            <SectionHeader title={t.howToPay} />
            <Card tone="muted">
              <Text selectable>{instructions}</Text>
            </Card>
          </Box>
        ) : null}

        {fees.recent.length > 0 && (
          <Box>
            <SectionHeader title={t.recent} />
            <Card padded={false}>
              {fees.recent.map((e, i) => (
                <FeeRow key={e.id} entry={e} last={i === fees.recent.length - 1} />
              ))}
            </Card>
          </Box>
        )}

        <Box>
          <SectionHeader title={t.codeTitle} />
          <CodeCard
            code={g.code}
            shareText={g.shareText}
            hint={t.codeHint(g.rules.rewardEgp, g.rules.paidBookingsRequired)}
          />
        </Box>

        <Row className="gap-2">
          <Stat label={ar.rewards.stats.signups} value={g.referrals.signups} />
          <Stat label={ar.rewards.stats.pending} value={g.referrals.pending} />
          <Stat label={ar.rewards.stats.qualified} value={g.referrals.qualified} />
        </Row>

        <WalletCard
          wallet={g.rewards}
          pendingRewardEgp={g.referrals.pendingRewardEgp}
          onWithdraw={() => setWithdrawing(true)}
        />
      </Stack>

      {withdrawing && (
        <WithdrawSheet
          amountEgp={g.rewards.balanceEgp}
          onClose={() => setWithdrawing(false)}
          submit={(destination) => api.shopGrowth.requestPayout(shopId, destination)}
          onDone={refresh}
        />
      )}
    </Screen>
  );
}

function FeeRow({ entry: e, last }: { entry: ShopFeeEntry; last: boolean }) {
  return (
    <Box>
      <Row className="gap-3 px-4 py-3">
        <Icon icon={Receipt} tone="textSubtle" />
        <Box className="flex-1">
          <Text variant="body">
            {t.kind[e.kind]}
            {e.bookingCode ? ` · ${e.bookingCode}` : ''}
          </Text>
          <Text variant="caption" tone="textSubtle">
            {formatDayMonth(e.createdAt)}
            {e.note ? ` · ${e.note}` : ''}
          </Text>
        </Box>
        <Text variant="bodyStrong" tone={e.amountEgp < 0 ? 'success' : 'text'} style={{ writingDirection: 'ltr' }}>
          {e.amountEgp > 0 ? '+' : '−'}
          {formatPrice(Math.abs(e.amountEgp))}
        </Text>
      </Row>
      {!last && <Divider />}
    </Box>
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
