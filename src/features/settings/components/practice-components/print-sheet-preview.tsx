import type { ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import ImageOutlinedIcon from '@mui/icons-material/ImageOutlined';
import { AuthedImage } from '../../../../components/common';
import { getSettingsPracticePrintConfigurationsLogoRetrieveUrl } from '../../../../sdk/settings-practice-print-configurations';
import { palette } from '../../../../theme/palette';
import {
  FOOTER_FIELD_OPTIONS,
  FOOTER_FIELD_SAMPLES,
  MARGIN_FRACTIONS,
  PAPER_INCHES,
  PAPER_RATIOS,
  PRACTICE_FIELD_OPTIONS,
  PREVIEW_PX_PER_INCH,
  TEXT_SIZE_PX,
  ALIGNMENT_COLUMN,
  letterheadRowSx,
} from '../../constants/practice-constants/print-constants';
import { usePracticeFieldValues } from '../../hooks/practice-hooks/practice-use-print-field-values';
import type { SampleDocument } from '../../data/practice-data/practice-print-mock-data';
import type { PrintConfiguration } from '../../types';

export interface PrintSheetPreviewProps {
  config: PrintConfiguration;
  /** A sample document under the letterhead — or pass `children` for a real one. */
  document?: SampleDocument;
  children?: ReactNode;
  /**
   * Draw the sheet at its true paper proportions with page furniture.
   *
   * The live preview inside the form is a fragment — it shows the header over a
   * document and nothing else. The print dialog shows the page.
   */
  asPage?: boolean;
}

/**
 * The letterhead as it will print, over a sample document.
 *
 * One component for both previews, deliberately: a form that showed a different
 * rendering from the print dialog would be worse than no preview at all, since
 * it would be confidently wrong.
 */
export default function PrintSheetPreview({
  config,
  document,
  children,
  asPage = false,
}: PrintSheetPreviewProps) {
  /* The practice's real details, so a ticked "NPI" prints the practice's NPI
     rather than a plausible-looking sample. One cached query however many
     sheets are on screen. */
  const fieldValues = usePracticeFieldValues();

  const showsLogo = config.layout !== 'text_only';
  const showsText = config.layout !== 'logo_only';

  const lines = config.headerText.split('\n').filter((line) => line.trim());
  const fontSize = TEXT_SIZE_PX[config.textStyle.size] ?? 14;

  /* Ticked details print in catalogue order, not tick order — a header with the
   * fax above the address reads as a mistake. */
  const practiceLines = PRACTICE_FIELD_OPTIONS.filter((option) =>
    config.practiceFields.includes(option.value),
  ).map((option) => fieldValues[option.value]);

  const footerLines = FOOTER_FIELD_OPTIONS.filter((option) =>
    config.footerFields.includes(option.value),
  ).map((option) => FOOTER_FIELD_SAMPLES[option.value]);

  const marginPercent = MARGIN_FRACTIONS[config.margin] * 100;

  /* The reserved bands.
   *
   * On the sheet, a percentage of the real page height — so 1.4 in of Letter and
   * 1.4 in of Legal reserve visibly different fractions, which is the truth. In
   * the fragment there is no page, so a fixed rate stands in for one.
   *
   * `minHeight`, not `height`: the band reserves space so the document starts at
   * the same point on every page; content longer than the reserve should push
   * the page down, not be sliced off at a line nobody can see. */
  const sheetInches = PAPER_INCHES[config.paperSize];
  const pageHeightInches =
    config.orientation === 'portrait' ? sheetInches.height : sheetInches.width;

  const bandHeight = (inches: number) =>
    asPage ? `${(inches / pageHeightInches) * 100}%` : `${inches * PREVIEW_PX_PER_INCH}px`;
  // A real document decides the sheet's height, so a percent of it is circular; the width is definite (KAN-1931).
  const pageWidthInches =
    config.orientation === 'portrait' ? sheetInches.width : sheetInches.height;
  const bandSx = (inches: number) =>
    asPage && children ? { aspectRatio: `${pageWidthInches} / ${inches}` } : { minHeight: bandHeight(inches) };

  const hasHeaderBand = showsLogo || showsText || practiceLines.length > 0;
  const rowSx = letterheadRowSx(config);
  const stacked = rowSx.display === 'flex';

  return (
    <Box
      sx={{
        backgroundColor: palette.solid.white,
        borderRadius: asPage ? '4px' : '8px',
        border: `1px solid ${palette.neutral['10']}`,
        ...(asPage && {
          boxShadow: '0 1px 4px rgba(16, 24, 40, 0.12)',
          // The sheet keeps its real proportions, flipped on landscape, so the
          // header's position on the page is the thing being judged. Aspect
          // ratio, not an absolute height, because the zoom control resizes
          // this box by width alone — a physical `minHeight` here would stay
          // full page height at 50% zoom instead of shrinking with it.
          aspectRatio:
            config.orientation === 'portrait'
              ? String(PAPER_RATIOS[config.paperSize])
              : String(1 / PAPER_RATIOS[config.paperSize]),
          display: 'flex',
          flexDirection: 'column',
          // A real document (`children`) runs as long as it runs: with
          // `overflow: visible` the aspect-ratio box grows to fit it (the
          // automatic minimum size), where a clipped sample stays one page.
          overflow: children ? 'visible' : 'hidden',
          // On an ACTUAL printed page, unlike on screen, `aspect-ratio`
          // does not reliably hold once page breaks are involved — Chrome's
          // print layout falls back to the content's own height, and a
          // short document's footer band (pushed down by the `flex: 1`
          // body above it) ends up sitting right under the content instead
          // of at the true bottom of the sheet. The physical page height is
          // knowable at print time (this is one page), so it is set
          // directly instead of leaned on: `min-height` in real inches is
          // the print-reliable way to say "this box is a full page even
          // when its content is short," and `overflow: visible` lets a
          // document that runs long flow onto the next page rather than
          // being clipped at the height `aspect-ratio` would have picked.
          '@media print': {
            aspectRatio: 'auto',
            minHeight: `${pageHeightInches}in`,
            overflow: 'visible',
          },
        }),
      }}
    >
      <Box
        sx={{
          // A real document may not shrink: its own height is what makes the
          // sheet grow past one page (see `overflow` above).
          flex: asPage ? (children ? '1 0 auto' : 1) : undefined,
          minHeight: children ? 'auto' : 0,
          // Margins as a percentage of the sheet, so "Narrow" and "Wide" are
          // visibly different rather than a label nobody can check.
          px: asPage ? `${marginPercent}%` : 2,
          pt: asPage ? `${marginPercent * 0.8}%` : 2,
          // The footer band carries the bottom margin when there is one; without
          // it the document's last line (the signature) would sit on the paper's
          // edge instead of inside the margin.
          pb: asPage ? (footerLines.length > 0 ? 0 : `${marginPercent * 0.8}%`) : 2,
          overflow: children ? 'visible' : 'hidden',
        }}
      >
        {/* ------------------------------ letterhead */}
        {hasHeaderBand && (
          <Box
            sx={{
              ...rowSx,
              justifyContent: 'center',
              ...bandSx(config.headerHeight),
              pb: 1.5,
              borderBottom: `1px solid ${palette.neutral['10']}`,
            }}
          >
            {showsLogo && (
              <Box
                sx={{
                  display: 'flex',
                  width: '100%',
                  gridColumn: ALIGNMENT_COLUMN[config.logoAlignment],
                  mb: stacked && showsText && lines.length > 0 ? 1 : 0,
                  justifyContent:
                    config.logoAlignment === 'center'
                      ? 'center'
                      : config.logoAlignment === 'right'
                        ? 'flex-end'
                        : 'flex-start',
                }}
              >
                {config.logoUrl ? (
                  <AuthedImage
                    path={getSettingsPracticePrintConfigurationsLogoRetrieveUrl(config.id)}
                    version={config.logoUrl}
                    alt=""
                    sx={{ maxHeight: 44, maxWidth: '55%', objectFit: 'contain' }}
                  />
                ) : (
                  // A named placeholder, not a blank gap: "no logo yet" is a fact
                  // about the configuration, and empty space reads as a bug.
                  <Box
                    sx={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 0.5,
                      px: 1,
                      py: 0.5,
                      borderRadius: '4px',
                      border: `1px dashed ${palette.neutral['20']}`,
                      color: palette.text.disabled,
                    }}
                  >
                    <ImageOutlinedIcon sx={{ fontSize: 14 }} />
                    <Typography sx={{ fontSize: 11 }}>No logo</Typography>
                  </Box>
                )}
              </Box>
            )}

            {showsText &&
              (lines.length === 0 && practiceLines.length === 0 ? (
                <Typography
                  sx={{
                    gridColumn: ALIGNMENT_COLUMN[config.textAlignment],
                    textAlign: config.textAlignment,
                    fontSize: 13,
                    fontStyle: 'italic',
                    color: palette.text.disabled,
                  }}
                >
                  No header text yet.
                </Typography>
              ) : (
                <Box
                  sx={{
                    width: '100%',
                    gridColumn: ALIGNMENT_COLUMN[config.textAlignment],
                    textAlign: config.textAlignment,
                  }}
                >
                  {lines.map((line, index) => (
                    <Typography
                      key={line}
                      sx={{
                        // The first line is the practice's name and always leads;
                        // the rest is the address block, quieter beneath it.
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

                  {/* The ticked details, under whatever was typed. Quieter than
                      the typed block: these are the reference numbers, and they
                      should not compete with the practice's name. */}
                  {practiceLines.map((line) => (
                    <Typography
                      key={line}
                      sx={{
                        fontSize: fontSize - 1.5,
                        fontStyle: config.textStyle.isItalic ? 'italic' : 'normal',
                        lineHeight: 1.5,
                        color: palette.text.secondary,
                      }}
                    >
                      {line}
                    </Typography>
                  ))}
                </Box>
              ))}
          </Box>
        )}

        {/* ------------------------------- document */}
        <Box sx={{ pt: 1.5 }}>
          {children}
          {document && (
            <Typography
              sx={{ mb: 1, fontSize: 15, fontWeight: 600, color: palette.text.primary }}
            >
              {document.title}
            </Typography>
          )}

          {document?.fields.map((field) => (
            <Box key={field.label} sx={{ mb: 1 }}>
              <Typography sx={{ fontSize: 11.5, color: palette.text.secondary }}>
                {field.label}
              </Typography>
              <Typography sx={{ fontSize: 13, lineHeight: 1.5, color: palette.text.primary }}>
                {field.value}
              </Typography>
            </Box>
          ))}
        </Box>
      </Box>

      {/* The footer band prints what was ticked for it, and nothing when nothing
          was — an empty rule across the foot of every page is worse than no
          footer at all. */}
      {footerLines.length > 0 && (
        <Box
          sx={{
            flexShrink: 0,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            ...bandSx(config.footerHeight),
            mx: asPage ? `${marginPercent}%` : 2,
            mb: asPage ? `${marginPercent * 0.8}%` : 2,
            pt: 1,
            textAlign: 'center',
            borderTop: `1px solid ${palette.neutral['10']}`,
          }}
        >
          {footerLines.map((line) => (
            <Typography
              key={line}
              sx={{
                fontSize: 10,
                lineHeight: 1.6,
                letterSpacing: line === FOOTER_FIELD_SAMPLES.confidentialFooter ? '0.08em' : 0,
                color: palette.text.secondary,
              }}
            >
              {line}
            </Typography>
          ))}
        </Box>
      )}
    </Box>
  );
}
