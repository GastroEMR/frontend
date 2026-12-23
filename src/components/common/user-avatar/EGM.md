# user-avatar

## Purpose
Round avatar showing a photo (direct URL or auth-streamed path) or initials, with a loading spinner overlay.

## Interface
- `UserAvatar` (named and default) with `UserAvatarProps`: `src`, `path`, `version`, `firstName`, `lastName`, `size`=28, `variant` ('solid'|'soft'), `sx`, `onClick`, `loading` [user-avatar.tsx:UserAvatar, UserAvatarProps].
- `UserAvatarVariant` [user-avatar.tsx].

## Invariants
- `src` wins over the streamed `path` photo [user-avatar.tsx:UserAvatar].
- The image is preloaded with `new Image()`; only after load is it shown, so a failed load falls back to initials [user-avatar.tsx:UserAvatar effect].
- Spinner replaces initials while `loading`, preloading, or a `path` is pending without result or error [user-avatar.tsx:busy].
- Initials are first letters of first+last name uppercased, "?" when empty [user-avatar.tsx:initialsOf].
- Font size steps with `size`: <=32 12px, <=64 16px, <=88 22px, else 28px [user-avatar.tsx:fontSizeFor].
- 'soft' is for the navbar; default 'solid' [user-avatar.tsx:variantColors].

## Side Effects
- Fetches the photo via `useObjectUrl(versionedPath(path, version))` (authenticated blob) [user-avatar.tsx:UserAvatar].
- Creates an `Image` and cancels its handlers on cleanup [user-avatar.tsx].

## Test command
npm test
