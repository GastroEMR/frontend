import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Box, Typography } from '@mui/material';
import { useObjectUrl, versionedPath } from '../../../hooks/use-object-url';
import { getSettingsPracticePrintConfigurationsLogoRetrieveUrl } from '../../../sdk/settings-practice-print-configurations';
import { formatDate } from '../../../lib/formatters';
import type { EncounterDetail } from '../../../sdk/schemas';
import { palette } from '../../../theme/palette';
import { ChartPrintLetterhead, PrintLetterhead, marginInchesOf } from '../../patients';
import { formatSignedAt, signerLabel } from '../data/format';
import { printLabelSx } from './styles';
import { footerOf, useDefaultPrintConfiguration } from '../../settings';

const printBorder = `1px solid ${palette.neutral['10']}`;

/** The printout's title and the patient box every encounter PDF opens with. */
export function PrintHeader({ title, encounter }: { title: string; encounter: EncounterDetail }) {
  const { patient } = encounter;
  const facts: [string, string][] = [
    ['Patient', patient.name], ['MRN', String(patient.mrn ?? '—')], ['Date of birth', formatDate(patient.date_of_birth)],
    ['Procedure', encounter.procedure_name || 'Procedure'], ['Provider', encounter.provider.name], ['Date', formatDate(encounter.start_datetime)],
  ];
  return (
    <>
      <Typography component="h1" sx={{ fontSize: 20, fontWeight: 700, mb: 1.5 }}>{title}</Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 1.25, p: 1.5, mb: 2.5, border: printBorder, borderRadius: '8px', backgroundColor: palette.neutral['05'] }}>
        {facts.map(([label, value]) => (
          <Box key={label}>
            <Typography sx={printLabelSx}>{label}</Typography>
            <Typography sx={{ fontSize: 12, fontWeight: 600 }}>{value}</Typography>
          </Box>
        ))}
      </Box>
    </>
  );
}

/**
 * A signature on paper: the drawn mark (fetched behind auth — the sheet waits for it) or the typed name in script,
 * over a rule, then who and when in the screen's own words.
 */
export function PrintSignature({ heading, name, role, at, imagePath, signedBy }: { heading: string; name: string; role?: string | null; at?: string | null; imagePath?: string | null; signedBy?: string }) {
  const { url, error } = useObjectUrl(imagePath ?? null);
  const pending = Boolean(imagePath) && !url && !error;
  return (
    <Box data-pending={pending ? '' : undefined} sx={{ breakInside: 'avoid' }}>
      {url ? <Box component="img" src={url} alt={heading} sx={{ maxHeight: 60, maxWidth: 240, objectFit: 'contain', display: 'block' }} />
        : <Typography sx={{ fontSize: 14, fontStyle: 'italic', mb: 0.5 }}>{name}</Typography>}
      <Typography sx={{ ...printLabelSx, borderTop: `1px solid ${palette.text.primary}`, pt: 0.5 }}>{heading}</Typography>
      <Typography sx={{ fontSize: 11 }}>{[signerLabel(name, role), formatSignedAt(at)].filter(Boolean).join(' · ')}</Typography>
      {signedBy && <Typography sx={{ fontSize: 11, fontWeight: 600 }}>{signedBy}</Typography>}
    </Box>
  );
}

/** One bordered section card with a shaded heading; `flush` drops the body padding for an edge-to-edge table. */
export function PrintSection({ title, children, flush = false, pending = false }: { title: string; children: ReactNode; flush?: boolean; pending?: boolean }) {
  return (
    // No `overflow: hidden`: the PDF is a fixed-width snapshot, so anything clipped here is lost from the page for good.
    <Box component="section" data-pending={pending ? '' : undefined} sx={{ mb: 1.75, border: printBorder, borderRadius: '8px', breakInside: 'avoid' }}>
      <Typography component="h2" sx={{ fontSize: 12.5, fontWeight: 700, px: 1.5, py: 0.75, backgroundColor: palette.neutral['05'], borderBottom: printBorder, borderRadius: '8px 8px 0 0' }}>{title}</Typography>
      <Box sx={flush ? undefined : { px: 1.5, py: 1 }}>{children}</Box>
    </Box>
  );
}

/**
 * Any encounter printout as a PDF on the practice's own letterhead — the same
 * default print configuration (template, paper size, margins, footer) the
 * check-in record and the interview form print with. Mounted for one job: it
 * waits for the letterhead logo and any `[data-pending]` image, rasterises
 * once, hands back the blob and is unmounted.
 */
export default function PrintSheet({ children, onDone }: { children: ReactNode; onDone: (pdf: Blob | null) => void }) {
  const { config, isLoading } = useDefaultPrintConfiguration();
  const logoPath = config?.logoUrl && config.layout !== 'text_only'
    ? versionedPath(getSettingsPracticePrintConfigurationsLogoRetrieveUrl(config.id), config.logoUrl)
    : null;
  const { url: logoUrl, error: logoError } = useObjectUrl(logoPath);
  const ready = !isLoading && (!logoPath || !!logoUrl || !!logoError);
  const sheetRef = useRef<HTMLDivElement>(null);
  const margin = marginInchesOf(config);
  const footer = footerOf(config);

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    void (async () => {
      const sheet = sheetRef.current;
      if (!sheet) return;
      try {
        for (let waited = 0; sheet.querySelector('[data-pending]') && waited < 5000; waited += 100) {
          await new Promise((r) => setTimeout(r, 100));
        }
        // The PDF toolkit (jsPDF + html2canvas) loads on the first print, not with the encounter screen.
        const { elementToPdf } = await import('../../../lib/print-to-pdf');
        const pdf = await elementToPdf(sheet, {
          paperSize: config?.paperSize ?? 'letter',
          orientation: config?.orientation ?? 'portrait',
          verticalMarginIn: margin,
          footer,
        });
        if (!cancelled) onDone(pdf);
      } catch {
        if (!cancelled) onDone(null);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one capture per mount, once the letterhead is ready
  }, [ready]);

  return createPortal(
    // Off-screen, not `display: none` — html2canvas measures real layout.
    <Box aria-hidden sx={{ position: 'fixed', left: '-10000px', top: 0, width: config?.orientation === 'landscape' ? '11in' : '8.5in' }}>
      <Box ref={sheetRef} sx={{ px: `${margin}in`, backgroundColor: palette.solid.white, color: palette.text.primary, fontSize: 12, overflowWrap: 'anywhere' }}>
        {/* No default print configuration yet: the practice profile's band, as the chart prints do — never a sheet with no practice on it. */}
        {config ? <PrintLetterhead config={config} logoSrc={logoUrl} /> : <ChartPrintLetterhead onScreen />}
        {children}
      </Box>
    </Box>,
    document.body,
  );
}
