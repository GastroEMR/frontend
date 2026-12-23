import { useState } from 'react';
import { Box, IconButton, Skeleton, Typography } from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import dayjs from '../../../lib/dayjs';
import { CustomButton, MaterialSymbol } from '../../../components/common';
import { describeApiError } from '../../../lib/api-error';
import { formatTime } from '../../../lib/formatters';
import {
  getPatientsClinicalSummaryRetrieveQueryKey,
  getPatientsVitalsListQueryKey,
  usePatientsVitalsCreate,
  usePatientsVitalsList,
  usePatientsVitalsPartialUpdate,
} from '../../../sdk/patients';
import type { PatientVital } from '../../../sdk/schemas';
import { palette } from '../../../theme/palette';
import TriageVitalsDialog from '../../schedule/components/triage/triage-vitals-dialog';
import { emptyTriageVitals, fromVitalRow, takenVitals, toVitalBody } from '../../schedule/constants/triage';

/**
 * The infusion visit's vitals, under the patient card: one set per check
 * (before, during and after the infusion) as Vital 1..N, oldest first. Each is a
 * chart vitals row linked to the visit, so the chart's Vitals tab and the note's
 * Vitals field read the same sets. Uses the triage's Check Vitals window.
 */
export default function VisitVitalsPanel({ patientUuid, appointmentUuid, readOnly, onError }: {
  patientUuid: string;
  appointmentUuid: string;
  /** A signed note's visit is read, not added to. */
  readOnly: boolean;
  onError: (message: string) => void;
}) {
  const queryClient = useQueryClient();
  const list = usePatientsVitalsList(patientUuid, { appointment: appointmentUuid, page_size: 50 }, {
    query: { enabled: Boolean(patientUuid && appointmentUuid) },
  });
  const create = usePatientsVitalsCreate();
  const update = usePatientsVitalsPartialUpdate();
  const sets = list.data?.data.results ?? [];
  // The set the Check Vitals window is open on; `'new'` adds the next one.
  const [editing, setEditing] = useState<PatientVital | 'new' | null>(null);

  const save = async (vitals: ReturnType<typeof emptyTriageVitals>, pain: string) => {
    // A second Save while the first is on its way would file the same set twice.
    if (create.isPending || update.isPending) return;
    const body = toVitalBody({ vitals, pain });
    if (!body) { setEditing(null); return; }
    try {
      if (editing && editing !== 'new') {
        await update.mutateAsync({ uuid: patientUuid, vitalUuid: editing.uuid, data: body });
      } else {
        await create.mutateAsync({
          uuid: patientUuid,
          data: { recorded_on: dayjs().format('YYYY-MM-DD'), recorded_time: dayjs().format('HH:mm'), appointment: appointmentUuid, ...body },
        });
      }
      setEditing(null);
      void queryClient.invalidateQueries({ queryKey: getPatientsVitalsListQueryKey(patientUuid) });
      // The right-side rail reads the latest set from the clinical summary: refresh it too.
      void queryClient.invalidateQueries({ queryKey: getPatientsClinicalSummaryRetrieveQueryKey(patientUuid) });
    } catch (error) {
      onError(describeApiError(error, 'The vitals could not be saved.'));
    }
  };

  return (
    <Box sx={{ border: `1px solid ${palette.neutral['10']}`, borderRadius: '8px', overflow: 'hidden' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, px: 2, py: 1.25, borderBottom: `1px solid ${palette.neutral['10']}` }}>
        <Typography component="h2" sx={{ fontSize: 14, fontWeight: 600, color: palette.text.primary }}>Vitals</Typography>
        {!readOnly && (
          <CustomButton variant="outline" size="sm" icon={<MaterialSymbol name="add" size={16} />} onClick={() => setEditing('new')}>
            Add Vitals
          </CustomButton>
        )}
      </Box>

      <Box sx={{ p: 1.5, display: 'grid', gap: 1 }}>
        {list.isPending && <Skeleton variant="rounded" height={64} />}
        {!list.isPending && sets.length === 0 && (
          <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>
            No vitals taken at this visit yet.
          </Typography>
        )}
        {sets.map((row, index) => {
          const vitals = fromVitalRow(row).vitals;
          return (
            <Box key={row.uuid} sx={{ borderRadius: '8px', backgroundColor: palette.neutral['05'], p: 1.25 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Typography sx={{ fontSize: 13, fontWeight: 600, color: palette.text.primary, flex: 1 }}>
                  Vital {index + 1}
                  {row.recorded_time && (
                    <Box component="span" sx={{ fontWeight: 400, color: palette.text.secondary }}> · {formatTime(row.recorded_time)}</Box>
                  )}
                </Typography>
                {!readOnly && (
                  <IconButton size="small" aria-label={`Edit Vital ${index + 1}`} onClick={() => setEditing(row)}>
                    <MaterialSymbol name="edit" size={16} />
                  </IconButton>
                )}
              </Box>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', columnGap: 1.5, rowGap: 0.25, mt: 0.5 }}>
                {takenVitals(vitals).map((field) => (
                  <Typography key={field.key} sx={{ fontSize: 12.5, color: palette.text.primary }}>
                    <Box component="span" sx={{ color: palette.text.secondary }}>{field.short} </Box>
                    {vitals[field.key]} {field.unit}
                  </Typography>
                ))}
              </Box>
            </Box>
          );
        })}
      </Box>

      {editing !== null && (
        <TriageVitalsDialog
          vitals={editing === 'new' ? emptyTriageVitals() : fromVitalRow(editing).vitals}
          pain={editing === 'new' ? '' : fromVitalRow(editing).pain}
          onClose={() => setEditing(null)}
          onSave={(vitals, pain) => void save(vitals, pain)}
        />
      )}
    </Box>
  );
}
