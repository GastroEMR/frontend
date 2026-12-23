import { Box, Typography } from '@mui/material';
import {
  ALIGNMENT_COLUMN,
  letterheadRowSx,
  PRACTICE_FIELD_OPTIONS,
  TEXT_SIZE_PX,
  usePracticeFieldValues,
  type PrintConfiguration,
} from '../../../settings';
import { palette } from '../../../../theme/palette';

/**
 * The practice's own letterhead — the same template Settings → Practice →
 * Print builds — over the interview form, for real printing rather than the
 * settings screen's scaled-down preview.
 *
 * True inches, not the preview's percent-of-a-small-box math: this band sits
 * directly above the paper-sized content `elementToPdf` rasterizes, so a
 * 1.4in header here has to BE 1.4in, not a fraction of a fragment. Header
 * lines read the real practice profile (`usePracticeFieldValues`), the same
 * source the settings preview reads, so what prints matches what the
 * practice configured — not a placeholder.
 */
export function InterviewPrintHeader({
  config,
  logoSrc,
}: {
  config: PrintConfiguration | null;
  logoSrc: string | null;
}) {
  // Called unconditionally — a hook cannot sit behind the `!config` return
  // below. Cheap: it reads an already-cached query.
  const fieldValues = usePracticeFieldValues();
  if (!config) return null;

  const showsLogo = config.layout !== 'text_only';
  const showsText = config.layout !== 'logo_only';
  const lines = config.headerText.split('\n').filter((line) => line.trim());
  const fontSize = TEXT_SIZE_PX[config.textStyle.size] ?? 14;
  const practiceLines = PRACTICE_FIELD_OPTIONS.filter((option) =>
    config.practiceFields.includes(option.value),
  ).map((option) => fieldValues[option.value]);

  if (!showsLogo && (lines.length === 0 && practiceLines.length === 0)) return null;

  const rowSx = letterheadRowSx(config);
  const stacked = rowSx.display === 'flex';

  return (
    <Box
      sx={{
        ...rowSx,
        minHeight: `${config.headerHeight}in`,
        justifyContent: 'center',
        pb: 1.5,
        mb: 1.5,
        borderBottom: `1px solid ${palette.neutral['20']}`,
      }}
    >
      {showsLogo && logoSrc && (
        <Box
          sx={{
            display: 'flex',
            width: '100%',
            gridColumn: ALIGNMENT_COLUMN[config.logoAlignment],
            mb: stacked && showsText && lines.length > 0 ? 1 : 0,
            justifyContent: config.logoAlignment === 'center' ? 'center' : config.logoAlignment === 'right' ? 'flex-end' : 'flex-start',
          }}
        >
          <Box component="img" src={logoSrc} alt="" sx={{ maxHeight: 52, maxWidth: '55%', objectFit: 'contain' }} />
        </Box>
      )}
      {showsText && (lines.length > 0 || practiceLines.length > 0) && (
        <Box sx={{ width: '100%', gridColumn: ALIGNMENT_COLUMN[config.textAlignment], textAlign: config.textAlignment }}>
          {lines.map((line, index) => (
            <Typography
              key={line}
              sx={{
                fontSize: index === 0 ? fontSize : fontSize - 1.5,
                fontWeight: config.textStyle.isBold || index === 0 ? 700 : 400,
                fontStyle: config.textStyle.isItalic ? 'italic' : 'normal',
                textDecoration: config.textStyle.isUnderlined ? 'underline' : 'none',
                lineHeight: 1.5,
                color: index === 0 ? palette.text.primary : palette.text.secondary,
              }}
            >
              {line}
            </Typography>
          ))}
          {practiceLines.map((line) => (
            <Typography key={line} sx={{ fontSize: fontSize - 1.5, fontStyle: config.textStyle.isItalic ? 'italic' : 'normal', lineHeight: 1.5, color: palette.text.secondary }}>
              {line}
            </Typography>
          ))}
        </Box>
      )}
    </Box>
  );
}
