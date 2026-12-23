# GastroEMR white-label Implementation Plan

**Goal:** the app in GastroEMR colors and logo, running on dummy data with no backend.
**Spec:** `docs/superpowers/specs/2026-12-23-gastroemr-whitelabel-design.md`

- [ ] **1. Brand.** `palette.ts` primary/portal/authPromo to the demo's navy ramp; navbar active pill `#3461AD`; logo files `public/gastroemr-logo.svg`, `gastroemr-logo-reversed.svg`, `favicon.svg`; tab title, alt texts, visible clinic name. Check: no brand-green hex and no visible "Dakota" clinic name left in `src`, `index.html`.
- [ ] **2. Dummy transport.** `src/dummy-data/index.ts` exports `dummyFetch(path, init): Promise<Response>`; `client.ts` calls it when the flag is on. Test: login, list paging/search, create/edit/delete, unknown endpoint.
- [ ] **3. Dummy data.** One file per area, matching the SDK types.
- [ ] **4. Sockets/push off** when the flag is on.
- [ ] **5. Verify.** tsc, eslint, vitest, production build with the flag on and off (dummy data absent when off), every main screen opened in a browser with no crash and no request to `/api`.
