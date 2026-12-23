import { useEffect, useRef } from 'react';
import dayjs from '../../../../lib/dayjs';
import { Box, Typography } from '@mui/material';
import { useObjectUrl, versionedPath } from '../../../../hooks/use-object-url';
import { downloadBlob } from '../../../../lib/download';
import { elementToPdf, printPdfBlob } from '../../../../lib/print-to-pdf';
import {
  getPatientPortalAppointmentsLetterheadLogoRetrieveUrl,
  usePatientPortalAppointmentsLetterheadRetrieve,
} from '../../../../sdk/patient-portal-appointments';
import { palette } from '../../../../theme/palette';
import { footerOf, fromApiPrintConfiguration, LetterheadBand, marginInchesOf } from '../../../settings';
import type { BandCell, SummaryCard } from '../utils/visit-summary';
import VisitSummaryBody from './visit-summary-body';
import { DATE_FORMAT } from '../../../../lib/formatters';

interface Props {
  details: BandCell[];
  cards: SummaryCard[];
  phone: string;
  patient: { name: string; dob?: string; mrn?: string } | undefined;
  startDatetime: string;
  mode: 'print' | 'download';
  /** `false` when the PDF could not be made; the page says so. */
  onDone: (ok: boolean) => void;
}

/**
 * The printed Visit Summary: the practice's default letterhead (Settings → Practice → Print, as the
 * practice's own printouts use it) over the summary, at the letterhead's real paper size, margins and
 * footer. Rendered off-screen at the paper's width — capturing the on-screen page shrank a 1600px wide
 * window onto one Letter page. Same path as the practice's reports: `elementToPdf`, then the browser's
 * own PDF viewer to print, or a file to save.
 */
export default function VisitSummaryPrintSheet({ details, cards, phone, patient, startDatetime, mode, onDone }: Props) {
  const letterhead = usePatientPortalAppointmentsLetterheadRetrieve({ query: { staleTime: 5 * 60_000 } });
  const data = letterhead.data?.status === 200 ? letterhead.data.data : null;
  const config = data?.config ? fromApiPrintConfiguration(data.config) : null;
  const logoPath = config?.logoUrl && config.layout !== 'text_only'
    ? versionedPath(getPatientPortalAppointmentsLetterheadLogoRetrieveUrl(), config.logoUrl)
    : null;
  const { url: logoUrl, error: logoError } = useObjectUrl(logoPath);
  const sheetRef = useRef<HTMLDivElement>(null);
  // A failed letterhead read still prints: the summary without a letterhead beats no printout.
  const ready = !letterhead.isLoading && (!logoPath || Boolean(logoUrl) || Boolean(logoError));

  useEffect(() => {
    if (!ready) return;
    // A beat for the logo to paint before the sheet is rasterized.
    const timer = window.setTimeout(async () => {
      if (!sheetRef.current) return onDone(false);
      // The report photos load behind auth: wait for them (`data-pending`), a few seconds at most.
      for (let waited = 0; sheetRef.current.querySelector('[data-pending]') && waited < 5000; waited += 100) {
        await new Promise((resolve) => window.setTimeout(resolve, 100));
      }
      try {
        const blob = await elementToPdf(sheetRef.current, {
          paperSize: config?.paperSize ?? 'letter',
          orientation: config?.orientation ?? 'portrait',
          verticalMarginIn: marginInchesOf(config),
          footer: footerOf(config),
          title: 'Visit Summary',
        });
        if (mode === 'download') downloadBlob(`visit-summary-${dayjs(startDatetime).format('YYYY-MM-DD')}.pdf`, blob);
        else printPdfBlob(blob, 'Visit Summary');
        onDone(true);
      } catch {
        onDone(false);
      }
    }, 500);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a one-shot capture; re-running it on every render would reprint.
  }, [ready]);

  const margin = marginInchesOf(config);

  return (
    // The paper's real width (not a max: off-screen a max-width box shrinks to its content).
    <Box sx={{ width: config?.orientation === 'landscape' ? '11in' : '8.5in', backgroundColor: palette.solid.white }}>
      <Box ref={sheetRef} sx={{ px: `${margin}in`, py: 1, display: 'grid', gap: 1.5, backgroundColor: palette.solid.white, color: palette.text.primary }}>
        <LetterheadBand config={config} logoSrc={logoUrl} fieldValues={data?.practice_lines ?? {}} />
        <Box>
          <Typography component="h1" sx={{ fontSize: 20, fontWeight: 700 }}>Visit Summary</Typography>
          {/* Whose sheet this is: a page of instructions with no name on it is a hazard once it leaves the patient's hands. */}
          {patient && (
            <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 3, rowGap: 0.25, mt: 0.5, fontSize: 12.5, color: palette.text.secondary }}>
              <span>Patient: <b>{patient.name}</b></span>
              {patient.dob && <span>Date of birth: <b>{dayjs(patient.dob).format('MM-DD-YYYY')}</b></span>}
              {patient.mrn && <span>MRN: <b>{patient.mrn}</b></span>}
              <span>Printed on: <b>{dayjs().format(DATE_FORMAT)}</b></span>
            </Box>
          )}
        </Box>
        <VisitSummaryBody details={details} cards={cards} phone={phone} print />
      </Box>
    </Box>
  );
}
