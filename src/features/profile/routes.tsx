import { lazy } from 'react';
import { Route } from 'react-router-dom';

// Each page is its own chunk, loaded on first visit — see `Suspense` in the shell.
const ProfilePage = lazy(() => import('./pages/profile-page'));

/**
 * Profile routes. Spread into the authenticated branch of `App.tsx`, so they
 * render behind `<ProtectedRoute>` and inside the `<AppLayout>` navbar shell.
 *
 * One route, and no id in the path: the page shows whoever the bearer token
 * belongs to. `/profile/<id>` would be a different screen — somebody else's
 * record — and that one already exists under Settings → Practice → Users.
 */
export const profileRoutes = [
  <Route key="profile" path="/profile" element={<ProfilePage />} />,
];
