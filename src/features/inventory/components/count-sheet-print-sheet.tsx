import { useEffect, useRef } from 'react';
import { Box, Typography } from '@mui/material';
import dayjs from '../../../lib/dayjs';
import { printTableSx } from '../../../components/common';
import { useObjectUrl, versionedPath } from '../../../hooks/use-object-url';
import { DATE_FORMAT, formatDateTime } from '../../../lib/formatters';
import { elementToPdf, footerBandHeightIn, PAPER_INCHES, printPdfBlob } from '../../../lib/print-to-pdf';
import { getSettingsPracticePrintConfigurationsLogoRetrieveUrl } from '../../../sdk/settings-practice-print-configurations';
import { palette } from '../../../theme/palette';
import {
  footerOf,
  marginInchesOf,
  PracticePrintHeader,
  useDefaultPrintConfiguration,
} from '../../settings';
import type { CountSheetRow, CountVerification } from '../types';
import { PRINT_COLUMNS } from './count-sheet-columns';

const EMPTY = '—';

/* A figure that did not balance is the one thing the reader is looking for. */
const OFF_SX = { fontWeight: 700, color: palette.negative.main };

/**
 * One end of the day on paper: who counted, when, and a line to sign on.
 *
 * The initials are what the system recorded; the ruled line is for the
 * pen. A count sheet is a controlled-substance record, and the paper copy
 * is the one that gets signed and filed.
 */
function SignatureBlock({
  title,
  nurse1,
  nurse2,
  at,
}: {
  title: string;
  nurse1: string;
  nurse2: string;
  at: string | null;
}) {
  return (
    <Box sx={{ flex: 1, minWidth: 0, border: `1px solid ${palette.neutral['20']}`, borderRadius: '4px', p: 1.5 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', mb: 2 }}>
        <Typography sx={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.4 }}>
          {title}
        </Typography>
        <Typography sx={{ fontSize: 9.5, color: palette.neutral['60'] }}>
          {at ? `Recorded ${formatDateTime(at)}` : 'Not yet recorded'}
        </Typography>
      </Box>
      <Box sx={{ display: 'flex', gap: 3 }}>
        {[nurse1, nurse2].map((initials, index) => (
          <Box key={index} sx={{ flex: 1 }}>
            <Box sx={{ borderBottom: `1px solid ${palette.neutral['80']}`, height: 32 }} />
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 0.5, fontSize: 9.5 }}>
              <span>Nurse {index + 1} signature</span>
              <span>Initials: {initials || '______'}</span>
            </Box>
          </Box>
        ))}
      </Box>
    </Box>
  );
}

/**
 * What actually goes on paper.
 *
 * Printing the live page gave a clipped result: the table scrolls inside a
 * fixed frame, columns run off the sheet, the cells are inputs, and only the
 * current page of rows is mounted. This is the whole sheet as a plain document,
 * rendered to a real PDF (`elementToPdf` → `printPdfBlob`, the complications
 * report's path) so nothing else on screen — a snackbar, the app chrome — can
 * reach the paper. Saved figures only: a half-typed box is not yet part of the
 * record.
 *
 * Under the practice's default letterhead: a count sheet is a controlled-substance
 * record that leaves the building signed, and a page carrying no practice
 * identity is the one a pharmacy board asks about. No letterhead configured
 * yet gives the bare sheet this printed before — a missing letterhead must
 * not mean a missing count sheet.
 */
export default function CountSheetPrintSheet({
  countDate,
  rows,
  verification,
  onDone,
}: {
  countDate: string;
  rows: CountSheetRow[];
  verification: CountVerification;
  /** `false` means the PDF could not be produced; the page says so. */
  onDone: (ok: boolean) => void;
}) {
  const { config, isLoading: loadingConfig } = useDefaultPrintConfiguration();
  const logoPath = config?.logoUrl && config.layout !== 'text_only'
    ? versionedPath(getSettingsPracticePrintConfigurationsLogoRetrieveUrl(config.id), config.logoUrl)
    : null;
  const { url: logoUrl, error: logoError } = useObjectUrl(logoPath);
  const sheetRef = useRef<HTMLDivElement>(null);
  const ready = !loadingConfig && (!logoPath || Boolean(logoUrl) || Boolean(logoError));
  const margin = marginInchesOf(config);

  const footer = footerOf(config);

  /* One full page tall, so the signatures sit at its foot rather than under
   * the last row. `elementToPdf` reserves the top/bottom margin and footer band
   * per page; this is what is left. */
  const sheet = PAPER_INCHES[config?.paperSize ?? 'letter'];
  const portrait = (config?.orientation ?? 'portrait') === 'portrait';
  const pageWidthIn = portrait ? sheet.width : sheet.height;
  const pageHeightIn = portrait ? sheet.height : sheet.width;
  // ponytail: a sheet longer than one page gets its signatures after the last
  // row, not pinned to that page's foot — canvas slicing cannot target a page.
  const contentHeightIn = pageHeightIn - margin * 2 - footerBandHeightIn(footer) - 0.05;

  useEffect(() => {
    if (!ready) return;
    // A beat for the logo image and fonts to paint before the capture.
    const timer = window.setTimeout(async () => {
      if (!sheetRef.current) return onDone(false);
      try {
        const blob = await elementToPdf(sheetRef.current, {
          paperSize: config?.paperSize ?? 'letter',
          orientation: config?.orientation ?? 'portrait',
          verticalMarginIn: margin,
          footer,
        });
        printPdfBlob(blob);
        onDone(true);
      } catch {
        onDone(false);
      }
    }, 500);
    return () => window.clearTimeout(timer);
    // Once, when ready — re-running on a new `onDone` would print twice.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  const confirmed = rows.filter((row) => row.lockedAt !== null).length;
  const off = rows.filter((row) => row.discrepancy !== null && row.discrepancy !== 0).length;

  const summary: [string, number, boolean][] = [
    ['Medications', rows.length, false],
    ['Confirmed', confirmed, false],
    ['Discrepancies', off, off > 0],
  ];

  return (
    <Box
      ref={sheetRef}
      sx={{
        width: `${pageWidthIn}in`,
        minHeight: `${contentHeightIn}in`,
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        px: `${margin}in`,
        backgroundColor: palette.solid.white,
        color: palette.neutral['80'],
      }}
    >
      <PracticePrintHeader config={config} logoSrc={logoUrl} />

      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          gap: 2,
          borderBottom: `2px solid ${palette.neutral['80']}`,
          pb: 1,
          mb: 1.5,
        }}
      >
        <Box>
          <Typography component="h1" sx={{ fontSize: 18, fontWeight: 700, lineHeight: 1.2 }}>
            Controlled Substance Count Sheet
          </Typography>
          <Typography sx={{ fontSize: 11.5, mt: 0.5, color: palette.neutral['60'] }}>
            Count date: {dayjs(countDate).format(`dddd, ${DATE_FORMAT}`)}
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          {summary.map(([label, value, alert]) => (
            <Box
              key={label}
              sx={{
                minWidth: 72,
                textAlign: 'center',
                border: `1px solid ${alert ? palette.negative.main : palette.neutral['20']}`,
                borderRadius: '4px',
                px: 1,
                py: 0.5,
              }}
            >
              <Box sx={{ fontSize: 15, fontWeight: 700, ...(alert && OFF_SX) }}>{value}</Box>
              <Box sx={{ fontSize: 9, textTransform: 'uppercase', color: palette.neutral['60'] }}>{label}</Box>
            </Box>
          ))}
        </Box>
      </Box>

      {rows.length === 0 ? (
        <Typography sx={{ fontSize: 12 }}>No medications on this sheet.</Typography>
      ) : (
        <Box
          component="table"
          sx={{
            ...printTableSx,
            fontSize: 10,
            '& th': { fontWeight: 700, fontSize: 9.5, backgroundColor: palette.neutral['05'], verticalAlign: 'bottom' },
            '& th, & td': { border: `1px solid ${palette.neutral['20']}`, padding: '5px 6px' },
            '& tbody tr:nth-of-type(even) td': { backgroundColor: palette.neutral['05'] },
            '& .off': OFF_SX,
          }}
        >
          <thead>
            <tr>
              {PRINT_COLUMNS.map((column) => (
                <th key={column.header} className={column.num ? 'num' : undefined}>
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.medicationId}>
                {PRINT_COLUMNS.map((column) => {
                  const value = column.value(row) ?? EMPTY;
                  const isOff = column.header === 'Discrepancy' && value !== 0 && value !== EMPTY;
                  return (
                    <td key={column.header} className={[column.num && 'num', isOff && 'off'].filter(Boolean).join(' ')}>
                      {isOff && Number(value) > 0 ? `+${value}` : value}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </Box>
      )}

      {/* `mt: auto` drops this to the foot of the page. */}
      <Box sx={{ mt: 'auto', pt: 3 }}>
        <Box sx={{ display: 'flex', gap: 2 }}>
          <SignatureBlock
            title="Start of day count"
            nurse1={verification.startNurse1}
            nurse2={verification.startNurse2}
            at={verification.startConfirmedAt}
          />
          <SignatureBlock
            title="End of day count"
            nurse1={verification.endNurse1}
            nurse2={verification.endNurse2}
            at={verification.endConfirmedAt}
          />
        </Box>
        <Typography sx={{ fontSize: 9.5, mt: 1, color: palette.neutral['60'] }}>
          {verification.lockedAt
            ? `Sheet confirmed and locked${verification.lockedBy ? ` by ${verification.lockedBy}` : ''} on ${formatDateTime(verification.lockedAt)}.`
            : 'Sheet not yet confirmed.'}
        </Typography>
      </Box>
    </Box>
  );
}
