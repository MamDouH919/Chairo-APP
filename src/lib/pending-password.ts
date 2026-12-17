/**
 * The new password (and, on sign-up, the name) while its owner types the SMS code. In memory only: never in route params
 * (they show up in web URLs) or on disk.
 */
let pending: { phone: string; password: string; name?: string; referralCode?: string } | null = null;

export const setPendingPassword = (phone: string, password: string, name?: string, referralCode?: string) => {
  pending = { phone, password, name, referralCode };
};
export const getPendingPassword = (phone: string) => (pending?.phone === phone ? pending.password : null);
export const getPendingName = (phone: string) => (pending?.phone === phone ? pending.name : undefined);
/** the invite code typed on the sign-up form */
export const getPendingReferralCode = (phone: string) => (pending?.phone === phone ? pending.referralCode : undefined);
export const clearPendingPassword = () => {
  pending = null;
};
