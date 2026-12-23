# documents

## Overview
The patient portal's Documents section: browse, search, preview, download and upload documents on the patient's record. It has no barrel file.

## Interface
- Subdirectory `hooks`: [./hooks/EGM.md](./hooks/EGM.md)
- Subdirectory `pages`: [./pages/EGM.md](./pages/EGM.md)

## Invariants
- None at this level; see subdirectories.

## Side Effects
- None directly; network and download effects live in the subdirectories.

## Verification
- Run: `npm test` (from frontend/)
