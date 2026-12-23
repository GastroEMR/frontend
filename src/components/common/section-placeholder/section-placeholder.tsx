import { Box, Typography } from '@mui/material';
import { palette } from '../../../theme/palette';

export interface SectionPlaceholderProps {
  /** Section name — keep it identical to the item's navbar label. */
  title: string;
  /** One line on what this section will hold once it is built. */
  description?: string;
}

/**
 * Scaffolding body for a feature module whose real page does not exist yet.
 *
 * Every navbar section owns a real feature module and route from day one, so
 * navigation never dead-ends and each page has an obvious home to grow into.
 * This only fills the content area in the meantime.
 *
 * When building a section for real, replace the `<SectionPlaceholder>` inside
 * that feature's page — don't extend this component.
 */
export default function SectionPlaceholder({ title, description }: SectionPlaceholderProps) {
  return (
    <Box sx={{ px: { xs: 2, sm: 4 }, py: 8, display: 'flex', justifyContent: 'center' }}>
      <Box sx={{ textAlign: 'center', maxWidth: 460 }}>
        <Typography sx={{ fontSize: 22, fontWeight: 600, color: palette.text.primary, mb: 1 }}>
          {title}
        </Typography>
        <Typography sx={{ fontSize: 15, lineHeight: 1.6, color: palette.text.secondary }}>
          {description ?? 'This section is coming soon.'}
        </Typography>
      </Box>
    </Box>
  );
}
