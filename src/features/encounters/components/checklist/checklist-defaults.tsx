import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import { useFormContext, useWatch } from 'react-hook-form';
import { CardSkeleton, ConfirmationPopUp, CustomButton, CustomDialog } from '../../../../components/common';
import { describeApiError } from '../../../../lib/api-error';
import {
  getEncountersProcedureDefaultsRetrieveQueryKey, useEncountersProcedureDefaultsRetrieve, useEncountersProcedureDefaultsUpdate,
} from '../../../../sdk/encounters';
import { palette } from '../../../../theme/palette';
import PermissionGate from '../../../auth/components/permission-gate';
import { compareDefault, defaultPatch, showValue, type DefaultTag } from '../../data/checklist-default';
import { MSG } from '../../constants/messages';
import { SET_DEFAULT_PERMISSION } from '../../constants/permissions';
import { fieldsOf, isBlank } from '../../data/spec-values';
import type { DocSpec, DocValues } from '../../types';
import { badgeToneSx, sectionCardSx, sectionTitleSx } from '../styles';

const TAG: Record<DefaultTag, { label: string; tone: 'positive' | 'neutral' | 'warning' }> = {
  fills: { label: 'Will fill a blank', tone: 'positive' },
  answered: { label: 'Already the same', tone: 'neutral' },
  differs: { label: 'Differs', tone: 'warning' },
};
const tagSx = (tag: DefaultTag) => badgeToneSx(TAG[tag].tone);
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/**
 * The checklist's practice default, on the step's head row: Set Default saves
 * this sheet's answers as the template every checklist opens from; Use Default
 * fills the blanks and asks before replacing an answer that differs; Preview
 * shows what it would do. The form comes from `DocumentStep`'s `FormProvider`.
 */
export default function ChecklistDefaults({ spec, disabled, onSuccess, onError }: {
  spec: DocSpec; disabled: boolean; onSuccess: (m: string) => void; onError: (m: string) => void;
}) {
  const form = useFormContext<DocValues>();
  const queryClient = useQueryClient();
  const saved = useEncountersProcedureDefaultsRetrieve('checklist');
  const save = useEncountersProcedureDefaultsUpdate();
  const [dialog, setDialog] = useState<'set' | 'preview' | 'overwrite' | null>(null);
  const template = (saved.data?.data.data ?? {}) as DocValues;
  // Watched, so the tags and "Use Default" follow the sheet as it is edited.
  const values = useWatch({ control: form.control }) as DocValues;
  const rows = compareDefault(spec, template, values);
  // The spec marks the answers that belong to this patient; they are never part of the template (the server drops them too).
  const patientOwned = fieldsOf(spec).filter((f) => f.patient_owned);
  const patientKeys = new Set(patientOwned.map((f) => f.key));
  const differs = rows.filter((r) => r.tag === 'differs').length;
  const fills = rows.filter((r) => r.tag === 'fills').length;
  const same = rows.length - differs - fills;
  const toSave = Object.entries(values).filter(([k, v]) => !patientKeys.has(k) && !isBlank(v));
  const neverSaved = patientOwned.filter((f) => !f.hidden).map((f) => f.label.toLowerCase());

  const setDefault = async () => {
    try {
      await save.mutateAsync({ docKey: 'checklist', data: { data: Object.fromEntries(toSave) } });
      await queryClient.invalidateQueries({ queryKey: getEncountersProcedureDefaultsRetrieveQueryKey('checklist') });
      setDialog(null);
      onSuccess(MSG.defaultSaved);
    } catch (e) { onError(describeApiError(e, MSG.failedSave('default'))); }
  };
  const applyDefault = (overwrite: boolean) => {
    const patch = defaultPatch(rows, overwrite);
    Object.entries(patch).forEach(([k, v]) => form.setValue(k, v, { shouldDirty: true }));
    setDialog(null);
    onSuccess(Object.keys(patch).length === 0 ? MSG.noBlanksToFill : MSG.defaultApplied);
  };
  const useDefault = () => (differs ? setDialog('overwrite') : applyDefault(false));

  return (
    <>
      <PermissionGate permission={SET_DEFAULT_PERMISSION}><CustomButton variant="outline" size="sm" disabled={disabled} onClick={() => setDialog('set')}>Set Default</CustomButton></PermissionGate>
      <CustomButton variant="outline" size="sm" disabled={disabled || rows.length === 0} onClick={useDefault}>Use Default</CustomButton>
      <CustomButton variant="outline" size="sm" onClick={() => setDialog('preview')}>Preview Default</CustomButton>

      <ConfirmationPopUp
        open={dialog === 'set'} onClose={() => setDialog(null)} loading={save.isPending} confirmLabel="Save as default"
        title="Save as the practice default?"
        message={toSave.length === 0
          ? 'This checklist has no answers yet, so the default would be empty. Fill in the checklist first, then save it as the default.'
          : `The ${plural(toSave.length, 'answer')} on this checklist will replace the current practice default. Anyone in the practice can then fill them into a new checklist with Use Default.${neverSaved.length ? ` ${neverSaved.join(', ').replace(/^./, (c) => c.toUpperCase())} are never saved — they belong to this patient.` : ''}`}
        onConfirm={() => void setDefault()}
      />

      <CustomDialog open={dialog === 'preview'} onClose={() => setDialog(null)} title="Practice default — pre-procedure checklist" width={{ xs: '94vw', md: 760 }}>
        {saved.isPending ? (
          <CardSkeleton fields={4} />
        ) : rows.length === 0 ? (
          <Box sx={{ ...sectionCardSx, textAlign: 'center', py: 4 }}>
            <Typography sx={{ fontSize: 14, fontWeight: 600, color: palette.text.primary, mb: 0.5 }}>No practice default yet</Typography>
            <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>Fill in a checklist, then press Set Default to save its answers as the default.</Typography>
          </Box>
        ) : (
          <>
            <Typography sx={{ fontSize: 13, color: palette.text.secondary, mb: 1 }}>What Use Default would do on this checklist:</Typography>
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 2 }}>
              {fills > 0 && <Typography component="span" sx={tagSx('fills')}>{plural(fills, 'blank')} filled</Typography>}
              {differs > 0 && <Typography component="span" sx={tagSx('differs')}>{differs} {differs === 1 ? 'differs' : 'differ'} — asks before replacing</Typography>}
              {same > 0 && <Typography component="span" sx={tagSx('answered')}>{same} already the same</Typography>}
            </Box>
            {[...new Set(rows.map((r) => r.section))].map((section) => (
              <Box key={section} component="section" sx={sectionCardSx}>
                <Typography component="h3" sx={{ ...sectionTitleSx, mb: 1 }}>{section}</Typography>
                {rows.filter((r) => r.section === section).map((r) => (
                  <Box
                    key={r.key}
                    sx={{
                      display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'minmax(0, 2fr) minmax(0, 3fr) auto' }, gap: { xs: 0.25, sm: 1.5 },
                      alignItems: 'center', py: 0.75, borderTop: `1px solid ${palette.neutral['10']}`, '&:first-of-type': { borderTop: 0 },
                    }}
                  >
                    <Typography sx={{ fontSize: 12.5, color: palette.text.secondary }}>{r.label}</Typography>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography sx={{ fontSize: 13, fontWeight: 600, color: palette.text.primary }}>{showValue(spec, r.key, r.value)}</Typography>
                      {r.tag === 'differs' && (
                        <Typography sx={{ fontSize: 11.5, color: palette.text.secondary }}>Now on this checklist: {showValue(spec, r.key, r.current)}</Typography>
                      )}
                    </Box>
                    <Box><Typography component="span" sx={tagSx(r.tag)}>{TAG[r.tag].label}</Typography></Box>
                  </Box>
                ))}
              </Box>
            ))}
          </>
        )}
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1.5, mt: 2 }}>
          <CustomButton variant="outline" onClick={() => setDialog(null)}>Close</CustomButton>
          {rows.length > 0 && !disabled && <CustomButton onClick={useDefault}>Use Default</CustomButton>}
        </Box>
      </CustomDialog>

      <CustomDialog open={dialog === 'overwrite'} onClose={() => setDialog(null)} title="Replace answers that differ?" width={{ xs: '92vw', sm: 480 }}>
        <Typography sx={{ fontSize: 13, color: palette.text.primary, lineHeight: 1.6 }}>
          {plural(differs, 'answer')} on this checklist {differs === 1 ? 'differs' : 'differ'} from the practice default.
          {fills ? ` ${plural(fills, 'blank answer')} will be filled either way.` : ''}
        </Typography>
        <Typography sx={{ fontSize: 13, color: palette.text.secondary, mt: 1, lineHeight: 1.6 }}>
          Replace them with the default, or keep what was entered and fill only the blanks.
        </Typography>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1.5, mt: 2.5 }}>
          <CustomButton variant="outline" onClick={() => applyDefault(false)}>Fill blanks only</CustomButton>
          <CustomButton variant="danger" onClick={() => applyDefault(true)}>Replace {plural(differs, 'answer')}</CustomButton>
        </Box>
      </CustomDialog>
    </>
  );
}
