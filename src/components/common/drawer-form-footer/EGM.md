# drawer-form-footer

## Purpose
Form footer with server error, Cancel, optional secondary action and a submit button, portaled into the drawer/dialog footer slot.

## Interface
- `DrawerFormFooter` (default) - props `error, isSaving, saveLabel, onCancel, saveDisabled?, secondaryAction?{label,onClick}, sticky?` [drawer-form-footer.tsx:DrawerFormFooter]
- `DrawerFormFooterProps` [drawer-form-footer.tsx]

## Invariants
- Submit button is `type="submit"` with `form={formId}` from `DialogFooter`, so it submits the enclosing form even when portaled [drawer-form-footer.tsx]
- Cancel and secondary disabled while `isSaving`; Save shows `loading` [drawer-form-footer.tsx]
- Error shown with `role="alert"` [drawer-form-footer.tsx]
- `sticky` applies only outside a footer slot [drawer-form-footer.tsx:inSlot]
- Secondary action is not a submit (skips validation) [drawer-form-footer.tsx:DrawerFormFooterProps]

## Side Effects
None (inherits DialogFooter's form id assignment)

## Test command
npm test
