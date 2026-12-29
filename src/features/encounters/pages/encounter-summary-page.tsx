import { useRef, useState } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import PrintOutlinedIcon from '@mui/icons-material/PrintOutlined';
import DownloadOutlinedIcon from '@mui/icons-material/DownloadOutlined';
import { useParams } from 'react-router-dom';
import { CardSkeleton, CustomButton, MaterialSymbol } from '../../../components/common';
import { describeApiError } from '../../../lib/api-error';
import { DATETIME_FORMAT } from '../../../lib/formatters';
import { usePatientsRetrieve, usePatientsVitalsList } from '../../../sdk/patients';
import { useSchedulingAppointmentsRetrieve } from '../../../sdk/scheduling-appointments';
import { palette } from '../../../theme/palette';
import { thinScrollbarSx } from '../../../theme/scrollbar';
import { clinicTime } from '../../schedule/data/clinic-time';
import PatientCard from '../components/patient-card';
import VisitNoteDocument from '../components/visit-note/visit-note-document';
import { cardSx } from '../components/styles';
import { signatureBoxSx, signatureMarkSx, signatureMetaSx } from '../components/visit-note/visit-note-styles';
import { toCardPatient } from '../data/card-patient';
import { useGoBack } from '../hooks/use-go-back';
import { useVisitNote } from '../hooks/use-visit-note';
import { useVisitCoding } from '../hooks/use-visit-coding';
import { visitFacts } from '../data/visit-facts';
import { formatSignedAt, signerLabel } from '../data/format';
import { footerOf, marginInchesOf, PracticePrintHeader, useDefaultPrintConfiguration } from '../../settings';
import { CustomDialog } from '../../../components/common';
import { elementToPdf, PAPER_INCHES, printPdfBlob } from '../../../lib/print-to-pdf';
import { downloadBlob } from '../../../lib/download';
import { useObjectUrl, versionedPath } from '../../../hooks/use-object-url';
import { getSettingsPracticePrintConfigurationsLogoRetrieveUrl } from '../../../sdk/settings-practice-print-configurations';
import { useSnackbar } from '../../../hooks/use-snackbar';
import {
  documentScrollSx, draftChipSx, footerSx, headerSx, pageSx, panesSx, railCardSx, railSx, railTitleSx, signedChipSx, subtitleSx, titleSx,
} from './encounter-summary-page-styles';
import PermissionGate from '../../auth/components/permission-gate';
import SendNoteDialog from '../components/send-note-dialog';
import { HAS_NOTE_SEND, useNoteSend } from '../hooks/use-note-send';

const DASH = '—';

/**
 * Encounter Summary (design `screens/encounter-summary.html`) — the note as it
 * was filed: the booking it belongs to, every section that was answered, and
 * the signature underneath, on the left, where the chart keeps it.
 *
 * Read-only by construction. It is reached after Sign & Lock, and Save here
 * only closes it back to the encounters worklist — nothing on this screen can
 * change what was signed.
 */
export default function EncounterSummaryPage() {
  const { uuid = '' } = useParams();
  // Back and Close return to wherever the note was opened from.
  const goBack = useGoBack('/schedule/encounters');
  // The sheet the note prints on is the practice's default print configuration,
  // read from Settings — the same letterhead, paper and footer the template
  // builder's own Preview draws, through the same component.
  const [printing, setPrinting] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const { config } = useDefaultPrintConfiguration();
  // The letterhead's logo comes through the API client, so the header needs an
  // object URL rather than a path (same as the complications report).
  const logoPath = config?.logoUrl && config.layout !== 'text_only'
    ? versionedPath(getSettingsPracticePrintConfigurationsLogoRetrieveUrl(config.id), config.logoUrl)
    : null;
  const { url: logoUrl } = useObjectUrl(logoPath);
  const sheetRef = useRef<HTMLDivElement>(null);
  const { showError, showSuccess, snackbar } = useSnackbar();
  // Sending the signed note, or a prescription from the visit: a design on the dummy data.
  const [sending, setSending] = useState(false);
  const noteSend = useNoteSend(uuid);
  const paperSize = config?.paperSize ?? 'letter';
  const orientation = config?.orientation ?? 'portrait';
  const pageWidthIn = orientation === 'portrait' ? PAPER_INCHES[paperSize].width : PAPER_INCHES[paperSize].height;
  const marginIn = marginInchesOf(config);

  // The same path the interview print takes: one sheet, cut into real pages (KAN-1931); one PDF behind Print and Download.
  const renderPdf = async (deliver: (pdf: Blob) => void) => {
    const sheet = sheetRef.current;
    if (!sheet) return;
    setIsPrinting(true);
    try {
      deliver(await elementToPdf(sheet, { paperSize, orientation, verticalMarginIn: marginIn, footer: footerOf(config) }));
    } catch {
      showError('Could not prepare the PDF. Try again.');
    } finally {
      setIsPrinting(false);
    }
  };
  const toPrinter = () => renderPdf(printPdfBlob);
  // Named for the note and the chart it belongs to, so a folder of these still
  // says which visit each one is.
  const toFile = (fileName: string) => renderPdf((pdf) => downloadBlob(fileName, pdf));

  const appointmentQuery = useSchedulingAppointmentsRetrieve(uuid, { query: { enabled: Boolean(uuid) } });
  const appointment = appointmentQuery.data?.data ?? null;
  const patientQuery = usePatientsRetrieve(appointment?.patient.uuid ?? '', { query: { enabled: Boolean(appointment) } });
  const note = useVisitNote(uuid, appointment?.care_type);
  // The visit's Diagnoses (ICD-10) and Procedures CPT live beside the note, not in its answers (KAN-2621).
  const coding = useVisitCoding(uuid);
  // Every vital set taken at the visit, draft or signed, in a Vitals section of its own — whether or not the
  // template has a vitals field, and apart from what that field holds (KAN-2621).
  const visitVitals = usePatientsVitalsList(appointment?.patient.uuid ?? '', { appointment: uuid, page_size: 50 }, {
    query: { enabled: Boolean(appointment) },
  });

  if (appointmentQuery.isPending || note.isLoading) {
    return <Box sx={{ p: 3 }}><CardSkeleton fields={8} /></Box>;
  }
  if (!appointment) {
    return <Typography sx={{ p: 3, color: palette.negative.main }}>{describeApiError(appointmentQuery.error, 'Could not open this visit.')}</Typography>;
  }

  const start = clinicTime(appointment.start_datetime, appointment.timezone);
  const patient = toCardPatient(patientQuery.data?.data ?? null, appointment.patient.name, appointment.patient.mrn);
  const facts = visitFacts(appointment, patientQuery.data?.data ?? null);
  // The paper copy carries the signature the rail shows on screen (KAN-1922).
  const renderDocument = (print: boolean) => (
    <VisitNoteDocument appointment={appointment} template={note.template} values={note.values} facts={facts} print={print} signed={print ? note.signed : null} coding={coding.coding} vitals={visitVitals.data?.data.results} />
  );
  const document = renderDocument(false);

  return (
    <Box sx={pageSx}>
      <Box sx={headerSx}>
        <IconButton aria-label="Back" onClick={goBack} size="small" sx={{ color: palette.text.primary }}>
          <MaterialSymbol name="chevron_left" size={24} />
        </IconButton>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flexWrap: 'wrap' }}>
            <Typography component="h1" sx={titleSx}>Encounter Summary</Typography>
            <Box component="span" sx={note.signed ? signedChipSx : draftChipSx}>{note.signed ? 'Signed' : 'Draft'}</Box>
          </Box>
          <Typography sx={subtitleSx}>
            {note.template.title} · {start.format(DATETIME_FORMAT)} · {appointment.provider.name}
          </Typography>
        </Box>
        {HAS_NOTE_SEND && note.signed ? (
          <CustomButton variant="outline" icon={<MaterialSymbol name="send" size={18} />} onClick={() => setSending(true)}>
            Send{noteSend.sent.length ? ` (${noteSend.sent.length} sent)` : ''}
          </CustomButton>
        ) : null}
        <PermissionGate permission="encounters.print_note">
          <CustomButton variant="outline" icon={<PrintOutlinedIcon sx={{ fontSize: 18 }} />} onClick={() => setPrinting(true)}>
            Print
          </CustomButton>
        </PermissionGate>
      </Box>

      <Box sx={panesSx}>
        <Box sx={{ ...railSx, ...thinScrollbarSx }}>
          {patientQuery.isLoading ? <CardSkeleton fields={5} /> : (
            <Box sx={{ ...cardSx, ...railCardSx }}>
              <PatientCard patient={patient} providerName={appointment.provider.name} />
            </Box>
          )}
          {note.signed && (
            <Box sx={{ ...cardSx, ...railCardSx }}>
              <Typography sx={railTitleSx}>Signatures</Typography>
              <Box sx={signatureBoxSx}>
                <Typography sx={signatureMarkSx}>{note.signed.signed_name}</Typography>
                <Typography sx={{ ...signatureMetaSx, fontWeight: 600, color: palette.text.primary }}>
                  Signed by {signerLabel(note.signed.signed_name, note.signed.signer_role)}
                </Typography>
                <Typography sx={signatureMetaSx}>
                  {/* The words the printout uses, so screen and paper agree (KAN-1922). */}
                  {formatSignedAt(note.signed.signed_at) || DASH}
                </Typography>
              </Box>
            </Box>
          )}
        </Box>

        <Box sx={{ ...cardSx, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          <Box sx={{ ...documentScrollSx, ...thinScrollbarSx }}>
            {document}
            {/* Vitals then Coding close the document; each holds a place while its read is pending. */}
            {visitVitals.isLoading && <CardSkeleton fields={2} />}
            {coding.isLoading && <CardSkeleton fields={2} />}
          </Box>
        </Box>
      </Box>

      <Box sx={footerSx}>
        <Typography sx={{ flex: 1, fontSize: 13, color: palette.text.secondary }}>
          {note.signed ? 'The note is filed and locked.' : 'The note is still a draft.'}
        </Typography>
        {/* Nothing here to save or cancel: the note was filed when it was
            signed, so the only thing left is to leave it. */}
        <CustomButton variant="outline" onClick={goBack}>Close</CustomButton>
      </Box>

      {/* The note on paper: the letterhead the practice configured and the
          note under it, as one sheet the width of the paper. What is shown here
          is exactly what is captured — the preview and the PDF cannot differ. */}
      <CustomDialog title="Print preview" open={printing} onClose={() => setPrinting(false)} width={{ xs: '96vw', md: 860 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <Box
            sx={{
              maxHeight: 'calc(90vh - 180px)', overflow: 'auto', p: { xs: 1, sm: 2 },
              borderRadius: '8px', backgroundColor: palette.neutral['05'],
              // The gutter is the reader's, never the paper's — a visible scrollbar says there is more sheet below.
              ...thinScrollbarSx,
            }}
          >
            {/* The real left/right margin as padding, so the captured image
                already sits where the paper puts it. Top and bottom are
                reserved per page by `elementToPdf` — padding here would only
                bookend the whole canvas, not each page cut out of it. */}
            <Box
              ref={sheetRef}
              sx={{
                width: `${pageWidthIn}in`, maxWidth: '100%', mx: 'auto', px: `${marginIn}in`, py: 1.5,
                backgroundColor: palette.solid.white, color: palette.text.primary,
                '& section': { breakInside: 'avoid' },
              }}
            >
              <PracticePrintHeader config={config} logoSrc={logoUrl} />
              {renderDocument(true)}
            </Box>
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1.5, flexShrink: 0 }}>
            <CustomButton variant="outline" onClick={() => setPrinting(false)}>Close</CustomButton>
            <CustomButton
              variant="outline"
              icon={<DownloadOutlinedIcon sx={{ fontSize: 16 }} />}
              loading={isPrinting}
              onClick={() => toFile(`${note.template?.title ?? 'Visit note'}-${appointment.patient.mrn}.pdf`.replace(/\s+/g, '-'))}
            >
              Download
            </CustomButton>
            <CustomButton
              variant="primary"
              icon={<PrintOutlinedIcon sx={{ fontSize: 16 }} />}
              loading={isPrinting}
              onClick={toPrinter}
            >
              Print
            </CustomButton>
          </Box>
        </Box>
      </CustomDialog>
      {HAS_NOTE_SEND ? (
        <SendNoteDialog
          open={sending}
          noteTitle={note.template.title}
          patient={appointment.patient.name}
          signed={Boolean(note.signed)}
          sent={noteSend.sent}
          onSend={(choice) => { const item = noteSend.send(choice); showSuccess(`Simulated: ${item.label}. Nothing was sent.`); }}
          onClose={() => setSending(false)}
        />
      ) : null}
      {snackbar}
    </Box>
  );
}
