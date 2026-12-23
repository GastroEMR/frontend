# custom-drawer

## Purpose
Right-anchored responsive drawer with title bar, scrolling content and a fixed footer slot.

## Interface
- `CustomDrawer` (default) - props `open, title, drawerWidth, onClose, contentSx, closeOnBackdropClick, children` [custom-drawer.tsx:CustomDrawer]
- `gridHeader`, `drawerHeader` - sx objects [custom-drawer.widgets.ts]

## Invariants
- Default width: 100vw <=480px, 90vw <=768px, 50vw below lg, else 40vw; `drawerWidth` overrides [custom-drawer.tsx:getDrawerWidth]
- Backdrop/Escape close only when `closeOnBackdropClick`; otherwise only the X button (rendered only when `title` set) [custom-drawer.tsx:CustomDrawer]
- Provides `FooterSlotContext` so `DialogFooter` portals under the scroller; slot hidden when empty [custom-drawer.tsx:CustomDrawer]
- The paper never scrolls (`overflow: hidden`): only the content area does, with `overscroll-behavior: contain`, so the title bar and footer stay pinned [custom-drawer.tsx:CustomDrawer]
- Content stays mounted (`keepMounted`), zIndex drawer+200 [custom-drawer.tsx:CustomDrawer]

## Side Effects
None

## Test command
npm test
