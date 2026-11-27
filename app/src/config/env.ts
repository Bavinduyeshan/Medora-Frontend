export const env = {
  apiBaseUrl: (process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8080').replace(/\/+$/, ''),
  apiTimeoutMs: Number(process.env.NEXT_PUBLIC_API_TIMEOUT_MS) || 15000,
  appName: process.env.NEXT_PUBLIC_APP_NAME || 'Medora',
  /** Facility-local time zone used by the API (APP_TIMEZONE). */
  appTimeZone: process.env.NEXT_PUBLIC_APP_TIMEZONE || 'Asia/Colombo',
};