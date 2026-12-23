import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Dev hostname so this portal's HttpOnly auth cookie lives in its OWN jar,
    // isolated from the patient portal. Ports do NOT scope cookies, so both on
    // bare `localhost` share one `access_token` and clobber each other's login.
    // Always open the provider portal at http://provider.localhost:5173
    // (a fresh hostname = a fresh, separate session — you log in once per host).
    //
    // The patient portal is the SAME build served on patient.localhost:5173.
    // One bundle, two hostnames: `api/auth-tokens.ts` writes host-only cookies
    // (no Domain attribute), so the two hosts get separate jars for free, and a
    // clinician signed into the EHR in one tab has no session in the other.
    // Which portal a login may enter is decided by `user_type`, not by the
    // hostname — see features/auth/auth-storage.ts.
    // port: ,
    //strictPort: true,
    allowedHosts: ['provider.localhost', 'patient.localhost', 'localhost', '127.0.0.1'],
    proxy: {
      // Proxy API calls to the Django backend so the browser stays same-origin
      // with the app. This lets the HttpOnly auth cookies (SameSite=Lax,
      // host-only) ride along with every request — a cross-origin setup
      // (app on localhost:5173, API on 127.0.0.1:8000) would drop them.
      // Requires VITE_API_BASE_URL to be empty so SDK paths stay relative (/api/...).
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      // Chat WebSockets (`/ws/chat/<uuid>/`, `/ws/notifications/`). Same-origin
      // for the same reason as `/api`: the auth cookie rides the handshake.
      '/ws': {
        target: 'ws://127.0.0.1:8000',
        ws: true,
        changeOrigin: true,
      },
    },
  },
})
