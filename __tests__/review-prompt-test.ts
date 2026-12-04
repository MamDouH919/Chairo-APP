import type { PendingReview } from '@/lib/api/types';
import { addDismissed, canInterrupt, nextToReview, parseDismissed } from '@/lib/review-prompt';

const visit = (bookingId: string) => ({ bookingId }) as PendingReview;

describe('rating popup', () => {
  it('asks about the newest visit only', () => {
    expect(nextToReview([], [])).toBeNull();
    expect(nextToReview([visit('b'), visit('a')], [])?.bookingId).toBe('b');
    expect(nextToReview([visit('b'), visit('a')], ['b'])).toBeNull();
    expect(nextToReview([visit('c'), visit('b')], ['b'])?.bookingId).toBe('c');
  });

  it('remembers closed popups, newest first, without growing forever', () => {
    expect(addDismissed(['a'], ['b', 'a'])).toEqual(['b', 'a']);
    const many = Array.from({ length: 40 }, (_, i) => `id${i}`);
    expect(addDismissed(many, ['new'])).toHaveLength(30);
    expect(addDismissed(many, ['new'])[0]).toBe('new');
  });

  it('survives bad storage', () => {
    expect(parseDismissed(null)).toEqual([]);
    expect(parseDismissed('{oops')).toEqual([]);
    expect(parseDismissed('["a",1]')).toEqual(['a']);
  });

  it('never interrupts booking, rescheduling or scanning', () => {
    for (const p of ['/home', '/bookings', '/notifications', '/booking/1']) expect(canInterrupt(p)).toBe(true);
    for (const p of ['/book/shop', '/book/success', '/reschedule/1', '/check-in/1', '/']) expect(canInterrupt(p)).toBe(false);
  });
});
