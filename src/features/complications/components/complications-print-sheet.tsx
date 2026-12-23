import { useEffect, useRef } from 'react';
import { Box, Typography } from '@mui/material';
import { printTableSx } from '../../../components/common';
import { useObjectUrl, versionedPath } from '../../../hooks/use-object-url';
import { elementToPdf, printPdfBlob } from '../../../lib/print-to-pdf';
import { getSettingsPracticePrintConfigurationsLogoRetrieveUrl } from '../../../sdk/settings-practice-print-configurations';
import type { ComplicationSummary } from '../../../sdk/schemas';
import { palette } from '../../../theme/palette';
import {
  footerOf,
  marginInchesOf,
  PracticePrintHeader,
  useDefaultPrintConfiguration,
} from '../../settings';
import { COMPLICATION_TYPE_META, formatOccurredOn, SEVERITY_META } from '../constants/complications-constants';
import type { Complication } from '../types';

const EMPTY = '—';

interface Props {
  rows: Complication[];
  /** How many the filters matched — more than `rows` once the print cap bites. */
  total: number;
  summary: ComplicationSummary | undefined;
  scopeLabel: string;
  /** `false` means the PDF could not be produced; the page says so. */
  onDone: (ok: boolean) => void;
}

// A fixed five-column row. A long Most Common Type ("Hospital Admission") used to run
// out of its cell and sit beside the next figure, so each figure wraps in its own cell (KAN-1959).
const figuresSx = {
  display: 'grid',
  gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
  gap: 1,
  border: `1px solid ${palette.neutral['20']}`,
  borderRadius: '4px',
  p: 1,
  mb: 2,
};

/**
 * The report, as a real PDF.
 *
 * Not `window.print()` on the live page: that prints whatever the browser adds
 * on top (its own URL/date header, page breaks measured against the viewport)
 * and ignores the practice's paper size and margins. This is the same path the
 * patient interview prints by — `elementToPdf` rasterizes this element at the
 * template's real inches and `printPdfBlob` hands the file to the browser's own
 * PDF viewer. The page mounts it off-screen, so it has real layout to measure.
 */
export default function ComplicationsPrintSheet({ rows, total, summary, scopeLabel, onDone }: Props) {
  const { config, isLoading: loadingConfig } = useDefaultPrintConfiguration();
  // The logo is fetched through the API client, so the header needs an object
  // URL rather than a path — and the capture has to wait for the bytes.
  const logoPath = config?.logoUrl && config.layout !== 'text_only'
    ? versionedPath(getSettingsPracticePrintConfigurationsLogoRetrieveUrl(config.id), config.logoUrl)
    : null;
  const { url: logoUrl, error: logoError } = useObjectUrl(logoPath);
  const sheetRef = useRef<HTMLDivElement>(null);

  const ready = !loadingConfig && (!logoPath || Boolean(logoUrl) || Boolean(logoError));

  const footer = footerOf(config);

  useEffect(() => {
    if (!ready) return;
    // A beat for the letterhead's logo to paint before this is rasterized — a
    // slower image fetch would otherwise print a blank corner.
    const timer = window.setTimeout(async () => {
      if (!sheetRef.current) return onDone(false);
      try {
        const blob = await elementToPdf(sheetRef.current, {
          paperSize: config?.paperSize ?? 'letter',
          orientation: config?.orientation ?? 'portrait',
          verticalMarginIn: marginInchesOf(config),
          footer,
        });
        printPdfBlob(blob, 'Complications Report');
        onDone(true);
      } catch {
        onDone(false);
      }
    }, 500);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a one-shot capture; re-running it on every render would reprint.
  }, [ready]);

  // The screen tiles' order: the counts first, the one text figure last.
  const figures: [string, string][] = [
    ['Total Complications', String(summary?.total ?? 0)],
    ['Mild', String(summary?.by_severity.mild ?? 0)],
    ['Moderate', String(summary?.by_severity.moderate ?? 0)],
    ['Severe', String(summary?.by_severity.severe ?? 0)],
    ['Most Common Type', summary?.most_common_type ? COMPLICATION_TYPE_META[summary.most_common_type as keyof typeof COMPLICATION_TYPE_META]?.label ?? EMPTY : EMPTY],
  ];

  const margin = marginInchesOf(config);

  return (
    // The paper's real width, not a max: off-screen a max-width box shrinks to its content, and the
    // signature lines — empty `flex: 1` boxes — shrank to nothing and never printed (KAN-1959).
    <Box sx={{ width: config?.orientation === 'landscape' ? '11in' : '8.5in', backgroundColor: palette.solid.white, color: palette.text.primary }}>
      {/* The real left/right margin as padding, so the captured image already
          sits where the paper puts it. Top and bottom are reserved per page by
          `elementToPdf` instead — padding here would only bookend the whole
          canvas, not each page sliced out of it. */}
      <Box ref={sheetRef} sx={{ px: `${margin}in`, py: 1, backgroundColor: palette.solid.white }}>
        <PracticePrintHeader config={config} logoSrc={logoUrl} />

        <Typography component="h1" sx={{ fontSize: 18, fontWeight: 700 }}>
          Complications Report
        </Typography>
        <Typography sx={{ fontSize: 11, mb: 2 }}>{scopeLabel}</Typography>

        <Box sx={figuresSx}>
          {figures.map(([label, value]) => (
            <Box key={label} sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
              <Box component="span" sx={{ fontSize: 10, textTransform: 'uppercase' }}>{label}</Box>
              <Box sx={{ fontSize: 13, fontWeight: 600 }}>{value}</Box>
            </Box>
          ))}
        </Box>

        <Box component="table" sx={printTableSx}>
          <thead>
            <tr>
              <th>Date</th>
              <th>Patient</th>
              <th>Procedure</th>
              <th>Provider</th>
              <th>Complication Type</th>
              <th>Severity</th>
              <th>Notes</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr><td colSpan={7}>No complications were recorded in this period.</td></tr>
            ) : (
              rows.map((row) => (
                <tr key={row.uuid}>
                  <td className="num">{formatOccurredOn(row.occurred_on)}</td>
                  {/* The table's columns (KAN-1959); a typed row links to no case — a dash. */}
                  <td>{row.patient_name || EMPTY}</td>
                  <td>{row.procedure_name}</td>
                  <td>{row.physician_name || EMPTY}</td>
                  <td>
                    {COMPLICATION_TYPE_META[row.complication_type].label}
                    {row.other_type ? ` — ${row.other_type}` : ''}
                  </td>
                  <td>{row.severity && SEVERITY_META[row.severity] ? SEVERITY_META[row.severity].label : EMPTY}</td>
                  <td>{row.notes || EMPTY}</td>
                </tr>
              ))
            )}
          </tbody>
        </Box>

        {total > rows.length && (
          <Typography sx={{ fontSize: 10, mt: 1, color: palette.neutral['60'] }}>
            Showing the first {rows.length} of {total} complications — narrow the dates to print the rest.
          </Typography>
        )}

        <Box sx={{ display: 'flex', gap: 6, mt: 5, breakInside: 'avoid' }}>
          {['Authorized Signature', 'Date'].map((label) => (
            <Box key={label} sx={{ flex: 1 }}>
              <Box sx={{ borderBottom: `1px solid ${palette.neutral['80']}`, height: 28 }} />
              <Typography sx={{ fontSize: 10, mt: 0.5 }}>{label}</Typography>
            </Box>
          ))}
        </Box>
      </Box>
    </Box>
  );
}
