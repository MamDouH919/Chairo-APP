/** Runtime config from EXPO_PUBLIC_* env vars (see .env.example). All data comes from the backend. */
const apiUrl = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '') ?? '';

if (!apiUrl) {
  throw new Error('EXPO_PUBLIC_API_URL is not set. Point it at chairo-api (see .env.example).');
}

export const env = {
  apiUrl,
  timezone: 'Africa/Cairo',
} as const;
