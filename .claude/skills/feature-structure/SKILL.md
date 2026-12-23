---
name: feature-structure
description: Folder structure and file placement rules for this repo. Use when creating a new feature, page, route, component, or hook, when deciding where a file should go, or when restructuring/moving files under src/.
---

# Feature folder structure

Every feature lives in `src/features/<name>/`. Current features: `auth`, `dashboard`, `leads`, `patients`, `referrals`, `reports`, `settings`, plus `navbar` (components only, no routes). Always follow this layout — do not invent new shapes.

## Small feature (see `src/features/auth/`)

```
src/features/<name>/
  index.ts        # public API: routes array first, then pages, then shared exports
  routes.tsx      # export const <name>Routes = [ <Route key="..." .../>, ... ]
  pages/          # one file per page: <thing>-page.tsx
  components/     # feature-private components
  validation/     # zod schemas (optional — settings colocates schemas instead, see `forms` skill)
```

## Large feature (see `src/features/settings/`)

Adds per-sub-domain grouping inside each folder:

```
  pages/
  components/     master-components/  practice-components/  appointment-components/  billing-components/  audit-components/  documents-components/  provider-components/
  hooks/          master-hooks/  practice-hooks/  billing-hooks/  audit-hooks/ ...     # wrap SDK hooks + table/search state
  constants/      master-constants/  billing-constants/ ...
  data/           master-data/ ...                        # mock data only until the screen is wired to the API
  types.ts
```

## Rules

- `routes.tsx` exports a **named array of `<Route>` elements** (not a component), each with an explicit `key`. Arrays are spread into `<Routes>` in `src/App.tsx`; protected features render behind `<ProtectedRoute>` inside `<AppLayout>`. Order matters — specific paths before wildcards.
- `index.ts` re-exports: routes array, pages (default-as-named), and only the components/data/types other features may use. Everything else stays feature-private.
- Data-fetching state lives in the feature's `hooks/` folder (e.g. `settings/hooks/master-hooks/master-use-codes-table.ts`), never inside page components.
- Shared, reusable UI goes in `src/components/common/` (see `ui-styling` skill) — never in a feature.
- Tests are colocated `*.test.ts(x)` files next to what they test.
- **No path aliases** — the repo uses relative imports only (`../../../../sdk/schemas` is normal). Do not add `paths`/`resolve.alias`.
- File naming: kebab-case (`login-page.tsx`, `location-form-schema.ts`).
