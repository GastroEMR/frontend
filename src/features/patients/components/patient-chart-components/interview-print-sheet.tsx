import { useEffect, useRef } from 'react';
import { Box, Typography } from '@mui/material';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CardSkeleton } from '../../../../components/common';
import { formatDate } from '../../../../lib/formatters';
import { useObjectUrl, versionedPath } from '../../../../hooks/use-object-url';
import { elementToPdf, printPdfBlob } from '../../../../lib/print-to-pdf';
import {
  InterviewForm,
  interviewAnswersSchema,
  parseAnswers,
  type InterviewAnswers,
} from '../../../../lib/patient-interview';
import { getPatientsInterviewSignatureRetrieveUrl } from '../../../../sdk/patients';
import { getSettingsPracticePrintConfigurationsLogoRetrieveUrl } from '../../../../sdk/settings-practice-print-configurations';
import {
  FOOTER_FIELD_OPTIONS,
  FOOTER_FIELD_SAMPLES,
  marginInchesOf,
  PracticePrintHeader,
  useDefaultPrintConfiguration,
} from '../../../settings';
import { palette } from '../../../../theme/palette';
import { usePatientChart } from '../../hooks/use-patient-chart';
import { subjectOf, usePatientInterview } from '../../hooks/use-patient-interview';


/**
 * The interview form as a sheet of paper, and the pipeline that turns it
 * into a PDF and hands that to the browser's own print dialog.
 *
 * Mounts EITHER on-screen, at `/patients/:uuid/interview/print` (a page for
 * someone who lands on the URL directly), OR invisibly — the Forms table's
 * Print action renders this off-screen (see `patient-forms-module.tsx`) so
 * printing is one click that ends at the system print dialog, never a page
 * the desk has to navigate away from and back.
 *
 * PRINTS A REAL PDF, not `window.print()` on this markup. This component IS
 * the source `elementToPdf` rasterizes — the practice's own letterhead
 * template (Settings → Practice → Print, whichever is marked default) top
 * and bottom, the same sections the portal renders between them, every
 * control shown with its state, sized to that template's paper size and
 * margins. Handing the browser a finished PDF rather than the live page
 * means its own PDF viewer prints it — no injected header/footer, no page
 * breaks guessed from the viewport. Filled when the chart has a
 * submission, blank when it does not — the copy a walk-in fills at the desk.
 */
export default function InterviewPrintSheet({
  uuid,
  onDone,
}: {
  uuid: string;
  /**
   * Fires once printing has been handed to the browser (`true`) or the PDF
   * could not be built (`false`) — the caller's cue to unmount this and,
   * on failure, say so: an error toast rendered by this component would
   * vanish the moment the caller unmounts it on that same signal.
   */
  onDone?: (ok: boolean) => void;
}) {
  const { patient, isLoading: loadingPatient } = usePatientChart(uuid);
  const { interview, isLoading: loadingInterview } = usePatientInterview(uuid);
  const { config, isLoading: loadingConfig } = useDefaultPrintConfiguration();

  /*
   * The signature is fetched through the API client (it is PHI, never a
   * plain URL), so unlike the letterhead's logo — a real `<img src>` from
   * the first render, which `html2canvas` already waits on — there is no
   * `<img>` element in the DOM at all until this resolves. Rasterizing
   * before it does prints a signature-shaped blank: read here, and held
   * out of `ready`, so the capture waits for the actual bytes rather than
   * a fixed pause that a slower fetch can outrun.
   */
  const signaturePath = interview?.has_signature
    ? versionedPath(getPatientsInterviewSignatureRetrieveUrl(uuid), interview.signed_at)
    : null;
  const { url: signatureUrl, error: signatureError } = useObjectUrl(signaturePath);
  // The letterhead's logo comes the same way, so it is waited for the same way.
  const logoPath = config?.logoUrl && config.layout !== 'text_only'
    ? versionedPath(getSettingsPracticePrintConfigurationsLogoRetrieveUrl(config.id), config.logoUrl)
    : null;
  const { url: logoUrl, error: logoError } = useObjectUrl(logoPath);

  const ready =
    !loadingPatient &&
    !loadingInterview &&
    !loadingConfig &&
    patient &&
    (!interview?.has_signature || !!signatureUrl || !!signatureError) &&
    (!logoPath || !!logoUrl || !!logoError);

  const sheetRef = useRef<HTMLDivElement>(null);

  const { control, reset } = useForm<InterviewAnswers>({
    resolver: zodResolver(interviewAnswersSchema) as unknown as Resolver<InterviewAnswers>,
    defaultValues: parseAnswers(undefined),
  });
  useEffect(() => {
    reset(parseAnswers(interview?.answers));
  }, [interview, reset]);

  // The template's footer fields, minus the page-number sample string —
  // that one is drawn per page from the real page count `elementToPdf`
  // produces, not the static "Page 1 of 1" placeholder the settings preview
  // uses to show what the field looks like.
  const footerLines = config
    ? FOOTER_FIELD_OPTIONS.filter((option) => config.footerFields.includes(option.value) && option.value !== 'pageNumber').map(
        (option) => FOOTER_FIELD_SAMPLES[option.value],
      )
    : [];
  const showPageNumber = !!config?.footerFields.includes('pageNumber');

  const print = async () => {
    if (!sheetRef.current) return;
    try {
      const blob = await elementToPdf(sheetRef.current, {
        paperSize: config?.paperSize ?? 'letter',
        orientation: config?.orientation ?? 'portrait',
        // Reserved on every page, not just the first and last — see
        // `elementToPdf`'s own note on why this can't come from the
        // element's padding the way the left/right margin does.
        verticalMarginIn: marginInchesOf(config),
        // Drawn per page by `elementToPdf` itself — a footer living in this
        // component's own DOM is one element in one continuous canvas, so it
        // would only ever land on whichever page that canvas happened to end
        // on, not every page.
        footer: footerLines.length || showPageNumber ? { lines: footerLines, showPageNumber } : undefined,
      });
      printPdfBlob(blob);
      onDone?.(true);
    } catch {
      onDone?.(false);
    }
  };

  useEffect(() => {
    if (!ready) return;
    // A beat for the letterhead's logo (and, on the portal-facing route, the
    // whole layout) to finish loading before this is rasterized — a slower
    // image fetch would otherwise print a blank corner.
    const timer = window.setTimeout(() => void print(), 500);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- print is stable enough for a one-shot timer; re-running it on every render would reprint.
  }, [ready]);

  if (!ready) return <Box sx={{ p: 3 }}><CardSkeleton fields={6} /></Box>;

  const signed = interview?.status === 'SUBMITTED' || interview?.status === 'REVIEWED';
  const margin = marginInchesOf(config);

  return (
    <Box sx={{ maxWidth: '8.5in', backgroundColor: palette.solid.white, color: palette.text.primary }}>
      {/* The rasterized sheet: the real left/right margin as padding, so
          what `elementToPdf` captures already sits where the paper puts it
          — horizontally. Top and bottom are NOT padding here: this element
          is one tall image later sliced into pages, and padding on it only
          bookends the very first and very last pixel row, not every page
          that image gets cut into. `elementToPdf`'s own `verticalMarginIn`
          reserves that margin per page instead. */}
      <Box
        ref={sheetRef}
        sx={{
          px: `${margin}in`,
          backgroundColor: palette.solid.white,
          '& section': { breakInside: 'avoid' },
          // Every control is disabled on this sheet (nothing is edited on
          // paper), and "disabled" everywhere else in the app means faded —
          // which on a document that is captured exactly as it looks means
          // unreadable. Full ink, plain boxes, always: this sheet is never
          // shown as an editable form, only as the page that is about to
          // become a PDF.
          // A radio's dot and a checkbox's tick draw their SELECTED state as
          // `opacity: checked ? 1 : 0` — forcing opacity on everything would
          // paint every option's mark, checked or not, and erase the one
          // signal that says which answer was picked. Excluded here, fixed
          // up properly at the component level for disabled+checked colour.
          '& *:not([role="radio"] > *):not([role="checkbox"] > svg)': {
            opacity: '1 !important',
            WebkitTextFillColor: 'inherit',
          },
          // The input/date-picker box chrome (border, background, padding) is
          // a screen affordance — "here is where to type." Nothing on this
          // sheet is typed into; the value is just read, so it prints as
          // plain text, not a bordered field with the box drawn around a
          // blank one. `:has()` finds each field's own wrapping box without
          // needing to touch the shared input components themselves — this
          // stylesheet is the only place that ever sees it.
          '& div:has(> input), & div:has(> textarea), & .MuiPickersInputBase-root, & .MuiOutlinedInput-root': {
            border: 'none !important',
            backgroundColor: 'transparent !important',
            boxShadow: 'none !important',
            padding: '0 !important',
            minHeight: 'auto !important',
          },
          '& input, & textarea': {
            backgroundColor: 'transparent !important',
            color: `${palette.text.primary} !important`,
            fontSize: '13.5px !important',
          },
          '& textarea': { border: `1px solid ${palette.neutral['20']} !important`, padding: '6px 8px !important' },
          // The calendar icon and its adornment slot: a picker affordance
          // with nothing left to pick on a sheet nobody clicks into.
          '& .MuiInputAdornment-root, & .MuiPickersInputBase-root svg': { display: 'none !important' },
          '& [aria-disabled="true"], & .Mui-disabled': { color: `${palette.text.primary} !important` },
          // The option grid's own gap and every radio/checkbox row's height
          // — the screen spaces these for a comfortable tap target, paper
          // just needs the marks legible and close together.
          '& [role="radiogroup"] > div:first-of-type, & [role="group"] > div:first-of-type': {
            columnGap: '10px !important',
            rowGap: '2px !important',
          },
          '& label': { paddingTop: '1px !important', paddingBottom: '1px !important' },
          '& [role="radio"], & [role="checkbox"]': { width: '13px !important', height: '13px !important', minWidth: '13px !important' },
          '& [role="radio"] > *': { width: '5px !important', height: '5px !important' },
          '& [role="checkbox"] svg': { width: '9px !important', height: '9px !important' },
        }}
      >
        <PracticePrintHeader config={config} logoSrc={logoUrl} />

        <Typography component="h1" sx={{ fontSize: 24, fontWeight: 700, mb: 2 }}>
          Patient Interview Form
        </Typography>

        <InterviewForm
          control={control}
          subject={subjectOf(patient)}
          mode="print"
          footer={
            <Box component="section" sx={{ pt: 2, borderTop: `2px solid ${palette.text.primary}` }}>
              <Typography sx={{ fontSize: 17, fontWeight: 700, mb: 3 }}>Signature</Typography>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr)', gap: 4, alignItems: 'end' }}>
                <Box>
                  <Box sx={{ height: 72, display: 'flex', alignItems: 'flex-end' }}>
                    {signatureUrl && (
                      <Box component="img" src={signatureUrl} alt="Signature" sx={{ maxHeight: 72, maxWidth: '100%' }} />
                    )}
                  </Box>
                  <Box sx={{ borderTop: `1px solid ${palette.text.primary}`, pt: 0.5, fontSize: 12 }}>
                    Signature{signed && interview?.signed_name ? ` — ${interview.signed_name}` : ''}
                    {interview?.entered_from_paper ? ' (entered from paper)' : ''}
                  </Box>
                </Box>
                <Box>
                  <Box sx={{ height: 72, display: 'flex', alignItems: 'flex-end', fontSize: 14 }}>
                    {signed ? formatDate(interview?.signed_at ?? interview?.submitted_at) : ''}
                  </Box>
                  <Box sx={{ borderTop: `1px solid ${palette.text.primary}`, pt: 0.5, fontSize: 12 }}>Date</Box>
                </Box>
              </Box>
            </Box>
          }
        />
      </Box>
    </Box>
  );
}
