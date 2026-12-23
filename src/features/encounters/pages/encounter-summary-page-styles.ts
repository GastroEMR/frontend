import { palette } from '../../../theme/palette';
import { NAVBAR_HEIGHT } from '../../navbar';

/** The page: header, the two panes, the footer — one 16 / 24px rhythm throughout.
 *  On a phone the panes stack, so the page grows and scrolls as one instead of
 *  squeezing the rail and the note into half a screen each. */
export const pageSx = {
  height: { xs: 'auto', md: `calc(100vh - ${NAVBAR_HEIGHT}px)` }, display: 'flex', flexDirection: 'column', minHeight: 0,
  px: { xs: 2, md: 3 }, pb: 2, gap: 2,
} as const;

export const headerSx = { display: 'flex', alignItems: 'center', gap: 1.5, pt: 2, flexWrap: 'wrap' } as const;

export const titleSx = { fontSize: { xs: 18, md: 20 }, fontWeight: 600, color: palette.text.primary, lineHeight: 1.3 } as const;

/** "Colonoscopy · 7 Oct 2026 · 9:00 AM" under the title. */
export const subtitleSx = { fontSize: 13, color: palette.text.secondary, mt: 0.25 } as const;

export const signedChipSx = {
  display: 'inline-flex', alignItems: 'center', gap: 0.5, px: 1.25, py: 0.25, borderRadius: '999px',
  fontSize: 12, fontWeight: 600, color: palette.positive['70'], backgroundColor: palette.positive['01'],
  border: `1px solid ${palette.positive['05']}`,
} as const;

export const draftChipSx = {
  ...signedChipSx, color: palette.warning['70'], backgroundColor: palette.warning['01'], border: `1px solid ${palette.warning['02']}`,
} as const;

export const panesSx = {
  flex: 1, minHeight: 0, display: 'grid', gap: 2,
  gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: '300px minmax(0, 1fr)' },
} as const;

/** The left rail: patient, then signatures, each its own card, 16px apart. */
export const railSx = { overflowY: { xs: 'visible', md: 'auto' }, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 2 } as const;
export const railCardSx = { p: 2, flexShrink: 0 } as const;

export const railTitleSx = { fontSize: 14, fontWeight: 600, color: palette.text.primary, mb: 1.5 } as const;

/** The note pane scrolls inside the card, so the header and footer stay put. */
export const documentScrollSx = { flex: 1, minHeight: 0, overflowY: { xs: 'visible', md: 'auto' }, p: { xs: 2, md: 3 } } as const;

export const footerSx = {
  display: 'flex', alignItems: 'center', gap: 1.5, pt: 2, borderTop: `1px solid ${palette.neutral['10']}`,
} as const;
