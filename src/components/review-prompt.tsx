import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { usePathname } from 'expo-router';
import { Star } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { Pressable } from '@/components/gluestack/pressable';
import { qk, useCreateReview, usePendingReviews } from '@/hooks/queries';
import { ar } from '@/i18n/ar';
import type { CreateReviewInput, PendingReview } from '@/lib/api';
import { errorCode, errorMessage } from '@/lib/errors';
import { addDismissed, canInterrupt, nextToReview, parseDismissed } from '@/lib/review-prompt';
import { storage, StorageKeys } from '@/lib/storage';
import { useAuth } from '@/stores/auth';
import { useReviewPrompt } from '@/stores/review-prompt';

import { Avatar, Button, Chip, Icon, Row, Sheet, Stack, Text, TextField, toast, useOpenSheets } from './ui';

const STARS = [1, 2, 3, 4, 5];
/** Trying again can't help: the visit was rated elsewhere, or can't be rated any more. */
const FINAL_ERRORS = ['REVIEW_EXISTS', 'REVIEW_NOT_ALLOWED', 'BOOKING_NOT_FOUND'];

/** Asks for a rating once the barber finishes. Mounted once, over every customer screen. */
export function ReviewPrompt() {
  const qc = useQueryClient();
  const pathname = usePathname();
  const userId = useAuth((s) => s.user?.id);
  const pending = usePendingReviews().data;
  const sheetsOpen = useOpenSheets((s) => s.count);
  const { visible, target, openId, open, close } = useReviewPrompt();
  /** null until read from storage */
  const [dismissed, setDismissed] = useState<string[] | null>(null);
  const create = useCreateReview();

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    storage
      .get(StorageKeys.reviewsDismissed(userId))
      .catch(() => null)
      .then((raw) => alive && setDismissed(parseDismissed(raw)));
    return () => {
      alive = false;
      useReviewPrompt.setState({ visible: false, target: null });
    };
  }, [userId]);

  // A visit just finished: the booking on screen still says "in progress".
  const newestId = pending?.[0]?.bookingId;
  const seenId = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!newestId || seenId.current === newestId) return;
    seenId.current = newestId;
    void qc.invalidateQueries({ queryKey: qk.allBookings() });
    void qc.invalidateQueries({ queryKey: qk.allBookingDetails() });
  }, [newestId, qc]);

  useEffect(() => {
    if (visible || !pending || !dismissed || sheetsOpen > 0 || !canInterrupt(pathname)) return;
    const next = nextToReview(pending, dismissed);
    if (next) open(next);
  }, [visible, pending, dismissed, sheetsOpen, pathname, open]);

  const finish = () => {
    const ids = [...(target ? [target.bookingId] : []), ...(pending ?? []).map((p) => p.bookingId)];
    const next = addDismissed(dismissed ?? [], ids);
    setDismissed(next);
    if (userId) void storage.set(StorageKeys.reviewsDismissed(userId), JSON.stringify(next)).catch(() => undefined);
    close();
    create.reset();
  };

  return (
    <Sheet visible={visible} onClose={() => !create.isPending && finish()}>
      {target && (
        <ReviewForm
          key={openId}
          target={target}
          loading={create.isPending}
          error={create.error}
          onClose={finish}
          onSubmit={({ rating, onTime, comment }) =>
            create.mutate(
              { bookingId: target.bookingId, rating, onTime, comment: comment || undefined },
              {
                onSuccess: () => {
                  finish();
                  toast(ar.review.sent);
                },
                onError: (e) => {
                  if (!FINAL_ERRORS.includes(errorCode(e))) return;
                  finish();
                  toast(errorMessage(e), 'error');
                  void qc.invalidateQueries({ queryKey: qk.pendingReviews() });
                },
              },
            )
          }
        />
      )}
    </Sheet>
  );
}

function ReviewForm({
  target,
  loading,
  error,
  onClose,
  onSubmit,
}: {
  target: PendingReview;
  loading: boolean;
  error: unknown;
  onClose: () => void;
  onSubmit: (input: CreateReviewInput) => void;
}) {
  const [rating, setRating] = useState(0);
  const [onTime, setOnTime] = useState<boolean>();
  const [comment, setComment] = useState('');

  return (
    <Stack className="gap-4 self-stretch">
      <Stack className="items-center gap-2">
        <Avatar
          name={target.barber.displayName}
          url={target.barber.photoThumbUrl ?? target.barber.photoUrl}
          size={64}
        />
        <Text variant="heading" align="center" accessibilityRole="header">
          {ar.review.title}
        </Text>
        <Text tone="textMuted" align="center">
          {ar.review.subtitle(target.barber.displayName, target.shop.name)}
        </Text>
      </Stack>

      <Stack className="items-center gap-1">
        <Row className="justify-center gap-1" accessibilityRole="radiogroup" accessibilityLabel={ar.review.stars}>
          {STARS.map((n) => (
            <Pressable
              key={n}
              accessibilityRole="radio"
              accessibilityLabel={ar.review.star(n)}
              accessibilityState={{ checked: rating === n, disabled: loading }}
              disabled={loading}
              onPress={() => {
                setRating(n);
                if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
              }}
              className="h-13 w-13 items-center justify-center data-[active=true]:opacity-70">
              <Icon
                icon={Star}
                size={40}
                tone={n <= rating ? 'accent' : 'textSubtle'}
                filled={n <= rating}
              />
            </Pressable>
          ))}
        </Row>
        <Text variant="label" tone={rating ? 'accent' : 'textSubtle'} align="center" accessibilityLiveRegion="polite">
          {rating ? ar.review.labels[rating - 1] : ar.review.pick}
        </Text>
      </Stack>

      <Stack className="gap-2">
        <Text variant="label" tone="textMuted">
          {ar.review.onTime}
        </Text>
        <Row className="gap-2">
          {[true, false].map((v) => (
            <Chip
              key={String(v)}
              label={v ? ar.review.onTimeYes : ar.review.onTimeNo}
              selected={onTime === v}
              // a second tap clears it: the answer is optional
              onPress={() => !loading && setOnTime(onTime === v ? undefined : v)}
            />
          ))}
        </Row>
      </Stack>

      <TextField
        label={ar.review.comment}
        value={comment}
        onChangeText={setComment}
        editable={!loading}
        multiline
        maxLength={500}
        error={error ? errorMessage(error) : null}
      />
      <Stack className="gap-2">
        <Button
          label={ar.review.submit}
          disabled={!rating}
          loading={loading}
          onPress={() => onSubmit({ rating, onTime, comment: comment.trim() })}
        />
        <Button label={ar.review.later} variant="ghost" disabled={loading} onPress={onClose} />
      </Stack>
    </Stack>
  );
}
