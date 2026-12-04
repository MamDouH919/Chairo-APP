import type { PendingReview } from './api/types';

/** SecureStore values should stay under 2 KB; a visit can only be rated for 7 days anyway. */
const MAX_REMEMBERED = 30;

/** Pages that are safe to interrupt. Booking, rescheduling, scanning etc. are not. */
export const canInterrupt = (pathname: string) =>
  ['/home', '/bookings', '/notifications', '/account'].includes(pathname) || /^\/booking\/[^/]+$/.test(pathname);

/** The visit to ask about: only the newest one, and only if its popup wasn't closed before. */
export function nextToReview(pending: PendingReview[], dismissed: string[]): PendingReview | null {
  const newest = pending[0];
  return newest && !dismissed.includes(newest.bookingId) ? newest : null;
}

/** After one popup, every visit waiting right now counts as asked: no chain of popups. */
export const addDismissed = (dismissed: string[], ids: string[]) =>
  [...new Set([...ids, ...dismissed])].slice(0, MAX_REMEMBERED);

export function parseDismissed(raw: string | null): string[] {
  try {
    const v: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}
