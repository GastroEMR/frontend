# dashboard

## Overview
The patient portal's landing screen: a greeting plus four at-a-glance cards, each linking to the section holding the full data. It has no barrel file.

## Interface
- Subdirectory `components`: [./components/EGM.md](./components/EGM.md)
- Subdirectory `pages`: [./pages/EGM.md](./pages/EGM.md)
- Subdirectory `utils`: [./utils/EGM.md](./utils/EGM.md)

## Invariants
- None at this level; see subdirectories.

## Side Effects
- None directly; reads and navigation live in `pages`.

## Verification
- Run: `npm test` (from frontend/)
