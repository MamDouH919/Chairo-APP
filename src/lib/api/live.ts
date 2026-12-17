import { request, requestPaged } from './http';
import type {
  AddBarberInput,
  AppConfig,
  AppNotification,
  Availability,
  BarberLeaveResult,
  Booking,
  BookingDetail,
  BookingFee,
  MyRewards,
  Payout,
  ReferralItem,
  ShopGrowth,
  Governorate,
  LeaveOptions,
  CityRef,
  CreateBookingInput,
  CreateReviewInput,
  CreatedShop,
  CreateShopInput,
  ManagedBarber,
  ManagedReview,
  ManagedService,
  PresignedUpload,
  UploadPurpose,
  UploadStatus,
  MyRecord,
  OtpRequestResult,
  Paged,
  CheckinQr,
  StaffAction,
  StaffBooking,
  PendingReview,
  PolicyText,
  PublicShop,
  ReviewReportInput,
  ServiceInput,
  Session,
  ShopListItem,
  ShopHours,
  ShopHoursInput,
  StaffContext,
  Strike,
  Tokens,
  User,
  VerifyResult,
  WorkingHoursResult,
  WorkingShift,
} from './types';

/** Every call the app makes. */
export interface ChairoApi {
  auth: {
    requestOtp(phone: string, purpose?: 'SIGNUP'): Promise<OtpRequestResult>;
    /** `password` is saved once the code is right (sign-up or reset); `name` only fills an empty one. */
    verifyOtp(input: {
      phone: string;
      code: string;
      deviceId?: string;
      password?: string;
      name?: string;
      /** an invite code typed at sign-up */
      referralCode?: string;
    }): Promise<VerifyResult>;
    login(input: { phone: string; password: string; deviceId?: string }): Promise<VerifyResult>;
    logout(): Promise<void>;
    logoutAll(): Promise<void>;
    sessions(): Promise<Session[]>;
    revokeSession(id: string): Promise<void>;
  };
  me: {
    get(): Promise<User>;
    update(patch: Partial<Pick<User, 'name' | 'locale'>> & { avatarMediaId?: string | null }): Promise<User>;
    acceptPolicy(): Promise<void>;
    record(): Promise<MyRecord>;
    appealStrike(id: string, note: string): Promise<Strike>;
  };
  shops: {
    /** Every shop: the city's first, then its governorate's, then the rest. */
    feed(p: { cityId?: number; coords?: { lat: number; lng: number }; q?: string; page?: number }): Promise<Paged<ShopListItem>>;
    bySlug(slug: string): Promise<PublicShop>;
    availability(
      slug: string,
      q: { serviceIds: string[]; barberId: string | 'any'; date?: string },
    ): Promise<Availability>;
  };
  places: {
    list(): Promise<Governorate[]>;
    /** The city a position belongs to; null when not near any. */
    locate(p: { lat: number; lng: number }): Promise<{ city: CityRef | null }>;
  };
  bookings: {
    create(input: CreateBookingInput, idempotencyKey: string): Promise<Booking>;
    mine(scope: 'upcoming' | 'past', page?: number): Promise<Paged<Booking>>;
    get(id: string): Promise<BookingDetail>;
    confirm(id: string): Promise<Booking>;
    cancel(id: string, reason?: string): Promise<Booking>;
    reschedule(id: string, input: { startsAt: string; barberId?: string }): Promise<Booking>;
    checkIn(id: string, token: string): Promise<void>;
    dispute(id: string, note: string): Promise<void>;
    reportLate(id: string, note?: string): Promise<void>;
    /** The barber is on leave: who can this booking move to (same time, same price)? */
    leaveOptions(id: string): Promise<LeaveOptions>;
    leaveSwitch(id: string, barberId: string): Promise<void>;
    /** no strike */
    leaveCancel(id: string): Promise<void>;
  };
  staff: {
    /** Memberships right after login: which shops, which role, which chair. */
    context(): Promise<StaffContext>;
    /** Self-service shop registration; the caller becomes OWNER of a PENDING shop. */
    registerShop(input: CreateShopInput): Promise<CreatedShop>;
  };
  /** Barber / owner bookings. A barber only ever gets his own chair. */
  shopBookings: {
    list(shopId: string, q: { from: string; to: string; page?: number }): Promise<Paged<StaffBooking>>;
    /** arrive / start / finish / no-show: the state rules (and "too early") are enforced by the API. */
    act(shopId: string, id: string, action: StaffAction): Promise<void>;
    cancel(shopId: string, id: string, reason: string): Promise<void>;
    checkinQr(shopId: string): Promise<CheckinQr>;
  };
  /** Shop setup: services, opening hours, chairs. Owner for the shop, barber for his own chair. */
  manage: {
    services(shopId: string): Promise<ManagedService[]>;
    createService(shopId: string, input: ServiceInput): Promise<ManagedService>;
    updateService(shopId: string, id: string, patch: Partial<ServiceInput> & { isActive?: boolean }): Promise<ManagedService>;
    removeService(shopId: string, id: string): Promise<void>;
    /** Only when the shop has no services yet: the starter menu. */
    seedDefaultServices(shopId: string): Promise<ManagedService[]>;
    shopHours(shopId: string): Promise<ShopHours[]>;
    setShopHours(shopId: string, days: ShopHoursInput[]): Promise<ShopHours[]>;
    barbers(shopId: string): Promise<ManagedBarber[]>;
    /** New chair under this shop: offers the whole menu and works the shop's hours until edited. */
    addBarber(shopId: string, input: AddBarberInput): Promise<ManagedBarber>;
    removeBarber(shopId: string, id: string): Promise<void>;
    /** The phone (E.164) this barber logs in with; replaces the old one. `null` removes his login. */
    setBarberAccount(shopId: string, id: string, phone: string | null): Promise<void>;
    /** `null` removes the cover. */
    setShopCover(shopId: string, mediaId: string | null): Promise<void>;
    /** `null` removes the photo. */
    setBarberPhoto(shopId: string, barberId: string, mediaId: string | null): Promise<void>;
    workingHours(shopId: string, barberId: string): Promise<WorkingShift[]>;
    setWorkingHours(shopId: string, barberId: string, shifts: WorkingShift[]): Promise<WorkingHoursResult>;
    /** Owner: barber on leave in [from, to). Every customer booked is told to cancel or pick another barber. */
    barberLeave(shopId: string, barberId: string, input: { from: string; to: string; reason: string }): Promise<BarberLeaveResult>;
  };
  uploads: {
    presign(input: {
      purpose: UploadPurpose;
      contentType: string;
      sizeBytes: number;
      shopId?: string;
      barberId?: string;
    }): Promise<PresignedUpload>;
    /** PENDING while the server makes the variants; poll until READY. */
    complete(key: string): Promise<UploadStatus>;
  };
  reviews: {
    /** Visits finished in the last 7 days that the customer hasn't rated, newest first. */
    pending(): Promise<PendingReview[]>;
    create(bookingId: string, input: CreateReviewInput): Promise<void>;
    /** The shop's reviews, newest first. */
    ofShop(shopId: string, page?: number): Promise<Paged<ManagedReview>>;
    /** Goes to support's queue. 5 a day; the API doesn't stop a second report of the same review. */
    report(id: string, input: ReviewReportInput): Promise<void>;
  };
  notifications: {
    list(page?: number): Promise<Paged<AppNotification>>;
    unreadCount(): Promise<number>;
    markRead(id: string): Promise<void>;
    markAllRead(): Promise<void>;
  };
  policy: {
    get(): Promise<PolicyText>;
  };
  /** App fee, fee-free bookings, invite codes and rewards (the customer's side). */
  growth: {
    bookingFee(shopId?: string): Promise<BookingFee>;
    rewards(): Promise<MyRewards>;
    referrals(): Promise<ReferralItem[]>;
    applyCode(code: string, deviceId?: string): Promise<MyRewards>;
    payouts(): Promise<Payout[]>;
    /** withdraws the whole balance to a wallet / InstaPay number */
    requestPayout(destination: string): Promise<Payout>;
  };
  /** Owner: the shop's app fees owed to Rizerv, its invite code and rewards. */
  shopGrowth: {
    overview(shopId: string): Promise<ShopGrowth>;
    referrals(shopId: string): Promise<ReferralItem[]>;
    requestPayout(shopId: string, destination: string): Promise<Payout>;
  };
  config: {
    get(): Promise<AppConfig>;
  };
  /** used by the auth store only */
  _refreshShape?: Tokens;
}

export const liveApi: ChairoApi = {
  auth: {
    requestOtp: (phone, purpose) =>
      request('/auth/otp/request', { method: 'POST', body: { phone, purpose }, auth: false }),
    verifyOtp: (input) => request('/auth/otp/verify', { method: 'POST', body: input, auth: false }),
    login: (input) => request('/auth/login', { method: 'POST', body: input, auth: false }),
    logout: async () => {
      await request('/auth/logout', { method: 'POST' });
    },
    logoutAll: async () => {
      await request('/auth/logout-all', { method: 'POST' });
    },
    sessions: () => request('/auth/sessions'),
    revokeSession: async (id) => {
      await request(`/auth/sessions/${id}`, { method: 'DELETE' });
    },
  },
  me: {
    get: () => request('/users/me'),
    update: (patch) => request('/users/me', { method: 'PATCH', body: patch }),
    acceptPolicy: async () => {
      await request('/me/policy/accept', { method: 'POST' });
    },
    record: () => request('/me/strikes'),
    appealStrike: (id, note) => request(`/me/strikes/${id}/appeal`, { method: 'POST', body: { note } }),
  },
  shops: {
    feed: ({ cityId, coords, q, page = 1 }) =>
      requestPaged('/public/shops/search', {
        query: { everywhere: 'true', preferCityId: cityId, ...coords, q, page, limit: 20 },
        auth: false,
      }),
    bySlug: (slug) => request(`/public/shops/${encodeURIComponent(slug)}`, { auth: false }),
    availability: (slug, q) =>
      request(`/public/shops/${encodeURIComponent(slug)}/availability`, {
        query: { ...q, serviceIds: q.serviceIds.join(',') },
        auth: false,
      }),
  },
  places: {
    list: () => request('/public/places', { auth: false }),
    locate: (p) => request('/public/places/locate', { query: p, auth: false }),
  },
  bookings: {
    create: (input, idempotencyKey) =>
      request('/bookings', {
        method: 'POST',
        body: { ...input, source: 'APP' },
        headers: { 'Idempotency-Key': idempotencyKey },
      }),
    mine: (scope, page = 1) => requestPaged('/bookings/mine', { query: { scope, page, limit: 20 } }),
    get: (id) => request(`/bookings/${id}`),
    confirm: (id) => request(`/bookings/${id}/confirm`, { method: 'POST' }),
    cancel: (id, reason) => request(`/bookings/${id}/cancel`, { method: 'POST', body: { reason } }),
    reschedule: (id, input) => request(`/bookings/${id}/reschedule`, { method: 'POST', body: input }),
    checkIn: async (id, token) => {
      await request(`/bookings/${id}/check-in`, { method: 'POST', body: { token } });
    },
    dispute: async (id, note) => {
      await request(`/bookings/${id}/dispute`, { method: 'POST', body: { note } });
    },
    reportLate: async (id, note) => {
      await request(`/bookings/${id}/report-late`, { method: 'POST', body: { note } });
    },
    leaveOptions: (id) => request(`/bookings/${id}/leave/options`),
    leaveSwitch: async (id, barberId) => {
      await request(`/bookings/${id}/leave/switch`, { method: 'POST', body: { barberId } });
    },
    leaveCancel: async (id) => {
      await request(`/bookings/${id}/leave/cancel`, { method: 'POST' });
    },
  },
  staff: {
    context: () => request('/me/staff-context'),
    registerShop: (input) => request('/shops', { method: 'POST', body: input }),
  },
  shopBookings: {
    list: (shopId, { from, to, page = 1 }) =>
      requestPaged(`/shops/${shopId}/bookings`, { query: { from, to, page, limit: 50 } }),
    act: async (shopId, id, action) => {
      await request(`/shops/${shopId}/bookings/${id}/${action}`, { method: 'POST' });
    },
    cancel: async (shopId, id, reason) => {
      await request(`/shops/${shopId}/bookings/${id}/cancel`, { method: 'POST', body: { reason } });
    },
    checkinQr: (shopId) => request(`/shops/${shopId}/checkin-qr`),
  },
  manage: {
    services: (shopId) => request(`/shops/${shopId}/services`),
    createService: (shopId, input) =>
      request(`/shops/${shopId}/services`, { method: 'POST', body: { ...input, assignToAllBarbers: true } }),
    updateService: (shopId, id, patch) => request(`/shops/${shopId}/services/${id}`, { method: 'PATCH', body: patch }),
    removeService: async (shopId, id) => {
      await request(`/shops/${shopId}/services/${id}`, { method: 'DELETE' });
    },
    seedDefaultServices: (shopId) => request(`/shops/${shopId}/services/defaults`, { method: 'POST' }),
    shopHours: async (shopId) => (await request<{ hours: ShopHours[] }>(`/shops/${shopId}`)).hours,
    setShopHours: (shopId, days) => request(`/shops/${shopId}/hours`, { method: 'PUT', body: days }),
    barbers: (shopId) => request(`/shops/${shopId}/barbers`),
    addBarber: async (shopId, input) => {
      const [menu, hours] = await Promise.all([
        request<ManagedService[]>(`/shops/${shopId}/services`),
        request<{ hours: ShopHours[] }>(`/shops/${shopId}`).then((r) => r.hours),
      ]);
      // With a phone the login and its invite are made together with the chair.
      return request<ManagedBarber>(`/shops/${shopId}/barbers`, {
        method: 'POST',
        body: {
          displayName: input.displayName,
          ...(input.phone ? { phone: input.phone } : {}),
          serviceIds: menu.filter((m) => m.isActive).map((m) => ({ serviceId: m.id })),
          workingHours: hours
            .filter((h) => !h.isClosed && h.open && h.close)
            .map((h) => ({ weekday: h.weekday, start: h.open, end: h.close })),
        },
      });
    },
    removeBarber: async (shopId, id) => {
      await request(`/shops/${shopId}/barbers/${id}`, { method: 'DELETE' });
    },
    setBarberAccount: async (shopId, id, phone) => {
      const path = `/shops/${shopId}/barbers/${id}/account`;
      await (phone ? request(path, { method: 'PUT', body: { phone } }) : request(path, { method: 'DELETE' }));
    },
    setShopCover: async (shopId, mediaId) => {
      await request(`/shops/${shopId}`, { method: 'PATCH', body: { coverMediaId: mediaId } });
    },
    setBarberPhoto: async (shopId, barberId, mediaId) => {
      await request(`/shops/${shopId}/barbers/${barberId}`, { method: 'PATCH', body: { photoMediaId: mediaId } });
    },
    workingHours: (shopId, barberId) => request(`/shops/${shopId}/barbers/${barberId}/working-hours`),
    barberLeave: (shopId, barberId, input) =>
      request(`/shops/${shopId}/barbers/${barberId}/leave`, { method: 'POST', body: input }),
    setWorkingHours: (shopId, barberId, shifts) =>
      request(`/shops/${shopId}/barbers/${barberId}/working-hours`, { method: 'PUT', body: shifts }),
  },
  uploads: {
    presign: (input) => request('/uploads/presign', { method: 'POST', body: input }),
    complete: (key) => request('/uploads/complete', { method: 'POST', body: { key } }),
  },
  reviews: {
    pending: () => request('/me/reviews/pending'),
    create: async (bookingId, input) => {
      await request(`/bookings/${bookingId}/review`, { method: 'POST', body: input });
    },
    ofShop: (shopId, page = 1) => requestPaged(`/shops/${shopId}/reviews`, { query: { page, limit: 20 } }),
    report: async (id, input) => {
      await request('/reports', { method: 'POST', body: { targetType: 'REVIEW', targetId: id, ...input } });
    },
  },
  notifications: {
    list: (page = 1) => requestPaged('/notifications', { query: { page, limit: 20 } }),
    unreadCount: async () => {
      const r = await request<{ unread: number }>('/notifications/unread-count');
      return r.unread;
    },
    markRead: async (id) => {
      await request(`/notifications/${id}/read`, { method: 'POST' });
    },
    markAllRead: async () => {
      await request('/notifications/read-all', { method: 'POST' });
    },
  },
  policy: {
    get: () => request('/public/policy', { auth: false }),
  },
  growth: {
    bookingFee: (shopId) => request('/me/booking-fee', { query: { shopId } }),
    rewards: () => request('/me/rewards'),
    referrals: () => request('/me/referrals'),
    applyCode: (code, deviceId) => request('/me/referral/apply', { method: 'POST', body: { code, deviceId } }),
    payouts: () => request('/me/payouts'),
    requestPayout: (destination) => request('/me/payouts', { method: 'POST', body: { destination } }),
  },
  shopGrowth: {
    overview: (shopId) => request(`/shops/${shopId}/growth`),
    referrals: (shopId) => request(`/shops/${shopId}/growth/referrals`),
    requestPayout: (shopId, destination) =>
      request(`/shops/${shopId}/growth/payouts`, { method: 'POST', body: { destination } }),
  },
  config: {
    get: () => request('/public/app-config', { auth: false }),
  },
};
