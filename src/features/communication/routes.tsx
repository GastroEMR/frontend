import { lazy } from 'react';
import { Navigate, Route } from 'react-router-dom';
import { HAS_VOICEMAIL } from './hooks/use-voicemail';

// Each page is its own chunk, loaded on first visit — see `Suspense` in the shell.
const ChatPage = lazy(() => import('./pages/chat-page'));
const VoicemailPage = lazy(() => import('./pages/voicemail-page'));

/**
 * Communications routes, spread into the protected app layout in App.tsx.
 * Only Chat is wired to the API; the email/fax/SMS pages stay on disk,
 * unrouted, until their phase (see tsconfig.app.json `exclude`). Voicemail is
 * a design on the dummy data.
 */
export const communicationRoutes = [
  <Route key="comm-index" path="/communications" element={<Navigate to="/communications/chat" replace />} />,
  <Route key="comm-chat" path="/communications/chat" element={<ChatPage />} />,
  ...(HAS_VOICEMAIL ? [<Route key="comm-voicemail" path="/communications/voicemail" element={<VoicemailPage />} />] : []),
];
