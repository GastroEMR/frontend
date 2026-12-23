import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Box, Typography } from '@mui/material';
import { signedByLabel } from '../../../../components/common';
import { useObjectUrl, versionedPath } from '../../../../hooks/use-object-url';
import { formatDate } from '../../../../lib/formatters';
import { elementToPdf } from '../../../../lib/print-to-pdf';
import { getSchedulingAppointmentsCheckInConsentsSignatureRetrieveUrl } from '../../../../sdk/scheduling-check-in';
import { getSettingsPracticePrintConfigurationsLogoRetrieveUrl } from '../../../../sdk/settings-practice-print-configurations';
import type { AppointmentConsent, AppointmentDetail, CheckInDocument } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import { PrintLetterhead, marginInchesOf } from '../../../patients';
import { footerOf, useDefaultPrintConfiguration } from '../../../settings';
import type { SignableDocument } from '../../constants/check-in';
import { signedAtLabel } from '../../data/check-in-record';
import ConsentText from './consent-text';

export interface PrintJob {
  documents: readonly CheckInDocument[];
  /** The check-in record's facts, printed as a table above the documents. */
  summary?: [string, string][];
}

/**
 * A check-in document (or the whole record) as a PDF, on the practice's own
 * letterhead — the same template, paper size, margins and footer the interview
 * form prints with. Mounted for one job: it waits for the letterhead logo and
 * every signature image, rasterises once, hands back the blob and is unmounted.
 */
export default function CheckInPrintSheet({
  appointment,
  consents,
  job,
  onDone,
}: {
  appointment: AppointmentDetail;
  consents: readonly AppointmentConsent[];
  job: PrintJob;
  onDone: (pdf: Blob | null) => void;
}) {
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
        // Signature bytes come through the API; each block flags itself until they are in.
        for (let waited = 0; sheet.querySelector('[data-pending]') && waited < 5000; waited += 100) {
          await new Promise((r) => setTimeout(r, 100));
        }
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
    <Box aria-hidden sx={{ position: 'fixed', left: '-10000px', top: 0, width: '8.5in' }}>
      <Box ref={sheetRef} sx={{ px: `${margin}in`, backgroundColor: palette.solid.white, color: palette.text.primary }}>
        <PrintLetterhead config={config} logoSrc={logoUrl} />
        {job.summary && (
          <Box component="section" sx={{ mb: 4, breakInside: 'avoid' }}>
            <Typography component="h1" sx={{ fontSize: 22, fontWeight: 700, mb: 2 }}>Patient Check-in Record</Typography>
            <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <tbody>
                {job.summary.map(([label, value]) => (
                  <tr key={label}>
                    <Box component="td" sx={{ width: '2in', py: 0.75, pr: 2, color: palette.text.secondary, verticalAlign: 'top', borderBottom: `1px solid ${palette.neutral['10']}` }}>{label}</Box>
                    <Box component="td" sx={{ py: 0.75, verticalAlign: 'top', borderBottom: `1px solid ${palette.neutral['10']}` }}>{value}</Box>
                  </tr>
                ))}
              </tbody>
            </Box>
          </Box>
        )}
        {job.documents.map((document) => (
          <DocumentBlock
            key={document.code}
            appointment={appointment}
            document={document}
            consent={consents.find((c) => c.document === document.code)}
          />
        ))}
      </Box>
    </Box>,
    document.body,
  );
}

function DocumentBlock({ appointment, document, consent }: {
  appointment: AppointmentDetail;
  document: CheckInDocument;
  consent?: AppointmentConsent;
}) {
  // A typed signature has no image: the typed name stands on the signature line.
  const path = consent && consent.method !== 'typed'
    ? versionedPath(
        getSchedulingAppointmentsCheckInConsentsSignatureRetrieveUrl(appointment.uuid, document.code as SignableDocument),
        consent.signed_at,
      )
    : null;
  const { url, error } = useObjectUrl(path);
  const line = { borderTop: `1px solid ${palette.text.primary}`, pt: 0.5, fontSize: 12 } as const;

  return (
    <Box component="section" data-pending={path && !url && !error ? '' : undefined} sx={{ mb: 5 }}>
      <Typography component="h1" sx={{ fontSize: 22, fontWeight: 700, mb: 0.5 }}>{document.title}</Typography>
      <Typography sx={{ fontSize: 12, color: palette.text.secondary, mb: 2.5 }}>
        {appointment.patient.name} · MRN {appointment.patient.mrn}
        {appointment.patient.dob ? ` · DOB ${formatDate(appointment.patient.dob)}` : ''}
        {appointment.appointment_type ? ` · ${appointment.appointment_type.name}` : ''} · {appointment.provider.name}
      </Typography>
      <ConsentText paragraphs={document.paragraphs} sx={{ fontSize: 13, lineHeight: 1.65, textAlign: 'justify' }} />

      <Box sx={{ mt: 4, breakInside: 'avoid' }}>
        {consent ? (
          <>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr)', gap: 4, alignItems: 'end' }}>
              <Box>
                <Box sx={{ height: 72, display: 'flex', alignItems: 'flex-end' }}>
                  {consent.method === 'typed'
                    ? <Box sx={{ fontSize: 20, fontStyle: 'italic' }}>{consent.signed_name}</Box>
                    : url && <Box component="img" src={url} alt="Signature" sx={{ maxHeight: 72, maxWidth: '100%' }} />}
                </Box>
                <Box sx={line}>Signature — {consent.signed_name}</Box>
                <Box sx={{ fontSize: 12, fontWeight: 600, mt: 0.5 }}>{signedByLabel(consent.signer_type, consent.signer_relationship)}</Box>
              </Box>
              <Box>
                <Box sx={{ height: 72, display: 'flex', alignItems: 'flex-end', fontSize: 14 }}>{signedAtLabel(consent.signed_at)}</Box>
                <Box sx={line}>Date</Box>
              </Box>
            </Box>
            <Typography sx={{ mt: 1.5, fontSize: 11, color: palette.text.secondary }}>
              Signed electronically{consent.signed_via === 'kiosk' ? ' at the lobby kiosk' : ' at the front desk'} · {document.title} {consent.document_version}
            </Typography>
          </>
        ) : (
          <>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr)', gap: 4 }}>
              <Box sx={{ ...line, mt: 9 }}>Patient signature</Box>
              <Box sx={{ ...line, mt: 9 }}>Date</Box>
            </Box>
            <Typography sx={{ mt: 1.5, fontSize: 12, fontWeight: 700 }}>NOT SIGNED — this is a copy of the document only.</Typography>
          </>
        )}
      </Box>
    </Box>
  );
}
