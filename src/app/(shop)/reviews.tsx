import { Flag, Star } from 'lucide-react-native';
import { useEffect, useState } from 'react';

import { Box } from '@/components/gluestack/box';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorState,
  Icon,
  ListReveal,
  LoadMore,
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
import { useReportReview, useShopReviews } from '@/hooks/manage';
import { ar } from '@/i18n/ar';
import type { ManagedReview, ReviewReportInput, ReviewReportReason } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { timeAgo } from '@/lib/format';
import { addDismissed, parseDismissed } from '@/lib/review-prompt';
import { storage, StorageKeys } from '@/lib/storage';
import { useAuth } from '@/stores/auth';
import { useCurrentMembership } from '@/stores/mode';

const t = ar.manage;
const STARS = [1, 2, 3, 4, 5];
const REASONS = Object.keys(t.reportReasons) as ReviewReportReason[];

/** Owner: what customers said about the shop, with a way to report a review to support. */
export default function ShopReviews() {
  const m = useCurrentMembership();
  const shopId = m?.role === 'OWNER' ? m.shopId : '';
  const q = useShopReviews(shopId);
  const report = useReportReview();
  const [target, setTarget] = useState<ManagedReview | null>(null);
  const userId = useAuth((s) => s.user?.id);
  // null until read from the device; the API doesn't say who reported
  const [reported, setReported] = useState<string[] | null>(null);

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    storage
      .get(StorageKeys.reviewsReported(userId))
      .catch(() => null)
      .then((raw) => alive && setReported(parseDismissed(raw)));
    return () => {
      alive = false;
    };
  }, [userId]);

  const close = () => {
    setTarget(null);
    report.reset();
  };

  const submit = (id: string, input: ReviewReportInput) =>
    report.mutate(
      { id, ...input },
      {
        onSuccess: () => {
          const next = addDismissed(reported ?? [], [id]);
          setReported(next);
          if (userId) void storage.set(StorageKeys.reviewsReported(userId), JSON.stringify(next)).catch(() => undefined);
          close();
          toast(t.reportSent);
        },
      },
    );

  return (
    <>
      <Screen
        header={<ScreenHeader title={t.reviewsTitle} />}
        onRefresh={() => q.refetch()}
        list={{
          data: q.data ?? [],
          keyExtractor: (r: ManagedReview) => r.id,
          renderItem: ({ item, index }: { item: ManagedReview; index: number }) => (
            <ListReveal index={index}>
              <ReviewCard review={item} reported={reported && reported.includes(item.id)} onReport={() => setTarget(item)} />
            </ListReveal>
          ),
          ItemSeparatorComponent: () => <Box className="h-3" />,
          ListEmptyComponent: q.isPending ? (
            <Stack>
              <Skeleton height={140} />
              <Skeleton height={140} />
            </Stack>
          ) : !q.data ? (
            <ErrorState error={q.error} onRetry={() => q.refetch()} />
          ) : (
            <Box className="pt-12">
              <EmptyState icon={Star} title={t.noReviewsTitle} hint={t.noReviewsHint} />
            </Box>
          ),
          ListFooterComponent: q.data?.length ? (
            <Box className="pt-3">
              <LoadMore query={q} />
            </Box>
          ) : undefined,
        }}
      />
      {target && (
        <ReportSheet
          key={target.id}
          loading={report.isPending}
          error={report.error}
          onClose={() => !report.isPending && close()}
          onSubmit={(input) => submit(target.id, input)}
        />
      )}
    </>
  );
}

function ReviewCard({ review: r, reported, onReport }: { review: ManagedReview; reported: boolean | null; onReport: () => void }) {
  return (
    <Card className="gap-3">
      <Row className="gap-3">
        <Avatar name={r.author} size={44} />
        <Box className="flex-1">
          <Text variant="bodyStrong" numberOfLines={1}>
            {r.author}
          </Text>
          <Text variant="caption" tone="textMuted" numberOfLines={1}>
            {ar.staff.chairOf(r.barber.displayName)} · {timeAgo(r.createdAt)}
          </Text>
        </Box>
        <Row className="gap-0.5" accessible accessibilityRole="image" accessibilityLabel={ar.review.star(r.rating)}>
          {STARS.map((n) => (
            <Icon key={n} icon={Star} size={16} tone={n <= r.rating ? 'accent' : 'textSubtle'} filled={n <= r.rating} />
          ))}
        </Row>
      </Row>
      <Text tone={r.comment ? 'text' : 'textSubtle'}>{r.comment ?? t.reviewNoComment}</Text>
      <Row className="flex-wrap gap-2">
        {r.onTime !== null && (
          <Badge label={r.onTime ? t.reviewOnTime : t.reviewLate} tone={r.onTime ? 'success' : 'warning'} />
        )}
        {r.status === 'HIDDEN' ? (
          <Badge label={t.reviewHidden} />
        ) : r.status === 'REPORTED' ? (
          <Badge label={t.reviewUnderReview} tone="warning" />
        ) : reported ? (
          <Badge label={t.reportedByYou} tone="info" />
        ) : r.reportCount > 0 ? (
          <Badge label={t.reviewHasReport} tone="warning" />
        ) : null}
      </Row>
      {r.status === 'VISIBLE' && reported === false && (
        <Button label={t.reportReview} icon={Flag} variant="outline" size="md" onPress={onReport} />
      )}
    </Card>
  );
}

function ReportSheet({
  loading,
  error,
  onClose,
  onSubmit,
}: {
  loading: boolean;
  error: unknown;
  onClose: () => void;
  onSubmit: (input: ReviewReportInput) => void;
}) {
  const [reason, setReason] = useState<ReviewReportReason | null>(null);
  const [note, setNote] = useState('');
  return (
    <Sheet visible onClose={onClose}>
      <Stack className="gap-4 self-stretch">
        <Text variant="heading" accessibilityRole="header">
          {t.reportReview}
        </Text>
        <Text tone="textMuted">{t.reportReviewHint}</Text>
        <Row className="flex-wrap gap-2">
          {REASONS.map((r) => (
            <Chip key={r} label={t.reportReasons[r]} selected={r === reason} onPress={() => setReason(r)} />
          ))}
        </Row>
        <TextField
          label={t.reportNote}
          value={note}
          onChangeText={setNote}
          multiline
          maxLength={1000}
          error={error ? errorMessage(error) : null}
        />
        <Button
          label={ar.common.send}
          disabled={!reason}
          loading={loading}
          onPress={() => reason && onSubmit({ reason, details: note.trim() || undefined })}
        />
      </Stack>
    </Sheet>
  );
}
