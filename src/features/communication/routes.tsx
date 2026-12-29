import { lazy } from 'react';
import { Navigate, Route } from 'react-router-dom';
import { HAS_TEXT_AGENT } from './hooks/use-text-agent';
import { HAS_VOICE_AGENT } from './hooks/use-voice-calls';
import { HAS_VOICEMAIL } from './hooks/use-voicemail';

// Each page is its own chunk, loaded on first visit — see `Suspense` in the shell.
const ChatPage = lazy(() => import('./pages/chat-page'));
const VoicemailPage = lazy(() => import('./pages/voicemail-page'));
const CallsPage = lazy(() => import('./pages/calls-page'));
const TextsPage = lazy(() => import('./pages/texts-page'));

/**
 * Communications routes, spread into the protected app layout in App.tsx.
 * Only Chat is wired to the API; the email/fax/SMS pages stay on disk,
 * unrouted, until their phase (see tsconfig.app.json `exclude`). Voicemail, Calls
 * (the voice agent) and Texts (rescheduling, review requests) are designs on the dummy data.
 */
export const communicationRoutes = [
  <Route key="comm-index" path="/communications" element={<Navigate to="/communications/chat" replace />} />,
  <Route key="comm-chat" path="/communications/chat" element={<ChatPage />} />,
  ...(HAS_VOICEMAIL ? [<Route key="comm-voicemail" path="/communications/voicemail" element={<VoicemailPage />} />] : []),
  ...(HAS_VOICE_AGENT ? [<Route key="comm-calls" path="/communications/calls" element={<CallsPage />} />] : []),
  ...(HAS_TEXT_AGENT ? [<Route key="comm-texts" path="/communications/texts" element={<TextsPage />} />] : []),
];
