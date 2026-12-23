import { Box, Typography } from '@mui/material';
import { useFormContext, useWatch } from 'react-hook-form';
import { CustomButton } from '../../../../components/common';
import { formatDate, formatPhoneNumber } from '../../../../lib/formatters';
import type { EncounterDetail } from '../../../../sdk/schemas';
import PermissionGate from '../../../auth/components/permission-gate';
import { palette } from '../../../../theme/palette';
import { MSG } from '../../constants/messages';
import { REPORT_PERMISSION } from '../../constants/permissions';
import { defaultReportKind, useProcedureReport, type ReportKind } from '../../hooks/use-procedure-report';
import { anticoagulantResumeText, dischargeSheetOf } from '../../data/spec-values';
import type { DocValues, SpecSection } from '../../types';
import SpecForm from '../spec-form/spec-form';
import type { DocumentFormProps } from '../document-step';
import { helperSx, sectionCardSx, sectionTitleSx } from '../styles';

function ListCard({ title, items, danger }: { title: string; items: string[]; danger?: boolean }) {
  return (
    <Box component="section" sx={{ ...sectionCardSx, mb: 0, ...(danger ? { borderColor: palette.negative['30'], backgroundColor: palette.negative['01'] } : {}) }}>
      <Typography component="h3" sx={{ ...sectionTitleSx, mb: 0.75, ...(danger ? { color: palette.negative['70'], '&::before': { ...sectionTitleSx['&::before'], backgroundColor: palette.negative.main } } : {}) }}>{title}</Typography>
      <Box component="ul" sx={{ m: 0, pl: 2.5, fontSize: 14, lineHeight: 1.7, color: danger ? palette.negative['70'] : palette.text.primary }}>
        {items.map((i) => <li key={i}>{i}</li>)}
      </Box>
    </Box>
  );
}

/**
 * Discharge instructions (design `discharge`): Activity and Diet for the
 * encounter's procedure (EGD or colonoscopy) side by side, the red warning-signs card, this patient's own
 * lines (with "Add impression from report") — the anticoagulant and when to resume it among them (change
 * request #29), with the statement the patient reads — then results and contact. No signature — Save files it.
 */
export default function DischargeSheet({ encounter, onInfo, onSuccess, ...form }: DocumentFormProps & { encounter: EncounterDetail; onInfo: (m: string) => void; onSuccess: (m: string) => void }) {
  const { spec } = form;
  const { control, setValue, getValues } = useFormContext<DocValues>();
  const values = useWatch({ control }) as DocValues;
  const sheet = dischargeSheetOf(spec, encounter);
  const block = spec.anticoagulant_block;
  // The report tab the step opens on — the same cache entry the report form fills.
  const { report } = useProcedureReport(encounter.uuid, (encounter.report_kind as ReportKind | null) ?? defaultReportKind(encounter));
  // One spec per card (SpecForm keys its hide-and-clear pass on the hidden answers, so a fresh object costs nothing).
  const by = (id: string) => ({ ...spec, sections: spec.sections.filter((s) => s.id === id) });
  const only = { additional: by('additional') };
  const resume = block ? anticoagulantResumeText(block, values, formatDate) : null;

  const addImpression = () => {
    const impression = String(report?.impression ?? '').trim();
    if (!impression) { onInfo('The procedure report has no impression yet.'); return; }
    const current = String(getValues('additionalInstructions') ?? '');
    if (current.includes(impression)) { onInfo('The impression is already on the sheet.'); return; }
    setValue('additionalInstructions', current ? `${current}\n\n${impression}` : impression, { shouldDirty: true });
    onSuccess(MSG.added('Impression'));
  };
  const additionalActions = (section: SpecSection) => (section.id === 'additional' && !form.disabled
    ? <PermissionGate permission={REPORT_PERMISSION}><CustomButton variant="outline" size="sm" onClick={addImpression}>Add impression from report</CustomButton></PermissionGate>
    : form.sectionActions(section));

  return (
    <>
      {sheet && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, mb: 1.5 }} aria-label="Discharge instructions preview">
          <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } }}>
            <ListCard title="Activity restrictions" items={sheet.activity} />
            <ListCard title="Diet instructions" items={sheet.diet} />
          </Box>
          <ListCard danger title="Warning signs — call or seek care if:" items={sheet.warnings} />
        </Box>
      )}
      <SpecForm {...form} spec={only.additional} sectionActions={additionalActions} dob={encounter.patient.date_of_birth} />
      {values.anticoagulant === 'yes' && block && (
        <Box sx={{ ...sectionCardSx, backgroundColor: palette.warning['01'], borderColor: palette.warning['02'] }} aria-label="Anticoagulant statement">
          <Typography sx={{ fontSize: 14, fontWeight: 600, color: palette.text.primary }}>{block.title}</Typography>
          <Typography sx={{ fontSize: 14 }}>{block.records.replace('{drug}', String(values.anticoagulantDrug || 'an anticoagulant'))}</Typography>
          {resume
            ? <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{resume}</Typography>
            : <Typography role="alert" sx={{ ...helperSx, color: palette.warning['70'], mt: 0.5 }}>{block.missing}</Typography>}
          <Typography sx={{ ...helperSx, mt: 0.5 }}>{block.contact}</Typography>
        </Box>
      )}
      <Box component="section" sx={sectionCardSx}>
        <Typography component="h3" sx={{ ...sectionTitleSx, mb: 1 }}>Results and contact</Typography>
        {(spec.follow_up ?? []).map((f) => (
          <Typography key={f.term} sx={{ fontSize: 14, mb: 0.5 }}><strong>{f.term}:</strong> {f.text.replace('{phone}', formatPhoneNumber(encounter.practice_phone ?? '') || 'the practice')}</Typography>
        ))}
      </Box>
      {form.signature}
    </>
  );
}
