import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Pure unit tests only (.test.ts, node env). The legacy component
    // .test.tsx files under components/common predate any test infra — they
    // import @testing-library/* and a src/test/test-utils that were never set
    // up in this repo — so they are excluded until that harness exists.
    include: ['src/**/*.test.ts'],
    environment: 'node',
    // The suite runs on the app's own clock (Central, `lib/timezones.ts`) whatever the developer's machine or .env says,
    // so a test's native `Date` and the app's dayjs agree; lib/dayjs.test.ts covers other zones.
    // The dummy data is off for the same reason: the API client's tests stub `fetch` themselves.
    env: { VITE_APP_TIMEZONE: '', TZ: 'America/Chicago', VITE_USE_DUMMY_DATA: '' },
  },
});
