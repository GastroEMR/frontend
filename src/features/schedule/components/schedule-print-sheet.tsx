import { useEffect, useRef } from 'react';
import { Box, Typography } from '@mui/material';
import { printTableSx } from '../../../components/common';
import { useObjectUrl, versionedPath } from '../../../hooks/use-object-url';
import { downloadBlob } from '../../../lib/download';
import { elementToPdf, PAPER_INCHES, printPdfBlob } from '../../../lib/print-to-pdf';
import { getSettingsPracticePrintConfigurationsLogoRetrieveUrl } from '../../../sdk/settings-practice-print-configurations';
import type { AppointmentList } from '../../../sdk/schemas';
import { palette } from '../../../theme/palette';
import {
  footerOf,
  marginInchesOf,
  PracticePrintHeader,
  useDefaultPrintConfiguration,
} from '../../settings';
import { CARE_TYPES } from '../constants/care-types';
import { clinicTime } from '../data/clinic-time';
import { DATETIME_FORMAT } from '../../../lib/formatters';

const DASH = '—';
const INK = palette.text.primary;

// Black text on white only: the screen's chips and links carry meaning in
// colour, and a schedule copied on the front desk's printer loses all of it.
const tableSx = {
  ...printTableSx,
  color: INK,
  '& th, & td': {
    border: 'none',
    borderBottom: `1px solid ${palette.neutral['20']}`,
    padding: '5px 6px',
    textAlign: 'left',
    verticalAlign: 'top',
  },
  '& th': { fontWeight: 600, backgroundColor: palette.solid.white, borderBottomColor: INK },
};

const subSx = { fontSize: 9, color: INK };

interface Props {
  rows: AppointmentList[];
  /** Every page of the period has loaded. */
  rowsReady: boolean;
  rowsFailed: boolean;
  total: number;
  /** "Appointment schedule · List · week view" */
  viewLabel: string;
  /** "3 – 9 Aug 2026" */
  periodTitle: string;
  filtersLabel: string;
  /** The PDF's title — what the browser offers as the file name on Save as PDF. */
  fileTitle: string;
  /** Phones and tablets: save the PDF as a file instead of opening the browser's print preview. */
  download?: boolean;
  /** `false` means the PDF could not be produced; the page says so. */
  onDone: (ok: boolean) => void;
}

/**
 * The printed schedule, as a real PDF — the complications print sheet's path:
 * the default print configuration's letterhead (none when no default is set),
 * rasterized by `elementToPdf` at the template's paper size and margins.
 * The page mounts it off-screen; it captures once every row of the period has loaded.
 */
export default function SchedulePrintSheet({
  rows, rowsReady, rowsFailed, total, viewLabel, periodTitle, filtersLabel, fileTitle, download = false, onDone,
}: Props) {
  const { config, isLoading: loadingConfig } = useDefaultPrintConfiguration();
  const logoPath = config?.logoUrl && config.layout !== 'text_only'
    ? versionedPath(getSettingsPracticePrintConfigurationsLogoRetrieveUrl(config.id), config.logoUrl)
    : null;
  const { url: logoUrl, error: logoError } = useObjectUrl(logoPath);
  const sheetRef = useRef<HTMLDivElement>(null);

  const ready = rowsReady && !loadingConfig && (!logoPath || Boolean(logoUrl) || Boolean(logoError));

  useEffect(() => {
    if (rowsFailed) return onDone(false);
    if (!ready) return;
    // A beat for the letterhead's logo to paint before this is rasterized.
    const timer = window.setTimeout(async () => {
      if (!sheetRef.current) return onDone(false);
      try {
        const blob = await elementToPdf(sheetRef.current, {
          paperSize: config?.paperSize ?? 'letter',
          orientation: config?.orientation ?? 'portrait',
          // The settings preview sets the letterhead 0.8 × the margin from the
          // edge (`PrintSheetPreview`); the full margin printed it visibly lower.
          verticalMarginIn: marginInchesOf(config) * 0.8,
          footer: footerOf(config),
          title: fileTitle,
        });
        if (download) downloadBlob(`${fileTitle}.pdf`, blob);
        else printPdfBlob(blob, fileTitle);
        onDone(true);
      } catch {
        onDone(false);
      }
    }, 500);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a one-shot capture; re-running it on every render would reprint.
  }, [ready, rowsFailed]);

  const margin = marginInchesOf(config);
  const paper = PAPER_INCHES[config?.paperSize ?? 'letter'];
  const pageWidthIn = config?.orientation === 'landscape' ? paper.height : paper.width;

  return (
    // The paper's real width, not a max: off-screen the box shrinks to its
    // content, and a narrower capture is scaled up to the page — every line
    // and the letterhead band printed larger and lower than the template says.
    <Box sx={{ width: `${pageWidthIn}in`, backgroundColor: palette.solid.white, color: INK }}>
      <Box ref={sheetRef} sx={{ px: `${margin}in`, backgroundColor: palette.solid.white }}>
        <PracticePrintHeader config={config} logoSrc={logoUrl} />

        <Box sx={{ borderBottom: `1px solid ${INK}`, pb: 1.5, mb: 1 }}>
          <Typography sx={{ fontSize: 10, mb: 1 }}>{viewLabel}</Typography>
          <Typography sx={{ fontSize: 12 }}>
            <Box component="strong" sx={{ fontWeight: 700, mr: 1 }}>{periodTitle}</Box>
            {total} appointment{total === 1 ? '' : 's'}
          </Typography>
          <Typography sx={{ fontSize: 10, mt: 0.5 }}>{filtersLabel}</Typography>
        </Box>

        <Box component="table" sx={tableSx}>
          <thead>
            <tr>
              <th>Time</th>
              <th>Patient</th>
              <th>Provider</th>
              <th>Appointment Type</th>
              <th>Location</th>
              <th>Status</th>
              <th>Care Type</th>
              <th>Mode</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr><td colSpan={8}>No appointments in this period.</td></tr>
            ) : (
              rows.map((a) => {
                const start = clinicTime(a.start_datetime, a.timezone);
                const end = clinicTime(a.end_datetime, a.timezone);
                return (
                  <tr key={a.uuid}>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {start.format(`ddd, ${DATETIME_FORMAT}`)}
                      <Box sx={subSx}>{a.duration_minutes} min · ends {end.format('h:mm A')}</Box>
                    </td>
                    <td>{a.patient?.name ?? DASH}</td>
                    <td>
                      {a.provider?.name ?? DASH}
                      {a.provider?.specialty && <Box sx={subSx}>{a.provider.specialty}</Box>}
                    </td>
                    <td>{a.appointment_type?.name ?? DASH}</td>
                    <td>{a.location?.name ?? DASH}</td>
                    <td>{a.status?.name ?? DASH}</td>
                    <td>{CARE_TYPES[a.care_type]?.label ?? DASH}</td>
                    {/* The Schedule list's wording (KAN-1966). */}
                    <td style={{ whiteSpace: 'nowrap' }}>{a.visit_mode === 'telehealth' ? 'Telehealth' : 'In person'}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </Box>
      </Box>
    </Box>
  );
}
