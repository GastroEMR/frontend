import type { SxProps, Theme } from '@mui/material';

/**
 * The object form of an `sx` value — what a style constant must be to go inside an `sx={[a, b]}` array or be spread
 * into another `sx` (`SxProps` itself may be an array, a function or null, which MUI refuses to nest). Use it for any
 * exported style constant that a component composes with others; plain `SxProps<Theme>` for one passed on its own.
 */
export type SxObject = Exclude<SxProps<Theme>, ReadonlyArray<unknown> | ((theme: Theme) => unknown) | null>;
