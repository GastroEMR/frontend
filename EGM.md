# Gastro-EHR Frontend Blueprint

## System Overview
React + Vite single-page app for the Gastro-EHR practice staff UI and patient portal. All server access goes through the Orval-generated TanStack Query SDK in `src/sdk/` (generated, not edited; regenerate with `npm run sdk:gen`) over the fetch transport in `src/api/`. Human-written guidance stays in [README.md](./README.md) and [CLAUDE.md](./CLAUDE.md).

## Subdirectories & System Boundaries
- src: [./src/EGM.md](./src/EGM.md) - application source: features, shared components, hooks, lib, api, theme, firebase.
- Other top-level directories (`scripts/`, `public/`, `dist/`) hold deploy/sync scripts, static assets and build output; they have no contracts.

## Global Invariants
- Other features import a feature only through its `index.ts` barrel.
- `src/sdk/` is generated and never hand-edited.
- Colors come from `src/theme` palette tokens.
- Lists are newest first; the frontend sends `ordering` only for an explicit user column sort.
- Concurrent 401s share a single token refresh [src/api/client.ts:refreshInFlight].

## Global Side Effects
- HTTP to the backend API; websockets for chat and notifications [src/hooks/use-chat-socket.ts].
- Firebase Cloud Messaging push registration [src/firebase].
- Browser storage: tokens/cookies, localStorage, sessionStorage.

## System Verification
- Run: `npm test` (vitest run); lint with `npm run lint`.
