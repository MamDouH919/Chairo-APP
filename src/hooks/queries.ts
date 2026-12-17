import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api, type CreateReviewInput, type Paged, type PendingReview } from '@/lib/api';
import { useAuth } from '@/stores/auth';

/** Private data is keyed by user, so a cached response can never show up under another account. */
const mine = () => ['user', useAuth.getState().user?.id ?? 'anonymous'] as const;

type FeedParams = { cityId?: number; coords?: { lat: number; lng: number }; q?: string };

export const qk = {
  feed: (p: FeedParams) => ['shops', 'feed', p] as const,
  places: ['places'] as const,
  shop: (slug: string) => ['shops', slug] as const,
  availability: (slug: string, serviceIds: string[], barberId: string, date: string) =>
    ['availability', slug, serviceIds.join(','), barberId, date] as const,
  policy: ['policy'] as const,
  appConfig: ['app-config'] as const,

  allBookings: () => [...mine(), 'bookings'] as const,
  bookings: (scope: 'upcoming' | 'past') => [...qk.allBookings(), scope] as const,
  allBookingDetails: () => [...mine(), 'booking'] as const,
  booking: (id: string) => [...qk.allBookingDetails(), id] as const,
  checkedIn: (id: string) => [...mine(), 'checked-in', id] as const,
  notifications: () => [...mine(), 'notifications'] as const,
  unread: () => [...qk.notifications(), 'unread'] as const,
  pendingReviews: () => [...mine(), 'pending-reviews'] as const,
  record: () => [...mine(), 'record'] as const,
  sessions: () => [...mine(), 'sessions'] as const,
  allGrowth: () => [...mine(), 'growth'] as const,
  bookingFee: (shopId?: string) => [...qk.allGrowth(), 'fee', shopId ?? ''] as const,
  rewards: () => [...qk.allGrowth(), 'rewards'] as const,
  referrals: () => [...qk.allGrowth(), 'referrals'] as const,
  payouts: () => [...qk.allGrowth(), 'payouts'] as const,
  shopGrowth: (shopId: string) => [...qk.allGrowth(), 'shop', shopId] as const,
};

const nextPage = <T>({ meta }: Paged<T>) => (meta.page < meta.totalPages ? meta.page + 1 : undefined);
const allItems = <T>(data: { pages: Paged<T>[] }) => data.pages.flatMap((p) => p.items);

/** Home's list. Keeps the previous rows on screen while a new search or city loads. */
export const useShopFeed = (p: FeedParams, enabled: boolean) =>
  useInfiniteQuery({
    queryKey: qk.feed(p),
    queryFn: ({ pageParam }) => api.shops.feed({ ...p, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: nextPage,
    select: allItems,
    placeholderData: keepPreviousData,
    enabled,
  });

/** Governorates and cities: fixed data, fetched once per app run. */
export const usePlaces = () => useQuery({ queryKey: qk.places, queryFn: api.places.list, staleTime: Infinity });

export const useShop = (slug: string) =>
  useQuery({ queryKey: qk.shop(slug), queryFn: () => api.shops.bySlug(slug), enabled: !!slug });

export const useAvailability = (slug: string, params: { serviceIds?: string[]; barberId?: string; date: string }) =>
  useQuery({
    queryKey: qk.availability(slug, params.serviceIds ?? [], params.barberId ?? 'any', params.date),
    queryFn: () =>
      api.shops.availability(slug, {
        serviceIds: params.serviceIds!,
        barberId: params.barberId ?? 'any',
        date: params.date,
      }),
    enabled: !!params.serviceIds?.length && !!slug,
    staleTime: 30_000, // the API caches slots for 60 s
  });

export const useMyBookings = (scope: 'upcoming' | 'past') =>
  useInfiniteQuery({
    queryKey: qk.bookings(scope),
    queryFn: ({ pageParam }) => api.bookings.mine(scope, pageParam),
    initialPageParam: 1,
    getNextPageParam: nextPage,
    select: allItems,
  });

export const useBooking = (id: string) =>
  useQuery({ queryKey: qk.booking(id), queryFn: () => api.bookings.get(id), enabled: !!id });

/**
 * Remembers a scan for the session, so the card moves on before the booking refetches
 * (`customerCheckedInAt` on the booking is the lasting answer). Nothing fetches it: `useCheckIn` writes it, sign-out clears it.
 */
export const useCheckedIn = (id: string) =>
  useQuery({
    queryKey: qk.checkedIn(id),
    queryFn: () => false,
    enabled: false,
    gcTime: Infinity,
    initialData: false,
  }).data;

export function useCheckIn(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (token: string) => api.bookings.checkIn(id, token),
    onSuccess: () => {
      qc.setQueryData(qk.checkedIn(id), true);
      return Promise.all([
        qc.invalidateQueries({ queryKey: qk.booking(id) }),
        qc.invalidateQueries({ queryKey: qk.allBookings() }),
      ]);
    },
  });
}

/** The barbers a booking with a leave notice can move to; only fetched while the picker is open. */
export const useLeaveOptions = (id: string, enabled: boolean) =>
  useQuery({ queryKey: [...qk.booking(id), 'leave-options'], queryFn: () => api.bookings.leaveOptions(id), enabled });

export const useNotifications = () =>
  useInfiniteQuery({
    queryKey: qk.notifications(),
    queryFn: ({ pageParam }) => api.notifications.list(pageParam),
    initialPageParam: 1,
    getNextPageParam: nextPage,
    select: allItems,
  });

export const useUnreadCount = () =>
  useQuery({ queryKey: qk.unread(), queryFn: api.notifications.unreadCount, refetchInterval: 60_000 });

/** Polled (foreground only), so the rating popup shows up soon after the barber taps "finish". */
export const usePendingReviews = (enabled = true) =>
  useQuery({
    queryKey: qk.pendingReviews(),
    queryFn: api.reviews.pending,
    enabled,
    staleTime: 10_000,
    refetchInterval: 20_000,
  });

export function useCreateReview() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ bookingId, ...input }: CreateReviewInput & { bookingId: string }) =>
      api.reviews.create(bookingId, input),
    onSuccess: async (_, { bookingId }) => {
      // a poll already in flight would bring the rated visit back
      await qc.cancelQueries({ queryKey: qk.pendingReviews() });
      qc.setQueryData<PendingReview[]>(qk.pendingReviews(), (old) => old?.filter((p) => p.bookingId !== bookingId));
      void qc.invalidateQueries({ queryKey: ['shops'] }); // ratings
    },
  });
}

export const usePolicy = () => useQuery({ queryKey: qk.policy, queryFn: api.policy.get, staleTime: Infinity });

export const useAppConfig = () =>
  useQuery({ queryKey: qk.appConfig, queryFn: api.config.get, staleTime: 5 * 60_000 });

export const useMyRecord = () => useQuery({ queryKey: qk.record(), queryFn: api.me.record });

/** The app fee of the next booking (fee-free while the customer's offer lasts). */
export const useBookingFee = (shopId?: string, enabled = true) =>
  useQuery({ queryKey: qk.bookingFee(shopId), queryFn: () => api.growth.bookingFee(shopId), enabled, staleTime: 30_000 });

export const useMyRewards = () => useQuery({ queryKey: qk.rewards(), queryFn: api.growth.rewards });
export const useMyReferrals = () => useQuery({ queryKey: qk.referrals(), queryFn: api.growth.referrals });
export const useMyPayouts = () => useQuery({ queryKey: qk.payouts(), queryFn: api.growth.payouts });
export const useShopGrowth = (shopId: string) =>
  useQuery({ queryKey: qk.shopGrowth(shopId), queryFn: () => api.shopGrowth.overview(shopId), enabled: !!shopId });

export const useSessions = () => useQuery({ queryKey: qk.sessions(), queryFn: api.auth.sessions });

/** After any booking change: refresh lists, the detail and the slot grids. */
export function useInvalidateBookings() {
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: qk.allBookings() }),
      qc.invalidateQueries({ queryKey: qk.allBookingDetails() }),
      qc.invalidateQueries({ queryKey: ['availability'] }),
      qc.invalidateQueries({ queryKey: ['shops'] }), // shop page / cards show "next free"
      qc.invalidateQueries({ queryKey: qk.notifications() }),
      qc.invalidateQueries({ queryKey: qk.record() }),
      qc.invalidateQueries({ queryKey: qk.allGrowth() }), // a booking uses / frees a fee-free one
    ]);
}

export function useBookingAction<A, T>(fn: (args: A) => Promise<T>) {
  const invalidate = useInvalidateBookings();
  return useMutation({ mutationFn: fn, onSuccess: () => invalidate() });
}
