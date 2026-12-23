# authed-image

## Purpose
Renders an image the API serves behind auth, fetched with the bearer token, with a skeleton while loading.

## Interface
- Default export `AuthedImage({ path?, alt, version?, sx?, fallback? })` [authed-image.tsx:AuthedImage]

## Invariants
- A `version` that is a pending `blob:` preview, or any `version` with no `path`, is rendered directly as `<img src=version>` with no fetch [authed-image.tsx:AuthedImage].
- Fetch errors render `fallback` (default null); no URL yet renders a Skeleton of 200x70 that caller `sx` overrides [authed-image.tsx:AuthedImage].
- Bytes are cached by path, so callers must change `version` when a route can serve a different image [authed-image.tsx:AuthedImage].

## Side Effects
- Authenticated network fetch and object-URL creation via `useObjectUrl` [authed-image.tsx:AuthedImage].

## Test command
npm test
