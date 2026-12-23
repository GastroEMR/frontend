import { useState, type ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import { ConfirmationPopUp } from '../../../../components/common';
import { sectionCardSx, sectionTitleSx } from '../styles';
import { describeApiError } from '../../../../lib/api-error';
import { palette } from '../../../../theme/palette';
import type { EncounterDetail } from '../../../../sdk/schemas';
import { LOGS, type LogKey, type LogRow } from '../../constants/logs';
import { useEncounterLog } from '../../hooks/use-encounter-log';
import LogEndDialog from './log-end-dialog';
import LogEntryDialog from './log-entry-dialog';
import LogTable from './log-table';

interface LogPaneProps {
  encounter: EncounterDetail;
  logKey: LogKey;
  readOnly: boolean;
  onError: (m: string) => void;
  onSuccess: (m: string) => void;
  /** Narrows the rows shown (the complications filters); `above` gets the full list, a caller may narrow it. */
  filter?: (row: LogRow) => boolean;
  /** Rendered between the add button and the table (stat tiles, filters). */
  above?: (rows: LogRow[]) => ReactNode;
  /** Row action "View" (letters). */
  onView?: (row: LogRow) => void;
  /** Row action "Print" (letters: one entry on its own). */
  onPrint?: (row: LogRow) => void;
  /** Bump to open the add drawer from a button outside the pane (the doc head's green action). */
  addSignal?: number;
  /** A card title over the table ("Procedure times"). */
  title?: string;
  /** One line under the title (the Note tab's "nothing is sent yet"). */
  subtitle?: string;
  /** Beside the title (the complications' Filters); a function gets every row, like `above`. */
  action?: ReactNode | ((rows: LogRow[]) => ReactNode);
}


/** One log's card, table, add/edit modal, delete confirmation and End dialog. */
export default function LogPane({ encounter, logKey, readOnly, onError, onSuccess, filter, above, onView, onPrint, addSignal = 0, title, subtitle, action }: LogPaneProps) {
  const def = LOGS[logKey];
  const log = useEncounterLog(encounter.uuid, logKey);
  const [drawer, setDrawer] = useState<{ open: boolean; editing: LogRow | null }>({ open: false, editing: null });
  const [deleting, setDeleting] = useState<LogRow | null>(null);
  const [ending, setEnding] = useState<LogRow | null>(null);
  const editable = def.editable ?? true;
  const rows = filter ? log.rows.filter(filter) : log.rows;
  // The doc head's green button bumps `addSignal`; the drawer opens until that bump is acknowledged on close.
  const [seenSignal, setSeenSignal] = useState(addSignal);
  const drawerOpen = drawer.open || (addSignal !== seenSignal && !readOnly);
  const closeDrawer = () => { setDrawer({ open: false, editing: null }); setSeenSignal(addSignal); };

  return (
    <>
      {above?.(log.rows)}
      <Box component="section" sx={sectionCardSx}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap', mb: 1.25 }}>
          <Box sx={{ minWidth: 0 }}>
            <Typography component="h3" sx={sectionTitleSx}>{title ?? def.title}</Typography>
            {subtitle && <Typography sx={{ mt: 0.25, fontSize: 12, color: palette.text.secondary }}>{subtitle}</Typography>}
          </Box>
          {typeof action === 'function' ? action(log.rows) : action}
        </Box>
        <LogTable
          def={def} rows={rows} loading={log.isLoading} readOnly={readOnly}
          filtered={log.rows.length > 0 && rows.length === 0}
          onEdit={editable ? (row) => setDrawer({ open: true, editing: row }) : undefined} onDelete={editable ? setDeleting : undefined}
          onEnd={def.endable ? setEnding : undefined} onView={onView} onPrint={onPrint}
        />
      </Box>
      {drawerOpen && (
        <LogEntryDialog
          def={def} open editing={drawer.editing} allergies={encounter.patient.allergies} encounterUuid={encounter.uuid}
          day={{ start: encounter.start_datetime }}
          onClose={closeDrawer}
          onSubmit={(payload) => (drawer.editing ? log.edit(drawer.editing.uuid, payload) : log.add(payload)).then(() => undefined)}
          onSaved={(payload) => onSuccess(def.savedMessage?.(payload, Boolean(drawer.editing)) ?? `${def.title} entry ${drawer.editing ? 'updated' : 'recorded'} successfully.`)}
        />
      )}
      <ConfirmationPopUp
        open={deleting !== null} onClose={() => setDeleting(null)} loading={log.isRemoving} destructive
        confirmLabel={def.deleteCopy?.confirmLabel ?? 'Delete'}
        title={def.deleteCopy?.title ?? `Delete this ${def.label.toLowerCase()} row?`}
        message={def.deleteCopy && deleting ? def.deleteCopy.message(deleting) : 'This row leaves the timeline. The audit log keeps who deleted it and when.'}
        onConfirm={() => {
          if (deleting) log.remove(deleting.uuid).then(() => { setDeleting(null); onSuccess(`${def.title} entry deleted successfully.`); }).catch((e) => onError(describeApiError(e, 'Could not delete this row.')));
        }}
      />
      {def.endable && (
        <LogEndDialog
          key={ending?.uuid ?? 'none'} kind={def.endable} row={ending} busy={log.isEnding} onClose={() => setEnding(null)}
          onEnd={(payload) => ending ? log.end(ending.uuid, payload).then(() => onSuccess(`${def.title} entry ended successfully.`)) : Promise.resolve()}
        />
      )}
    </>
  );
}
