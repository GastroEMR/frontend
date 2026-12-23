import { palette } from '../../../theme/palette';
import { thinScrollbarSx } from '../../../theme/scrollbar';

/** The reader's whole body: a tool bar over the thumbnails and the pages. A fixed height, so only the pages scroll. */
export const viewerSx = {
  display: 'flex',
  flexDirection: 'column',
  height: { xs: '72vh', md: '76vh' },
  minHeight: 360,
  border: `1px solid ${palette.neutral['10']}`,
  borderRadius: '8px',
  overflow: 'hidden',
  backgroundColor: palette.solid.white,
};

export const toolbarSx = {
  display: 'flex',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: 0.5,
  px: 1,
  py: 0.5,
  borderBottom: `1px solid ${palette.neutral['10']}`,
  backgroundColor: palette.neutral['05'],
  flex: 'none',
};

export const toolbarGroupSx = { display: 'flex', alignItems: 'center', gap: 0.25 };

export const toolbarDividerSx = { width: '1px', alignSelf: 'stretch', my: 0.75, backgroundColor: palette.neutral['10'] };

export const pageInputSx = {
  width: 44,
  height: 30,
  textAlign: 'center',
  font: 'inherit',
  fontSize: 14,
  color: palette.text.primary,
  border: `1px solid ${palette.neutral['20']}`,
  borderRadius: '6px',
  backgroundColor: palette.solid.white,
  '&:focus': { outline: `2px solid ${palette.primary.main}`, outlineOffset: -1 },
};

export const toolbarTextSx = { fontSize: 14, color: palette.text.secondary, minWidth: 44, textAlign: 'center', fontVariantNumeric: 'tabular-nums' };

export const bodySx = { display: 'flex', flex: '1 1 auto', minHeight: 0 };

export const sidebarSx = {
  flex: 'none',
  width: 148,
  overflowY: 'auto',
  px: 1.5,
  py: 1.5,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 1.5,
  borderRight: `1px solid ${palette.neutral['10']}`,
  backgroundColor: palette.neutral['05'],
  ...thinScrollbarSx,
};

export const thumbSx = (active: boolean) => ({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 0.5,
  p: 0.5,
  border: 0,
  borderRadius: '8px',
  background: active ? palette.primary['00'] : 'transparent',
  outline: active ? `2px solid ${palette.primary.main}` : '2px solid transparent',
  cursor: 'pointer',
  font: 'inherit',
  fontSize: 12,
  color: active ? palette.primary['80'] : palette.text.secondary,
  '&:hover': { background: active ? palette.primary['00'] : palette.neutral['10'] },
});

/** The reading pane: the pages on a grey desk, scrolling on the app's thin bar. */
export const paneSx = {
  position: 'relative',
  flex: '1 1 auto',
  minWidth: 0,
  overflow: 'auto',
  py: 2,
  px: 2,
  backgroundColor: palette.neutral['20'],
  '&:focus-visible': { outline: `2px solid ${palette.primary.main}`, outlineOffset: -2 },
  ...thinScrollbarSx,
};

export const pagesSx = { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 2, width: 'max-content', minWidth: '100%', mx: 'auto' };

export const pageShellSx = {
  position: 'relative',
  mx: 'auto',
  flex: 'none',
  backgroundColor: palette.solid.white,
  boxShadow: palette.shadow.md,
};

export const canvasSx = { display: 'block', position: 'absolute', inset: 0 };

export const stateSx = { display: 'grid', placeItems: 'center', gap: 1.5, textAlign: 'center', m: 'auto', p: 3, color: palette.text.secondary };
