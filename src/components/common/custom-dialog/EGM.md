# custom-dialog

## Purpose
Modal dialog with fixed title, scrolling body and fixed footer, plus `DialogFooter` that portals buttons into the footer of a dialog or drawer.

## Interface
- `CustomDialog` (default) - props `title, open, onClose, closeOnEscape, width, height, sx, overFlow, actions, formProps{onSubmit,id,noValidate}, children` [custom-dialog.tsx:CustomDialog]
- `DialogFooter` (default) - children node or `(formId) => node` [dialog-footer.tsx:DialogFooter]
- `FooterSlotContext` - footer DOM element or null [footer-slot-context.ts:FooterSlotContext]

## Invariants
- Backdrop click never closes; only X button, and Esc when `closeOnEscape` [custom-dialog.tsx:CustomDialog]
- Esc inside a popover/popper does not close the dialog [custom-dialog.tsx:inPopup]
- Form submit events are stopped from bubbling out of the dialog [custom-dialog.tsx:DialogContent onSubmit, PaperProps.onSubmit]
- zIndex is drawer+300 so it sits above `CustomDrawer`; `sx` spread last can override [custom-dialog.tsx:CustomDialog]
- `DialogFooter` renders in place when no slot; with a slot it portals and assigns a `dialog-form-N` id to its enclosing form if missing [dialog-footer.tsx:DialogFooter]
- Footer bar hidden when empty [custom-dialog.tsx:DialogActions]

## Side Effects
- Document-level capture `keydown` listener while open and `closeOnEscape` [custom-dialog.tsx:useEffect]
- Mutates enclosing form `id` and module counter `nextFormId` [dialog-footer.tsx:DialogFooter]

## Test command
npm test

## Children
- [./widgets/EGM.md](./widgets/EGM.md)
