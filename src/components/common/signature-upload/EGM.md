# signature-upload

## Purpose
Controlled field to upload or draw a signature/logo image, with replace and remove.

## Interface
- `SignatureUpload` (re-exported by name; default in file) - props `value, onChange(next, source?: 'draw'|'upload'), emptyLabel?, imageAlt?, canDraw=true, disabled=false, path?` [signature-upload.tsx:SignatureUpload, index.ts]
- `SignatureUploadProps` [signature-upload.tsx]

## Invariants
- Empty `value` -> panel is a clickable button; with value -> shows `AuthedImage` (via `path` + `version=value`) and Replace/Draw again/Remove [signature-upload.tsx]
- `onChange` source is 'draw' only for pad output, else 'upload' [signature-upload.tsx:drawnRef]
- Remove calls `onChange('')` [signature-upload.tsx]
- `disabled` locks all controls [signature-upload.tsx]
- Draw button hidden when `canDraw` false [signature-upload.tsx]
- Draw view height equals upload box (96px) [signature-upload.tsx:UPLOAD_BOX_HEIGHT]

## Side Effects
- File chooser and image validation via `useImagePicker`; error shown inline [signature-upload.tsx:useImagePicker]
- Image loaded through authenticated `AuthedImage` [signature-upload.tsx]

## Test command
npm test
