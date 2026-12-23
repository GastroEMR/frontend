import { palette } from '../../../../theme/palette';

/** A notice's look: matched (green), needs a look (amber), and plain information (blue). */
export const NOTICE_TONES = {
  success: { bg: palette.positive['01'], border: palette.positive['05'], text: palette.positive['70'], icon: 'check_circle' },
  warning: { bg: palette.warning['01'], border: palette.warning['02'], text: palette.warning['70'], icon: 'warning' },
  info: { bg: palette.informative['01'], border: palette.informative['30'], text: palette.informative['70'], icon: 'info' },
} as const;

export type NoticeTone = keyof typeof NOTICE_TONES;

export const noticeSx = (tone: NoticeTone) => ({
  display: 'flex',
  alignItems: 'flex-start',
  gap: 1,
  px: 1.5,
  py: 1,
  mb: 1.5,
  borderRadius: '8px',
  border: `1px solid ${NOTICE_TONES[tone].border}`,
  backgroundColor: NOTICE_TONES[tone].bg,
  color: NOTICE_TONES[tone].text,
  fontSize: 13.5,
  lineHeight: 1.45,
}) as const;

/** With an EOB beside it: the document on the left (sticky while the form scrolls), the form on the right. */
export const splitSx = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 5fr) minmax(0, 7fr)' },
  gap: 2.5,
  alignItems: 'start',
} as const;

export const previewPaneSx = {
  position: { lg: 'sticky' },
  top: 0,
  border: `1px solid ${palette.neutral['10']}`,
  borderRadius: '8px',
  overflow: 'hidden',
  backgroundColor: palette.neutral['05'],
} as const;
