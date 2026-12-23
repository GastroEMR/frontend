import { useState } from 'react';
import { Box, IconButton, Skeleton, Typography } from '@mui/material';
import { ConfirmationPopUp, CustomButton, CustomInput, CustomLabel, CustomMultiSelect, CustomSelect, MaterialSymbol } from '../../../../components/common';
import { describeApiError } from '../../../../lib/api-error';
import { useSettingsMasterInstrumentsList } from '../../../../sdk/settings-master-instruments';
import type { EncounterDetail, IdOption } from '../../../../sdk/schemas';
import PermissionGate from '../../../auth/components/permission-gate';
import { useCan } from '../../../auth/hooks/use-permissions';
import { palette } from '../../../../theme/palette';
import { onReport, type LogRow } from '../../constants/logs';
import { defaultReportKind } from '../../hooks/use-procedure-report';
import { MSG } from '../../constants/messages';
import { LOG_PERMISSION } from '../../constants/permissions';
import { badgeSx } from '../styles';
import { useEncounterLog } from '../../hooks/use-encounter-log';
import { cardHeadSx, emptyBoxSx, reportCardSx, reportH3Sx } from './report-form-styles';

interface ReportBiopsiesProps {
  encounter: EncounterDetail;
  /** The report tab: a biopsy belongs to the tab it was added on. */
  kind: string;
  title: string;
  /** This report's diagram segments — where in the gut a biopsy was taken. */
  segments: IdOption[];
  readOnly: boolean;
  onError: (m: string) => void;
  onSuccess: (m: string) => void;
}

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

/**
 * The report's "Biopsies / Specimens" (design): one card per biopsy — its label (A, B…), the segment it was taken
 * from and the instruments used. Each is a `specimens` log row, so Pathology picks the same rows up for pot, lab and result.
 */
export default function ReportBiopsies({ encounter, kind, title, segments, readOnly, onError, onSuccess }: ReportBiopsiesProps) {
  const log = useEncounterLog(encounter.uuid, 'specimens');
  // This tab's biopsies, plus older rows saved before biopsies had a tab. Pathology reads them all.
  const rows = log.rows.filter((r) => onReport(r, kind, defaultReportKind(encounter)));
  const segmentItems = segments.map((s) => ({ value: s.id, label: s.label }));
  const instruments = useSettingsMasterInstrumentsList({ status: 1, page_size: 200 });
  // `CustomMultiSelect` matches by label, so two instruments with the same name would tick together —
  // the serial number keeps every label unique (and tells the scopes apart).
  const instrumentOptions = (instruments.data?.data.results ?? []).map((i) => ({
    key: i.uuid,
    value: i.serial_number ? `${i.name} - ${i.serial_number}` : i.name,
  }));
  const [deleting, setDeleting] = useState<LogRow | null>(null);
  // Each biopsy is a `specimens` row: a role without that log's code reads them.
  const canWrite = useCan(LOG_PERMISSION.specimens);

  const add = () => {
    const used = new Set(log.rows.map((r) => String(r.label ?? '')));
    const label = LETTERS.find((l) => !used.has(l)) ?? String(log.rows.length + 1);
    log.add({ label, report_kind: kind }).catch((e) => onError(describeApiError(e, MSG.failedSave('biopsy'))));
  };
  // PUT replaces the row, so every change sends the row back with its edit.
  const save = (row: LogRow, patch: Record<string, unknown>) =>
    log.edit(row.uuid, { ...row, ...patch }).catch((e) => onError(describeApiError(e, MSG.failedSave('biopsy'))));

  return (
    <Box component="section" sx={reportCardSx}>
      <Box sx={cardHeadSx}>
        <Typography component="h3" sx={{ ...reportH3Sx, mb: 0 }}>{title}</Typography>
        {!readOnly && <PermissionGate permission={LOG_PERMISSION.specimens}><CustomButton variant="outline" size="sm" icon={<MaterialSymbol name="add" size={16} />} onClick={add} disabled={log.isSaving}>Add Biopsy</CustomButton></PermissionGate>}
      </Box>
      {log.isLoading ? (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <Skeleton variant="rounded" height={128} />
          <Skeleton variant="rounded" height={128} />
        </Box>
      ) : rows.length === 0 ? <Box sx={emptyBoxSx}>No biopsies recorded yet</Box> : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {rows.map((row) => (
            // Keyed on the saved label too, so the box shows the server's copy again after a save (or a refused one).
            <BiopsyCard
              key={`${row.uuid}-${String(row.label ?? '')}`} row={row} readOnly={readOnly} canWrite={canWrite} saving={log.isSaving} segmentItems={segmentItems} instrumentOptions={instrumentOptions}
              onSave={(patch) => save(row, patch)} onRemove={() => setDeleting(row)}
            />
          ))}
        </Box>
      )}
      <ConfirmationPopUp
        open={deleting !== null} onClose={() => setDeleting(null)} loading={log.isRemoving} destructive confirmLabel="Delete"
        title={deleting?.label ? `Delete biopsy ${String(deleting.label)}?` : 'Delete this biopsy?'}
        message="The biopsy leaves the report and Pathology. The audit log keeps who deleted it and when."
        onConfirm={() => {
          if (deleting) log.remove(deleting.uuid).then(() => { setDeleting(null); onSuccess(MSG.deleted('Biopsy')); }).catch((e) => onError(describeApiError(e, MSG.failedDelete('biopsy'))));
        }}
      />
    </Box>
  );
}

interface BiopsyCardProps {
  row: LogRow;
  readOnly: boolean;
  canWrite: boolean;
  /** A save is in flight: the card's controls wait for it. */
  saving: boolean;
  segmentItems: { value: string; label: string }[];
  instrumentOptions: { key: string; value: string }[];
  onSave: (patch: Record<string, unknown>) => void;
  onRemove: () => void;
}

/** One biopsy: Label · Location · ✕ on a row, then its instruments as a multi-select with chips beneath. */
function BiopsyCard({ row, readOnly, canWrite, saving, segmentItems, instrumentOptions, onSave, onRemove }: BiopsyCardProps) {
  const locked = readOnly || !canWrite || saving;
  // A case's biopsies show on each of its reports: one placed from another report's diagram still reads by name.
  const segment = String(row.segment ?? '');
  const items = segment && !segmentItems.some((i) => i.value === segment)
    ? [...segmentItems, { value: segment, label: String(row.segment_label || segment) }]
    : segmentItems;
  const [label, setLabel] = useState(String(row.label ?? ''));
  const chosen = Array.isArray(row.instruments) ? (row.instruments as string[]) : [];
  const names = new Map(instrumentOptions.map((o) => [o.key, o.value]));
  return (
    <Box sx={{ p: 1.5, borderRadius: '8px', border: `1px solid ${palette.neutral['10']}`, backgroundColor: palette.neutral['05'], display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-end' }}>
        <Box sx={{ width: 96, flexShrink: 0 }}>
          <CustomLabel label="Label" />
          <CustomInput name={`biopsy-label-${row.uuid}`} placeholder="A" value={label} maxLength={8} disableField={locked} bgWhite ariaLabel="Biopsy label"
            onChange={(e) => setLabel(e.target.value)} onBlur={() => { if (label !== String(row.label ?? '')) onSave({ label }); }} />
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <CustomLabel label="Location" />
          <CustomSelect name={`biopsy-segment-${row.uuid}`} placeholder="Select" value={segment} items={items} bgWhite isDisabled={locked} ariaLabel="Location"
            onChange={(e) => onSave({ segment: e.target.value })} />
        </Box>
        {!readOnly && (
          <Box sx={{ height: 40, display: 'flex', alignItems: 'center' }}>
            <PermissionGate permission={LOG_PERMISSION.specimens}>
              <IconButton size="small" aria-label={`Remove biopsy ${label}`} title="Remove biopsy" onClick={onRemove} sx={{ color: palette.negative.main }}>
                <MaterialSymbol name="delete" size={18} />
              </IconButton>
            </PermissionGate>
          </Box>
        )}
      </Box>
      <Box>
        <CustomLabel label="Instruments" />
        {!readOnly && canWrite && <CustomMultiSelect placeholder="Select" options={instrumentOptions} value={chosen} onChange={(instruments) => onSave({ instruments })} bgWhite enableSearch />}
        {chosen.length > 0 && (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 0.75 }}>
            {chosen.map((uuid) => <Typography key={uuid} component="span" sx={badgeSx}>{names.get(uuid) ?? 'Unknown instrument'}</Typography>)}
          </Box>
        )}
      </Box>
    </Box>
  );
}
