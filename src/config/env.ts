import Constants from 'expo-constants';
import { Platform } from 'react-native';

/** Runtime config from EXPO_PUBLIC_* env vars (see .env.example). All data comes from the backend. */
const rawApiUrl = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '') ?? '';

if (!rawApiUrl) {
  throw new Error('EXPO_PUBLIC_API_URL is not set. Point it at chairo-api (see .env.example).');
}

/**
 * On a phone or emulator `localhost` is the device itself, so requests never reach the dev
 * machine and every call fails as NETWORK. In development, swap it for the host the app
 * loaded its bundle from (the dev machine's LAN IP), which the device can reach.
 */
function resolveApiUrl(url: string): string {
  if (!__DEV__ || Platform.OS === 'web') return url;
  const devHost = Constants.expoConfig?.hostUri?.split(':')[0];
  if (!devHost) return url;
  return url.replace(/^(https?:\/\/)(localhost|127\.0\.0\.1)(?=[:/]|$)/, `$1${devHost}`);
}

export const env = {
  apiUrl: resolveApiUrl(rawApiUrl),
  timezone: 'Africa/Cairo',
} as const;
