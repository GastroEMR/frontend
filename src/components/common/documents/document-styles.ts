import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../theme/palette';

const ellipsisSx = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } as const;

/** The document name: the row's one link, and what opens the preview. */
export const documentLinkSx: SxProps<Theme> = {
  p: 0,
  minWidth: 0,
  // A long name stays in its column: one line, clipped, full text on hover.
  maxWidth: '100%',
  display: 'block',
  ...ellipsisSx,
  justifyContent: 'flex-start',
  textAlign: 'left',
  textTransform: 'none',
  fontSize: 14,
  fontWeight: 500,
  lineHeight: 1.3,
  color: palette.primary['80'],
  '&:hover': { backgroundColor: 'transparent', textDecoration: 'underline' },
};

/** The rendered file. A fixed height so the dialog does not jump as it loads. */
export const previewFrameSx: SxProps<Theme> = {
  // Tall enough to read a page, never so tall the dialog's buttons leave the viewport.
  height: 'clamp(14rem, 42vh, 30rem)',
  borderRadius: '8px',
  border: `1px solid ${palette.divider}`,
  backgroundColor: palette.secondary['10'],
  overflow: 'hidden',
  display: 'grid',
  placeItems: 'center',
  '& iframe': { width: '100%', height: '100%', border: 'none' },
  '& img': { maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' },
};

/** A PDF's frame holds the reader (tool bar and pages), so it is taller than an image's. */
export const previewPdfFrameSx: SxProps<Theme> = {
  height: 'clamp(22rem, 58vh, 40rem)',
  borderRadius: '8px',
  border: `1px solid ${palette.divider}`,
  overflow: 'hidden',
};

/** The skeleton with a spinner over it while the bytes come down. */
export const previewLoadingSx: SxProps<Theme> = {
  position: 'relative',
  width: '100%',
  height: '100%',
  display: 'grid',
  placeItems: 'center',
  '& .MuiSkeleton-root': { position: 'absolute', inset: 0 },
  '& .MuiCircularProgress-root': { color: palette.primary['50'] },
};

/** One line in the header; the full name is in the pairs below and on hover. */
export const previewTitleSx: SxProps<Theme> = { display: 'block', ...ellipsisSx };

/** Neither a PDF nor an image, or it would not load: say so, offer the download. */
export const previewFallbackSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 1,
  p: 3,
  textAlign: 'center',
  fontSize: 13,
  color: palette.text.secondary,
  '& .MuiSvgIcon-root': { fontSize: 32, color: palette.neutral['40'] },
};

export const previewPairsSx: SxProps<Theme> = {
  display: 'grid',
  gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(4, minmax(0, 1fr))' },
  columnGap: 2,
  rowGap: 1.25,
  // The name can run long, so it takes the whole first row.
  '& > :first-of-type': { gridColumn: '1 / -1' },
  '& span': { display: 'block', fontSize: 12, color: palette.text.secondary },
  '& strong': { fontSize: 13, fontWeight: 500, color: palette.text.primary, overflowWrap: 'anywhere' },
};
