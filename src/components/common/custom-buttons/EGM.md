# custom-buttons

## Purpose
The app's single button component: variants, sizes, icon, loading spinner, optional tooltip.

## Interface
- `CustomButton` default (also re-exported by name) [custom-buttons.tsx:CustomButton, index.ts]
- Props `CustomButtonProps`: `children`, `variant`, `size`, `fullWidth`, `disabled`, `loading`, `icon`, `onClick`, `sx` (CSSProperties), `type`, `form`, `tooltip`, `aria-label`, `data-testid` [custom-buttons.tsx]
- Types `ButtonVariant` ('primary'|'outline'|'danger'|'outline-danger'|'text'), `ButtonSize` ('sm'|'md') [custom-buttons-styles.ts]
- Style helpers `buttonSx`, `textSx`, `iconSx` [custom-buttons-styles.ts]
- Barrel `index.ts` exports `CustomButton`, `CustomButtonProps`, `ButtonVariant`, `ButtonSize`

## Invariants
- Defaults: `variant='primary'`, `size='md'`, `type='button'` (never accidental submit) [custom-buttons.tsx:CustomButton]
- `loading` disables the button and shows a spinner plus label [custom-buttons.tsx:CustomButton]
- `aria-disabled` mirrors `disabled || loading` [custom-buttons.tsx:CustomButton]
- Tooltip wraps a `div` so disabled buttons still show it [custom-buttons.tsx:CustomButton]
- `data-variant` attribute is set on the button [custom-buttons.tsx:CustomButton]
- `sx` is applied as inline `style`, not MUI sx [custom-buttons.tsx:CustomButton]

## Side Effects
- None

## Test command
npm test
