/**
 * The new password (and, on sign-up, the name) while its owner types the SMS code. In memory only: never in route params
 * (they show up in web URLs) or on disk.
 */
let pending: { phone: string; password: string; name?: string } | null = null;

export const setPendingPassword = (phone: string, password: string, name?: string) => {
  pending = { phone, password, name };
};
export const getPendingPassword = (phone: string) => (pending?.phone === phone ? pending.password : null);
export const getPendingName = (phone: string) => (pending?.phone === phone ? pending.name : undefined);
export const clearPendingPassword = () => {
  pending = null;
};
