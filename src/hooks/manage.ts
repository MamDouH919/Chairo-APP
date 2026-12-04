import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { env } from '@/config/env';
import { api } from '@/lib/api';
import { addDays, localDate, zonedTime } from '@/lib/dates';
import type { AddBarberInput, ReviewReportInput, StaffAction, ServiceInput, ShopHoursInput, WorkingShift } from '@/lib/api/types';
import { useAuth } from '@/stores/auth';

/** Private data is keyed by user, so nothing cached can show up under another account. */
const key = (shopId: string, ...rest: unknown[]) =>
  ['user', useAuth.getState().user?.id ?? 'anonymous', 'manage', shopId, ...rest] as const;

export const useManagedServices = (shopId: string) =>
  useQuery({ queryKey: key(shopId, 'services'), queryFn: () => api.manage.services(shopId), enabled: !!shopId });

export const useShopHours = (shopId: string) =>
  useQuery({ queryKey: key(shopId, 'hours'), queryFn: () => api.manage.shopHours(shopId), enabled: !!shopId });

export const useManagedBarbers = (shopId: string, enabled = true) =>
  useQuery({ queryKey: key(shopId, 'barbers'), queryFn: () => api.manage.barbers(shopId), enabled: !!shopId && enabled });

export const useWorkingHours = (shopId: string, barberId: string) =>
  useQuery({
    queryKey: key(shopId, 'working-hours', barberId),
    queryFn: () => api.manage.workingHours(shopId, barberId),
    enabled: !!shopId && !!barberId,
  });

/** The public page (what customers see) caches shop data, so every change refreshes it too. */
function useRefresh(shopId: string) {
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: key(shopId) }),
      qc.invalidateQueries({ queryKey: ['shops'] }),
      qc.invalidateQueries({ queryKey: ['availability'] }),
    ]);
}

export function useServiceMutations(shopId: string) {
  const refresh = useRefresh(shopId);
  const onSuccess = () => refresh();
  return {
    create: useMutation({ mutationFn: (input: ServiceInput) => api.manage.createService(shopId, input), onSuccess }),
    update: useMutation({
      mutationFn: (v: { id: string; patch: Partial<ServiceInput> & { isActive?: boolean } }) =>
        api.manage.updateService(shopId, v.id, v.patch),
      onSuccess,
    }),
    remove: useMutation({ mutationFn: (id: string) => api.manage.removeService(shopId, id), onSuccess }),
    seedDefaults: useMutation({ mutationFn: () => api.manage.seedDefaultServices(shopId), onSuccess }),
  };
}

export function useSaveShopHours(shopId: string) {
  const refresh = useRefresh(shopId);
  return useMutation({ mutationFn: (days: ShopHoursInput[]) => api.manage.setShopHours(shopId, days), onSuccess: () => refresh() });
}

export function useSaveWorkingHours(shopId: string, barberId: string) {
  const refresh = useRefresh(shopId);
  return useMutation({
    mutationFn: (shifts: WorkingShift[]) => api.manage.setWorkingHours(shopId, barberId, shifts),
    onSuccess: () => refresh(),
  });
}

export function useBarberMutations(shopId: string) {
  const refresh = useRefresh(shopId);
  const onSuccess = () => refresh();
  return {
    add: useMutation({ mutationFn: (input: AddBarberInput) => api.manage.addBarber(shopId, input), onSuccess }),
    remove: useMutation({ mutationFn: (id: string) => api.manage.removeBarber(shopId, id), onSuccess }),
    account: useMutation({
      mutationFn: (v: { id: string; phone: string | null }) => api.manage.setBarberAccount(shopId, v.id, v.phone),
      onSuccess,
    }),
  };
}

/** Owner: put a barber on leave. The week list refetches: his bookings are about to be answered or cancelled. */
export function useBarberLeave(shopId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { barberId: string; from: string; to: string; reason: string }) =>
      api.manage.barberLeave(shopId, v.barberId, { from: v.from, to: v.to, reason: v.reason }),
    onSuccess: () => Promise.all([qc.invalidateQueries({ queryKey: key(shopId) }), qc.invalidateQueries({ queryKey: ['availability'] })]),
  });
}

/** Today + the next 6 days (a week), cancelled ones included. Pages are merged into one list. */
export function useShopWeek(shopId: string) {
  const today = localDate(new Date(), env.timezone);
  const from = zonedTime(today, 0, env.timezone).toISOString();
  const to = zonedTime(addDays(today, 7), 0, env.timezone).toISOString();
  return useInfiniteQuery({
    queryKey: key(shopId, 'week', from),
    queryFn: ({ pageParam }) => api.shopBookings.list(shopId, { from, to, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: ({ meta }) => (meta.page < meta.totalPages ? meta.page + 1 : undefined),
    select: (d) => d.pages.flatMap((p) => p.items),
    enabled: !!shopId,
    refetchInterval: 30_000,
  });
}

export const useShopReviews = (shopId: string) =>
  useInfiniteQuery({
    queryKey: key(shopId, 'reviews'),
    queryFn: ({ pageParam }) => api.reviews.ofShop(shopId, pageParam),
    initialPageParam: 1,
    getNextPageParam: ({ meta }) => (meta.page < meta.totalPages ? meta.page + 1 : undefined),
    select: (d) => d.pages.flatMap((p) => p.items),
    enabled: !!shopId,
  });

export const useReportReview = () =>
  useMutation({
    mutationFn: ({ id, ...input }: ReviewReportInput & { id: string }) => api.reviews.report(id, input),
  });

/** The check-in code for the customer to scan; a new one is fetched when it rotates. */
export const useCheckinQr = (shopId: string) =>
  useQuery({
    queryKey: key(shopId, 'checkin-qr'),
    queryFn: () => api.shopBookings.checkinQr(shopId),
    enabled: !!shopId,
    staleTime: 0,
    gcTime: 0,
    refetchInterval: (q) =>
      q.state.data ? Math.max(5_000, new Date(q.state.data.expiresAt).getTime() - Date.now()) : 10_000,
  });

/** Staff actions on one booking. The week list refetches afterwards, so every screen shows the new state. */
export function useStaffBookingActions(shopId: string, id: string) {
  const qc = useQueryClient();
  const onSuccess = () => qc.invalidateQueries({ queryKey: key(shopId, 'week') });
  return {
    act: useMutation({ mutationFn: (a: StaffAction) => api.shopBookings.act(shopId, id, a), onSuccess }),
    cancel: useMutation({ mutationFn: (reason: string) => api.shopBookings.cancel(shopId, id, reason), onSuccess }),
  };
}
