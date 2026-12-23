# profile-photo-button

## Purpose
Avatar that is its own image picker; previews a picked photo and hands a `data:` URL to `onSave`.

## Interface
- `ProfilePhotoButton` (default) - props `firstName, lastName, path|null, version?, size=72, onSave(dataUrl)=>Promise` [profile-photo-button.tsx:ProfilePhotoButton]

## Invariants
- Stored photo fetched only when `path` set and no local preview; URL versioned by `version` [profile-photo-button.tsx:wanted]
- Picked image is resized to maxEdge 512 before `onSave` [profile-photo-button.tsx:readPendingImage]
- Button disabled while saving; on failure shows "Could not save the photo. Try again." [profile-photo-button.tsx]
- Camera badge has `data-no-print` [profile-photo-button.tsx]

## Side Effects
- Calls `onSave` (caller's upload) after picking [profile-photo-button.tsx:useImagePicker]
- Fetches photo via `useObjectUrl` (authenticated stream) [profile-photo-button.tsx:useObjectUrl]

## Test command
npm test
