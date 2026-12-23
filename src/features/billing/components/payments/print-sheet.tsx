import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Box, Typography } from '@mui/material';
import { useObjectUrl, versionedPath } from '../../../../hooks/use-object-url';
import { downloadBlob, viewPdf } from '../../../../lib/download';
import { elementToPdf, PAPER_INCHES, printPdfBlob } from '../../../../lib/print-to-pdf';
import { getSettingsPracticePrintConfigurationsLogoRetrieveUrl } from '../../../../sdk/settings-practice-print-configurations';
import { palette } from '../../../../theme/palette';
import { footerOf, marginInchesOf, PracticePrintHeader, useDefaultPrintConfiguration, type PrintConfiguration } from '../../../settings';
import {
  sheetCaptionSx, sheetDetailColumnSx, sheetDetailsSx, sheetHeadingSx, sheetSummaryCellSx, sheetSummarySx,
  sheetThanksSx, sheetTotalLineSx,
} from './print-sheet-styles';

/** `view` opens the PDF in the app's own reader. */
export type SheetAction = 'print' | 'download' | 'view';

/** Where a sheet's letterhead comes from: the practice's print settings in the EHR, the portal's own read for a patient. */
export interface SheetLetterhead {
  config: PrintConfiguration | null | undefined;
  isLoading: boolean;
  /** The logo's API path, or null for none / text-only. */
  logoPath: string | null;
  /** The letterhead band, given the logo's object URL. */
  header: (logoSrc: string | null) => ReactNode;
}

interface SheetProps {
  /** The PDF's title and file name. */
  title: string;
  /** The document's name, centered above the letterhead ("Payment Receipt"). */
  heading: string;
  /** A closing line under the document. */
  thanks?: string;
  action: SheetAction;
  onDone: (ok: boolean) => void;
  /** The document. */
  children?: ReactNode;
  /**
   * Several documents in one PDF, each starting its own page under the same heading and letterhead (a ledger per
   * visit) — given in place of `children`.
   */
  pages?: ReactNode[];
}

/**
 * A billing document (invoice, receipt, statement) as a real PDF, on the
 * practice letterhead — the complications print-sheet path: mounted
 * off-screen (a hidden element has no layout to measure), rasterized once by
 * `elementToPdf`, then handed to the browser's PDF print dialog or saved.
 * Mount it only once the data is in; it captures on its own and calls
 * `onDone(false)` when the PDF could not be made.
 */
export function PrintSheetFrame({ letterhead, title, heading, thanks, action, onDone, children, pages }: SheetProps & { letterhead: SheetLetterhead }) {
  const { config, isLoading, logoPath } = letterhead;
  const { url: logoUrl, error: logoError } = useObjectUrl(logoPath);
  const sheetRef = useRef<HTMLDivElement>(null);
  // A failed letterhead read still prints: the document without a letterhead beats no PDF.
  const ready = !isLoading && (!logoPath || Boolean(logoUrl) || Boolean(logoError));
  const margin = marginInchesOf(config ?? null);

  useEffect(() => {
    if (!ready) return;
    // A beat for the letterhead's logo to paint before the capture.
    const timer = window.setTimeout(async () => {
      if (!sheetRef.current) return onDone(false);
      try {
        const blob = await elementToPdf(sheetRef.current, {
          // Billing paper is always A4 portrait, whatever the practice's print setting says.
          paperSize: 'a4',
          orientation: 'portrait',
          verticalMarginIn: margin,
          footer: footerOf(config ?? null),
          title,
        });
        if (action === 'print') printPdfBlob(blob, title);
        else if (action === 'view') viewPdf(blob, title);
        else downloadBlob(`${title}.pdf`, blob);
        onDone(true);
      } catch {
        onDone(false);
      }
    }, 500);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a one-shot capture; re-running it would print twice.
  }, [ready]);

  return createPortal(
    <Box sx={{ position: 'fixed', left: '-10000px', top: 0, width: `${PAPER_INCHES.a4.width}in`, backgroundColor: palette.solid.white, color: palette.text.primary }}>
      <Box ref={sheetRef} sx={{ px: `${margin}in`, py: 1, backgroundColor: palette.solid.white }}>
        {(pages ?? [children]).map((page, index) => (
          // `data-pdf-page-break`: `elementToPdf` starts a new page here, so each document stands on its own sheet.
          <Box key={index} data-pdf-page-break={index > 0 ? '' : undefined}>
            <Typography component="h1" sx={sheetHeadingSx}>{heading}</Typography>
            {letterhead.header(logoUrl)}
            {page}
            {thanks && <Typography sx={sheetThanksSx}>{thanks}</Typography>}
          </Box>
        ))}
      </Box>
    </Box>,
    document.body,
  );
}

/** The EHR's billing sheet: on the practice's default letterhead. */
export default function PrintSheet(props: SheetProps) {
  const { config, isLoading } = useDefaultPrintConfiguration();
  const logoPath = config?.logoUrl && config.layout !== 'text_only'
    ? versionedPath(getSettingsPracticePrintConfigurationsLogoRetrieveUrl(config.id), config.logoUrl)
    : null;
  return (
    <PrintSheetFrame
      {...props}
      letterhead={{ config, isLoading, logoPath, header: (logoSrc) => <PracticePrintHeader config={config} logoSrc={logoSrc} /> }}
    />
  );
}

type Line = [string, ReactNode];

/** The document's facts in a rounded box, two columns of right-aligned labels and bold values. */
export function SheetDetails({ left, right }: { left: Line[]; right: Line[] }) {
  return (
    <Box sx={sheetDetailsSx}>
      {[left, right].map((lines, i) => (
        <Box key={i} sx={sheetDetailColumnSx}>
          {lines.map(([label, value]) => [
            <span key={`${label}-l`} className="label">{label}</span>,
            <span key={`${label}-v`} className="value">{value}</span>,
          ])}
        </Box>
      ))}
    </Box>
  );
}

/** "Total Payment Applied  $400.00" under a table, right-aligned over a rule. */
export function SheetTotalLine({ label, value }: { label: string; value: string }) {
  return (
    <Box sx={sheetTotalLineSx}>
      <span>{label}</span>
      <span>{value}</span>
    </Box>
  );
}

/** The sheet's last word: the amounts side by side, the last one — the grand total — in bold. */
export function SheetSummary({ items }: { items: [string, string][] }) {
  return (
    <Box sx={sheetSummarySx(items.length)}>
      {items.map(([label, value], i) => (
        <Box key={label} sx={sheetSummaryCellSx(i === items.length - 1)}>
          <span className="label">{label}</span>
          <span className="value">{value}</span>
        </Box>
      ))}
    </Box>
  );
}

export function SheetNote({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Box sx={{ mt: 2, breakInside: 'avoid' }}>
      <Box sx={sheetCaptionSx}>{label}</Box>
      <Box sx={{ fontSize: 11, whiteSpace: 'pre-wrap', color: palette.text.primary }}>{children}</Box>
    </Box>
  );
}
