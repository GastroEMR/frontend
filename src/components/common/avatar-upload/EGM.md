# avatar-upload

## Purpose
Circular profile-picture picker: click the circle to choose a file, uploaded on pick, with Remove and error hint.

## Interface
- `AvatarUpload({ value, onChange(next), label?, size?, path? })`, type `AvatarUploadProps` [index.ts, avatar-upload.tsx:AvatarUpload]

## Invariants
- `value` is a URL (empty = no picture); Remove calls `onChange('')` and clears the error [avatar-upload.tsx:AvatarUpload].
- Stored images stream via `AuthedImage` with `path`; `blob:` previews show as-is [avatar-upload.tsx:AvatarUpload].
- The hint shows the picker error, else the format and size limit `MAX_IMAGE_LABEL` [avatar-upload.tsx:AvatarUpload].

## Side Effects
- File picking and upload via `useImagePicker(onChange)` (hidden input rendered by `picker.input`) [avatar-upload.tsx:AvatarUpload].

## Test command
npm test
