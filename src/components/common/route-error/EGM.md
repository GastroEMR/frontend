# route-error

## Purpose
Router error element: auto-reloads on stale-chunk errors after a deploy, otherwise shows a message with Reload.

## Interface
- Named export `RouteError()` [route-error.tsx:RouteError]

## Invariants
- Chunk-load errors trigger `reloadForNewBuild()` once at mount; if a reload was already tried recently it shows the message instead [route-error.tsx:RouteError].
- While reloading it renders `RouteFallback` [route-error.tsx:RouteError].

## Side Effects
- May reload the page (`reloadForNewBuild`, `window.location.reload`); logs non-chunk errors with `console.error` [route-error.tsx:RouteError].

## Test command
npm test
