/**
 * DTOs mirroring chairo-api mappers (src/modules/** /*.mapper.ts).
 * Times are ISO-8601 UTC strings; money is whole EGP.
 */

export type ApiEnvelope<T> =
  | { success: true; data: T; meta?: PageMeta }
  | {
      success: false;
      error: { code: string; message: string; details?: unknown };
      requestId?: string;
    };

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
export interface Paged<T> {
  items: T[];
  meta: PageMeta;
}

// ── auth / users ───────────────────────────────────────────────────────────

export interface User {
  id: string;
  phone: string;
  name: string | null;
  avatarUrl: string | null;
  role: 'CUSTOMER' | 'ADMIN';
  status: 'ACTIVE' | 'SUSPENDED' | 'BANNED';
  locale: 'ar' | 'en';
  createdAt: string;
}

export interface Tokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  tokenType: 'Bearer';
}

export interface OtpRequestResult {
  expiresInSeconds?: number;
  resendInSeconds: number;
  /** dev only (OTP_DEV_ECHO) */
  devCode?: string;
}

export interface VerifyResult extends Tokens {
  isNewUser: boolean;
  user: User;
  /** sign-up with an invite code: whether it counted (a bad code never blocks the sign-up) */
  referral?: { applied: true; kind: ReferralKind; freeBookings: number } | { applied: false; error: string } | null;
}

// ── public shop page ───────────────────────────────────────────────────────

export interface ShopHours {
  weekday: number; // 0 = Sunday
  open: string | null;
  close: string | null;
  closesNextDay: boolean;
  isClosed: boolean;
}

export interface PublicService {
  id: string;
  name: string;
  nameEn: string | null;
  durationMin: number;
  priceEgp: number;
}

export interface BarberOffer {
  serviceId: string;
  name: string;
  nameEn: string | null;
  priceEgp: number;
  durationMin: number;
}

export interface PublicBarber {
  id: string;
  displayName: string;
  photoUrl: string | null;
  bio: string | null;
  ratingAvg: number | string | null;
  ratingCount: number;
  acceptsBookings: boolean;
  queueMode: boolean;
  services: BarberOffer[];
}

export interface CityRef {
  id: number;
  nameAr: string;
  nameEn: string;
}

/** GET /public/places */
export interface Governorate extends CityRef {
  cities: CityRef[];
}

/** One row of GET /public/shops/search. */
export interface ShopListItem {
  id: string;
  name: string;
  slug: string;
  cityId: number | null;
  city: string | null;
  area: string | null;
  coverUrl: string | null;
  ratingAvg: number | string | null;
  ratingCount: number;
  isFoundingPartner: boolean;
  priceFrom: number | null;
  /** null when the search had no position */
  distanceM: number | null;
}

export interface PublicShop {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  phone: string | null;
  city: string | null;
  area: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  coverUrl: string | null;
  timezone: string;
  maxAdvanceDays: number;
  ratingAvg: number | string | null;
  ratingCount: number;
  isFoundingPartner: boolean;
  hours: ShopHours[];
  photos: { id: string; url: string; sortOrder: number }[];
  services: PublicService[];
  barbers: PublicBarber[];
}

export interface Slot {
  startsAt: string;
  endsAt?: string;
  /** only when barberId = "any" */
  availableBarbers?: number;
}

export interface Availability {
  date: string;
  timezone: string;
  serviceId: string;
  serviceIds?: string[];
  barberId: string | 'any';
  durationMin?: number;
  priceEgp?: number;
  slots: Slot[];
}

// ── bookings ───────────────────────────────────────────────────────────────

export type BookingStatus =
  'BOOKED' | 'CONFIRMED' | 'UNCONFIRMED' | 'ARRIVED' | 'IN_PROGRESS' | 'DONE' | 'CANCELLED' | 'NO_SHOW';

export interface Booking {
  id: string;
  code: string;
  status: BookingStatus;
  source: string;
  startsAt: string;
  endsAt: string;
  durationMin: number;
  priceEgp: number;
  /** the Rizerv app fee paid at the shop on top of the services (0 = none, or a fee-free booking) */
  platformFeeEgp?: number;
  /** this booking used one of the customer's fee-free bookings */
  feeWaived?: boolean;
  /** services + app fee */
  totalEgp?: number | null;
  delayMin: number | null;
  note: string | null;
  confirmedAt: string | null;
  customerCheckedInAt?: string | null;
  arrivedAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  cancelledBy: string | null;
  cancelReason: string | null;
  isLateCancel: boolean;
  noShowAt: string | null;
  createdAt: string;
  shop: { id: string; name: string; slug: string; address: string | null; timezone: string };
  barber: { id: string; displayName: string; photoUrl: string | null };
  service: { id: string; name: string; nameEn: string | null } | null;
  /** every service of the visit (haircut + beard…) with its quoted price / duration, in order */
  services?: BookedService[];
  canCancel: boolean;
  canReschedule: boolean;
  isLateIfCancelledNow: boolean;
  /** the barber went on leave: cancel or pick another barber before `expiresAt`, or it is cancelled */
  leaveNotice?: { blockId: string | null; expiresAt: string } | null;
}

export interface LeaveOptions {
  bookingId: string;
  expiresAt: string;
  startsAt: string;
  endsAt: string;
  priceEgp: number;
  barbers: { barberId: string; displayName: string; photoUrl: string | null; photoThumbUrl: string | null; ratingAvg: number }[];
}

export interface BarberLeaveResult {
  notified: number;
  cancelled: number;
  /** phone-only customers: the owner has to call them */
  manual: { bookingId: string; code: string; startsAt: string }[];
}

export type StaffAction = 'arrive' | 'start' | 'finish' | 'no-show';

/** One row of GET /shops/:id/bookings: the barber/owner view, with who booked. */
export interface StaffBooking {
  id: string;
  code: string;
  status: BookingStatus;
  source: string;
  startsAt: string;
  endsAt: string;
  durationMin: number;
  priceEgp: number;
  delayMin: number | null;
  note: string | null;
  barberId: string;
  barberName: string;
  service: { id: string; name: string } | null;
  services?: BookedService[];
  customer: { id: string | null; name: string | null; phone: string | null; badge: string | null };
  acknowledgedAt: string | null;
  cancelledBy: string | null;
  cancelReason: string | null;
  /** app booking: the API refuses to start it until the customer scans the check-in QR */
  checkinRequired?: boolean;
  customerCheckedInAt?: string | null;
}

/** The shop's rotating check-in code, shown on the barber's phone. */
export interface CheckinQr {
  expiresAt: string;
  qrPngDataUrl: string;
}

export interface BookedService {
  serviceId: string | null;
  name: string;
  nameEn: string | null;
  durationMin: number;
  priceEgp: number;
}

export interface BookingEvent {
  fromStatus: BookingStatus | null;
  toStatus: BookingStatus;
  actorType: 'CUSTOMER' | 'BARBER' | 'OWNER' | 'ADMIN' | 'SYSTEM';
  meta: Record<string, unknown> | null;
  at: string;
}

export interface BookingDetail extends Booking {
  timeline: BookingEvent[];
}

export interface CreateBookingInput {
  shopId: string;
  /** one or more services for the same visit */
  serviceIds: string[];
  barberId: string | 'any';
  startsAt: string;
  note?: string;
}

// ── reviews ────────────────────────────────────────────────────────────────

/** One row of GET /me/reviews/pending: a finished visit that can still be rated. */
export interface PendingReview {
  bookingId: string;
  completedAt: string;
  startsAt: string;
  shop: { id: string; name: string; slug: string };
  barber: { id: string; displayName: string; photoUrl: string | null; photoThumbUrl: string | null };
  serviceName: string | null;
  reviewableUntil: string | null;
}

export interface CreateReviewInput {
  /** 1 to 5 */
  rating: number;
  /** "were you seated on time?" — left out when not answered */
  onTime?: boolean;
  comment?: string;
}

/** One row of GET /shops/:id/reviews: the shop's view, hidden ones included. */
export interface ManagedReview {
  id: string;
  bookingId: string;
  rating: number;
  onTime: boolean | null;
  comment: string | null;
  /** first name and an initial */
  author: string;
  barber: { id: string; displayName: string };
  createdAt: string;
  status: 'VISIBLE' | 'HIDDEN' | 'REPORTED';
  reportCount: number;
}

export type ReviewReportReason = 'FAKE' | 'ABUSIVE' | 'WRONG_SHOP' | 'OTHER';

export interface ReviewReportInput {
  reason: ReviewReportReason;
  details?: string;
}

// ── notifications / policy ─────────────────────────────────────────────────

export interface AppNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  data: Record<string, unknown> | null;
  readAt: string | null;
  createdAt: string;
}

export interface PolicyText {
  ar: string[];
  en?: string[];
}

// ── my record (strikes) ────────────────────────────────────────────────────

export type BookingRestriction = 'NONE' | 'SAME_DAY_ONLY' | 'SUSPENDED_BOOKING';
export type AppealStatus = 'NONE' | 'PENDING' | 'ACCEPTED' | 'REJECTED';

export interface Strike {
  id: string;
  source: 'NO_SHOW' | 'VERY_LATE_CANCEL' | 'LATE_CANCELS';
  bookingId: string | null;
  createdAt: string;
  expiresAt: string;
  appealStatus: AppealStatus;
  appealedAt: string | null;
  resolutionNote: string | null;
  canAppeal: boolean;
}

export interface MyRecord {
  restriction: BookingRestriction;
  /** null while restricted = until changed again */
  restrictionUntil: string | null;
  recordClean: boolean;
  policyAcceptedAt: string | null;
  active: Strike[];
  history: Strike[];
}

// ── sessions ───────────────────────────────────────────────────────────────

export interface Session {
  id: string;
  deviceId: string | null;
  userAgent: string | null;
  ip: string | null;
  lastUsedAt: string;
  createdAt: string;
  isCurrent: boolean;
}

// ── app config ─────────────────────────────────────────────────────────────

/** GET /public/app-config. Only what the app reads so far; force update etc. arrive in Phase 5. */
export interface AppConfig {
  support: { phone: string; whatsapp: string; email: string; hours: string };
}

// ── staff (shop mode) ──────────────────────────────────────────────────────

export type ShopStatus = 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'CLOSED';
export type ShopRole = 'OWNER' | 'BARBER';

/** One row of GET /me/staff-context. The role comes from here, never from `user.role`. */
export interface StaffMembership {
  shopId: string;
  shopName: string;
  slug: string;
  status: ShopStatus;
  coverUrl: string | null;
  coverThumbUrl?: string | null;
  role: ShopRole;
  /** the chair linked to this account at that shop (an owner may not cut hair) */
  barberId: string | null;
  barberName: string | null;
}

export interface StaffContext {
  memberships: StaffMembership[];
  pendingInvites: unknown[];
}

/** POST /shops (createShopSchema). The shop starts PENDING until an admin approves it. */
export interface CreateShopInput {
  name: string;
  cityId: number;
  address: string;
  latitude: number;
  longitude: number;
  phone?: string | null;
}

export interface CreatedShop {
  id: string;
  name: string;
  slug: string;
  status: ShopStatus;
}

// ── shop management (owner / barber) ───────────────────────────────────────

/** GET /shops/:id/services. The owner's menu, inactive rows included. */
export interface ManagedService {
  id: string;
  name: string;
  nameEn: string | null;
  durationMin: number;
  priceEgp: number;
  isActive: boolean;
}

export interface ServiceInput {
  name: string;
  nameEn?: string | null;
  durationMin: number;
  priceEgp: number;
}

/** One day of PUT /shops/:id/hours. `open`/`close` are "HH:mm"; close before open means after midnight. */
export interface ShopHoursInput {
  weekday: number;
  open?: string;
  close?: string;
  isClosed: boolean;
}

/** A barber's shift. Several per day are fine (split shifts) as long as they don't overlap. */
export interface WorkingShift {
  weekday: number;
  start: string;
  end: string;
}

export interface ManagedBarber {
  id: string;
  displayName: string;
  photoUrl?: string | null;
  isActive: boolean;
  /** the account that logs in as this barber */
  userId: string | null;
  /** owner only: the phone he logs in with, null when he has no login */
  account?: { phone: string; hasLoggedIn: boolean } | null;
}

export interface WorkingHoursResult {
  workingHours: WorkingShift[];
  /** shifts outside the shop's opening hours: saved anyway, reported so the barber can fix them */
  warnings: unknown[];
  bookingsOutsideHours: unknown[];
}

export interface AddBarberInput {
  displayName: string;
  /** E.164. When given, the barber gets an account link and an invite to log in. */
  phone?: string | null;
}

// ── uploads (POST /uploads/*) ──────────────────────────────────────────────

export type UploadPurpose = 'AVATAR' | 'BARBER_PHOTO' | 'SHOP_COVER';

export interface PresignedUpload {
  uploadUrl: string;
  method: 'PUT';
  headers: Record<string, string>;
  key: string;
  expiresIn: number;
}

export interface UploadStatus {
  mediaId: string;
  status: 'PENDING' | 'READY' | 'REJECTED';
  reason?: string;
}

// ── growth: app fee, invite codes, rewards ─────────────────────────────────

export type ReferralKind = 'FRIEND' | 'INFLUENCER' | 'SHOP';
export type AcquisitionSource = 'DIRECT' | ReferralKind;
export type PayoutStatus = 'REQUESTED' | 'PAID' | 'REJECTED';

/** GET /me/booking-fee: what the next booking costs in app fee */
export interface BookingFee {
  feeEgp: number;
  waived: boolean;
  freeRemaining: number;
  freeRemainingAfter: number;
  /** the shop stopped taking paid bookings until it settles its fees */
  shopPaused: boolean;
  standardFeeEgp: number;
}

export interface ReferralStats {
  signups: number;
  pending: number;
  qualified: number;
  pendingRewardEgp: number;
  paidBookings: number;
}

export interface RewardWallet {
  balanceEgp: number;
  earnedEgp: number;
  paidOutEgp: number;
  requestedEgp: number;
  minPayoutEgp: number;
  canWithdraw: boolean;
}

export interface MyRewards {
  code: string;
  codeKind: ReferralKind;
  shareText: string;
  offer: { feeEgp: number; freeBookings: number; freeRemaining: number; nextBookingFeeEgp: number };
  acquisitionSource: AcquisitionSource;
  referredBy: { kind: ReferralKind; status: string; createdAt: string } | null;
  canApplyCode: boolean;
  referrals: ReferralStats;
  rewards: RewardWallet;
  rules: { rewardEgp: number; freeBookingsReferred: number; paidBookingsRequired: number };
}

export interface ReferralItem {
  id: string;
  name: string;
  status: 'PENDING' | 'QUALIFIED' | 'VOID';
  requiredPaidBookings: number;
  rewardEgp: number;
  freeDone: number;
  paidDone: number;
  createdAt: string;
  qualifiedAt: string | null;
}

export interface Payout {
  id: string;
  amountEgp: number;
  status: PayoutStatus;
  destination: string;
  createdAt: string;
  decidedAt: string | null;
}

export interface ShopFeeEntry {
  id: string;
  kind: 'FEE' | 'SETTLEMENT' | 'ADJUSTMENT';
  amountEgp: number;
  bookingCode: string | null;
  note: string | null;
  createdAt: string;
}

/** GET /shops/:shopId/growth (owner) */
export interface ShopGrowth {
  fees: {
    feePerBookingEgp: number;
    balanceEgp: number;
    limitEgp: number;
    paused: boolean;
    feesEgp: number;
    settledEgp: number;
    paidBookings: number;
    recent: ShopFeeEntry[];
  };
  paymentInstructions: { ar: string; en: string };
  code: string;
  shareText: string;
  referrals: ReferralStats;
  rewards: RewardWallet;
  rules: { rewardEgp: number; paidBookingsRequired: number; freeBookingsReferred: number };
}
