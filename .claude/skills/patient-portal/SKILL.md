---
name: patient-portal
description: Patient portal conventions — the /patient route tree, its own shell, nav, cards and responsive rules. Use when building or changing any screen under src/features/patient-portal, adding a portal section, or wiring portal data.
---

# Patient portal

A **second product in the same bundle**. `src/features/patient-portal/` is where a
patient reads their own record; everything else under `src/features/` is the EHR
the practice works in. They share a login, a build and `components/common/` — and
nothing else.

Design: <https://fadel-gastro-ehr.vercel.app/patient/> (its source comments carry
the reasoning for most decisions below). Plan and phasing:
`PATIENT-PORTAL-PLAN.md` in the workspace root.

## The three rules that are not negotiable

1. **Portal routes never go in `FEATURE_ROUTES`.** That array is the EHR's, and
   `features/navbar/nav-items.test.ts` asserts one route per navbar item over it.
   Portal routes are spread into their own `<ProtectedRoute portal="patient">`
   branch in `App.tsx`.
2. **Never wrap portal screens in `AppLayout`.** That is the practice's navbar.
   The portal has `PatientPortalLayout` — its own top bar and sidebar.
3. **A patient may only ever be served `me`-shaped endpoints.** No UUID in the
   URL: `GET /api/patients/me/`, not `/api/patients/<uuid>/`. The whole class of
   "change the id, read someone else's chart" must not be expressible. The
   backend refuses the practice's endpoints to a patient (`IsPractice`), but the
   URL shape is the half this repo owns.

## Folder shape — one folder per sidebar section

**This deliberately diverges from the `feature-structure` skill.** That skill's
"large feature" shape groups by *kind* (`components/master-components/`,
`hooks/master-hooks/`, `data/master-data/`), which suits `settings` — one
feature with many sub-domains. The portal is eight near-independent products
behind one shell, so it groups by *section*: everything a section owns is in
its folder, and the phase that makes that section real touches one directory.

```
src/features/patient-portal/
  index.ts                       # routes, nav, and the shared portal UI
  routes.tsx                     # ONE layout route, one child per PORTAL_NAV entry
  layouts/                       # the shell, and everything only the shell owns
    patient-portal-layout.tsx
    patient-portal-topbar.tsx
    patient-portal-sidebar.tsx
    patient-portal-layout-styles.ts
    patient-portal-nav.ts        # PORTAL_NAV — the single source for nav AND routes
    patient-portal-nav.test.ts   # the invariant: every nav row has a route
    patient-portal-notifications.ts
  components/                    # shapes EVERY section uses. Two of them.
    portal-tag.tsx  portal-placeholder.tsx

  dashboard/                     # ── one folder per sidebar section ──
    index.ts                     # the section's public face
    pages/                       # its screen
    components/                  # its own components
    utils/                       # its own pure helpers (+ colocated tests)
  messages/                      # real: hook + components + utils (see `patient-messages`)
    index.ts  pages/  hooks/  components/  utils/
  appointment/  health-records/  forms/
    index.ts  pages/  data/
  profile/  documents/  billing/
    index.ts  pages/
```

**Rules that make it hold together:**

- **A section is reached through its `index.ts`, never by deep path.** The
  dashboard imports `{ MEDICATIONS } from '../../health-records'`, not from
  that section's data file. Today those are fixtures; tomorrow each becomes
  that section's hook and the dashboard changes one line per section.
- **`components/` at the root is for shapes every section uses**, and it is
  deliberately two files. `PortalCard` was there and moved into
  `dashboard/components/` once an audit showed the dashboard was its only
  consumer. **Promote on the SECOND consumer, not the first.**
- **No root `constants/` or `data/`.** Both existed and both were folded away:
  the nav is the sidebar's, so it lives in `layouts/`; the notifications
  fixture is the bell's, so it does too. A folder holding one file that belongs
  to one place is a folder that should not exist — put the file where its
  consumer is.
- **Add `data/`, `utils/`, `hooks/` to a section when it has something to put
  there.** Do not scaffold empty folders; git does not track them and they read
  as work that was started and abandoned.
- **Fixtures live beside the screen that renders them** (`<section>/data/`), so
  the phase that wires a section to its API deletes one file in one folder.

Add a section by adding **one line** to `PORTAL_NAV` plus its folder, page and
route. The nav test fails if you forget the route, which is the point: a nav row
with no route falls through to `App.tsx`'s catch-all and redirects to sign-in,
so a dead link does not 404 — it looks to the patient like they were logged out.

## Responsive — the portal is a consumer surface

Unlike the EHR it **cannot assume a 1440px clinical workstation**. Someone reads
their results on a phone in a waiting room. Three breakpoints, all in
`shell-components/patient-portal-styles.ts`:

| Width | What changes |
|---|---|
| `>= md` (900) | Full 256px sidebar; dashboard grid is two columns |
| `< md` | Dashboard drops to one column; content padding tightens |
| `< sm` (600) | Sidebar leaves the flow: a fixed overlay drawer behind the top bar's menu button, with a scrim |

Rules that follow from it:

- Grid tracks are `minmax(0, 1fr)`, never `1fr`. A track's default minimum is its
  content, so one long medication name widens the column instead of ellipsing.
- Rows of facts use `repeat(auto-fit, minmax(min(9rem, 100%), 1fr))` — as many
  columns as fit, nothing to keep in step when the card changes width.
- Single-line text (a message preview, a fact) gets
  `whiteSpace: nowrap` + `overflow: hidden` + `textOverflow: ellipsis`. Wrapping
  makes rows different heights and the card jumps as data changes.
- Test at 360px before calling a screen done.

## Colour

`palette.portal.*` holds the only three surfaces the portal adds — `sidebar`,
`sidebarSelected`, `topBar`, `topBarLine`. **Everything else comes from the
existing ramps** (`primary`, `neutral`, `text`, `positive`/`negative`/
`informative`/`purple`).

The design ships its own green (`--pp-brand-700: #097000`) and its own greys.
**Do not import them.** Two "practice greens" in one bundle is the exact drift
`palette.ts` exists to prevent. Map the design's token onto the nearest existing
one; add to `palette.ts` only when the ramps genuinely have no equivalent.

## Icons

`MaterialSymbol`, and the font is **subsetted**. A name that is not in
`icon_names` in `index.html` renders as *nothing at all* — no tofu, no fallback.
Adding an icon means editing **both** `index.html` and the `MaterialSymbolName`
union in `components/common/material-symbol/`.

## What the design decided, so you do not have to re-litigate it

- **Flat nav, no groups.** Every section that had children had exactly one child
  worth naming. A chevron you must open to reach one destination buys nothing.
- **No counts on nav rows.** "Forms 3 Pending" made the row a number you must
  read before the word beside it means anything. The screen is the count.
- **The bell wears a dot, not a number.** What it says from across the room is
  "there is something here". The count lives in its `aria-label`.
- **A card shows a few things and links to the screen with the rest.** Nothing is
  *only* available on a card.
- **Password is a button, not a tab.** A tab whose whole content is the button
  that leaves it is a detour.
- **No breadcrumbs.** The nav is two levels deep at most and already highlights
  where you are.

## Data

Fixtures live in `data/patient-portal-mock-data.ts` and every block is deleted by
the phase that replaces it with a hook — the repo does this already (`dashboard`,
`leads`). They are **shapes, not a schema proposal**: the models are the
practice's to design, and the portal follows them.

Most sections cannot be built yet. There is no appointment table, no medication
or allergy row, no form submission and no statement —
`settings/availability/` is *configuration*, not booked visits. Messages is
real (`patient-messages` skill). `PortalPlaceholder`
names what each screen is waiting on, so a reviewer can tell a forgotten screen
from one that cannot exist. Check `PATIENT-PORTAL-PLAN.md` §1 before assuming an
endpoint exists.
