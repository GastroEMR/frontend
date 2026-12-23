# custom-fileupload

## Purpose
Controlled file picker with drag-drop, per-file validation (size, extension/MIME) and an optional file list. Variants: default/drag-drop, button, icon.

## Interface
- `default CustomFileUpload(props: CustomFileUploadProps)` [custom-fileupload.tsx:CustomFileUpload]; props include `files`, `onFilesChange`, `onFileAdd`, `onFileRemove`, `type`, `size`, `multiple`, `accept`, `maxFiles` (10), `maxFileSize` (10 MB), `hasError`, `errorMessage`, `helperText`, `placeholder`, `buttonText`, `showFileList`, `allowDragDrop`, `icon`, `fillHeight`, `sx` [custom-fileupload.tsx:CustomFileUploadProps].
- `FileItem {id, file, name, size, type, progress?, error?}` [custom-fileupload.tsx:FileItem].
- `getFileUploadStyles(type, size)`, types `FileUploadType`, `FileUploadSize`, `FileUploadState`, `FileUploadStyles` [custom-fileupload-styles.ts].

## Invariants
- Component holds no file state; the caller owns `files` [custom-fileupload.tsx:CustomFileUpload].
- Invalid files are still added to `onFilesChange` with `error` set, but `onFileAdd` fires only for valid ones [custom-fileupload.tsx:handleFileSelect].
- With `maxFiles === 1` and one file chosen, it replaces the held file (calls `onFileRemove` for old ones); otherwise exceeding `maxFiles` silently drops the whole selection [custom-fileupload.tsx:handleFileSelect].
- `accept` entries starting with "." match by filename suffix, others by MIME regex [custom-fileupload.tsx:validateFile].
- Disabled blocks select, drop and remove [custom-fileupload.tsx:handleFileSelect, handleRemoveFile].
- Input value is reset after each pick so the same file can be re-selected [custom-fileupload.tsx:handleInputChange].
- Large default/drag-drop area shows `helperText` inside the zone only, not twice [custom-fileupload.tsx:CustomFileUpload].
- `showProgress` prop is destructured away from usage; progress UI is commented out [custom-fileupload.tsx].

## Side Effects
- Programmatically clicks the hidden file input [custom-fileupload.tsx:handleClick].
- Generates ids with `crypto.randomUUID()` [custom-fileupload.tsx:createFileItem].
- Stops mousedown propagation on the drop area so parent drawers do not close [custom-fileupload.tsx:renderUploadArea].

## Test command
npm test
