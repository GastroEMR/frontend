import { useState } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import { CardSkeleton, CustomButton, MaterialSymbol, TimePickerField } from '../../../../components/common';
import { describeApiError, fieldErrorsFrom } from '../../../../lib/api-error';
import { msg } from '../../../../lib/field-schemas';
import { formatTime } from '../../../../lib/formatters';
import type { EncounterDetail } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import { sessionInitials } from '../../../auth/auth-storage';
import { useCan } from '../../../auth/hooks/use-permissions';
import { NURSING_TIMES, RETIRED_MARKERS, withdrawalLabel, type LogRow } from '../../constants/logs';
import { LOG_PERMISSION } from '../../constants/permissions';
import { useEncounterLog } from '../../hooks/use-encounter-log';
import { helperSx, sectionCardSx, sectionTitleSx } from '../styles';

const rowSx = { display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', minHeight: 36, fontSize: 14, color: palette.text.primary } as const;

/**
 * Intra's Times tab (KAN-2098, design "Nursing Times"): Time Out, Cecum Time and End of Procedure Time, each shown
 * as text with a pencil that opens one time field with Save / Cancel, and Withdrawal Time worked out from the last
 * two — never typed. Each is one row of the `times` log, so the server keeps them in order. Future times are
 * allowed (KAN-2098 QA: a time can be planned ahead).
 */
export default function NursingTimesTab({ encounter, readOnly, onError, onSuccess }: {
  encounter: EncounterDetail; readOnly: boolean; onError: (m: string) => void; onSuccess: (m: string) => void;
}) {
  const log = useEncounterLog(encounter.uuid, 'times');
  const canEdit = useCan(LOG_PERMISSION.times) && !readOnly;
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  if (log.isLoading) return <CardSkeleton fields={4} />;

  const rowOf = (marker: string) => log.rows.find((r) => r.marker === marker);
  const earlier = log.rows.filter((r) => (RETIRED_MARKERS as string[]).includes(String(r.marker)));
  const open = (marker: string) => { setEditing(marker); setDraft(String(rowOf(marker)?.recorded_at ?? '').slice(0, 5)); setError(null); };
  const save = async (marker: string) => {
    if (!draft) return setError(msg.required(marker));
    const row = rowOf(marker);
    const initials = sessionInitials();
    try {
      if (row) await log.edit(row.uuid, { marker, recorded_at: draft, phase: row.phase, initials: row.initials || initials });
      else await log.add({ marker, recorded_at: draft, phase: 'Intra', initials });
      setEditing(null);
      onSuccess(`${marker} ${row ? 'updated' : 'recorded'} successfully.`);
    } catch (e) {
      const field = fieldErrorsFrom(e);
      if (field.recorded_at || field.marker) setError(field.recorded_at ?? field.marker);
      else onError(describeApiError(e, `Could not save ${marker}.`));
    }
  };

  return (
    <Box component="section" sx={sectionCardSx}>
      <Typography component="h3" sx={{ ...sectionTitleSx, mb: 1.25 }}>Nursing Times</Typography>
      {NURSING_TIMES.map((marker) => {
        const row: LogRow | undefined = rowOf(marker);
        return (
          <Box key={marker} sx={{ py: 0.5 }}>
            <Box sx={rowSx}>
              <span>{marker}:</span>
              <Box component="strong" sx={{ fontWeight: 600 }}>{row ? formatTime(String(row.recorded_at)) : 'Not recorded'}</Box>
              {canEdit && editing !== marker && (
                <IconButton size="small" aria-label={`Edit ${marker}`} onClick={() => open(marker)} sx={{ ml: 'auto' }}>
                  <MaterialSymbol name="edit" size={18} />
                </IconButton>
              )}
            </Box>
            {editing === marker && (
              <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, flexWrap: 'wrap', mt: 0.75 }}>
                <TimePickerField value={draft} onChange={(v) => { setDraft(v); setError(null); }} hasError={Boolean(error)} errorMessage={error ?? undefined} showClearIcon={false} width="200px" />
                <CustomButton size="sm" loading={log.isSaving} onClick={() => void save(marker)}>Save</CustomButton>
                <CustomButton size="sm" variant="outline" disabled={log.isSaving} onClick={() => setEditing(null)}>Cancel</CustomButton>
              </Box>
            )}
          </Box>
        );
      })}
      <Box sx={{ ...rowSx, py: 0.5 }}>
        <span>Withdrawal Time:</span>
        <Box component="strong" sx={{ fontWeight: 600 }}>{withdrawalLabel(rowOf(NURSING_TIMES[1])?.recorded_at, rowOf(NURSING_TIMES[2])?.recorded_at)}</Box>
        <Typography component="span" sx={helperSx}>(Auto-calculated)</Typography>
      </Box>
      {earlier.length > 0 && (
        // Rows charted before this card, on the old markers: read back, not edited.
        <Typography sx={{ ...helperSx, mt: 1 }}>
          Earlier markers: {earlier.map((r) => `${String(r.marker)} ${formatTime(String(r.recorded_at))}`).join(' · ')}
        </Typography>
      )}
    </Box>
  );
}
