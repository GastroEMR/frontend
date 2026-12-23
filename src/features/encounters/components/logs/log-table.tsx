import { Box, Tooltip, Typography } from '@mui/material';
import { CustomButton, DataTable, MaterialSymbol, type DataTableColumn } from '../../../../components/common';
import { palette } from '../../../../theme/palette';
import PermissionGate from '../../../auth/components/permission-gate';
import type { LogDef, LogRow } from '../../constants/logs';
import { LOG_PERMISSION, PRINT_PROCEDURE_FORMS } from '../../constants/permissions';
import Action from '../row-action';
import { badgeToneSx } from '../styles';

interface LogTableProps {
  def: LogDef;
  rows: LogRow[];
  loading: boolean;
  readOnly: boolean;
  onEdit?: (row: LogRow) => void;
  onDelete?: (row: LogRow) => void;
  onEnd?: (row: LogRow) => void;
  onView?: (row: LogRow) => void;
  onPrint?: (row: LogRow) => void;
  /** The log has rows but the pane's filter hid them all. */
  filtered?: boolean;
}

// Cut at its column's share in a `fit` table, else at 220px. Paper cannot hover, so a print shows every value whole.
const clipSx = (fit?: boolean) => ({ display: 'block', minWidth: 0, maxWidth: fit ? 'none' : 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', '@media print': { maxWidth: 'none', whiteSpace: 'normal' } } as const);

function Table({ def, rows, loading, readOnly, onEdit, onDelete, onEnd, onView, onPrint, endable, filtered }: LogTableProps & { endable: boolean }) {
  // Rows come oldest first (a timeline); the newest is the last one.
  const pick = def.latest === true ? () => true : def.latest;
  const latest = pick ? [...rows].reverse().find(pick)?.uuid ?? null : null;
  const columns: DataTableColumn<LogRow>[] = def.columns.map((c) => ({
    id: c.id, label: c.label, width: c.width, align: c.align,
    render: (row) => {
      const text = c.render(row);
      const flagged = Boolean(def.flagged?.(row));
      // "Yes" green, anything else amber (Aldrete Dischargeable); a badge column amber on a flagged row.
      if (c.chip) return <Typography component="span" sx={badgeToneSx(text === 'Yes' ? 'positive' : 'warning')}>{text}</Typography>;
      if (c.badge && text !== '—') return <Typography component="span" sx={badgeToneSx(flagged ? 'warning' : 'neutral')}>{text}</Typography>;
      return (
        <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, maxWidth: '100%', ...(c.multiline ? { whiteSpace: c.nowrap ? 'pre' : 'pre-line', lineHeight: 1.5 } : {}), ...(c.mono ? { fontVariantNumeric: 'tabular-nums' } : {}) }}>
          {c.multiline ? text : (
            // A long value (a 32-character pot, a lab's result) is cut, and shown whole on hover — KAN-2032.
            <Tooltip title={text === '—' ? '' : text} placement="top-start" enterDelay={400}>
              <Box component="span" sx={clipSx(def.fit)}>{text}</Box>
            </Tooltip>
          )}
          {c.id === def.columns[0].id && row.uuid === latest && (
            <Typography component="span" sx={badgeToneSx('primary')}>Latest</Typography>
          )}
        </Box>
      );
    },
  }));
  const hasActions = Boolean(onView || onPrint || (!readOnly && (onEdit || onDelete || onEnd)));
  const write = LOG_PERMISSION[def.key];
  if (hasActions) {
    columns.push({
      // A `fit` table holds Edit and Remove, an endable one End too — the same width in both split tables so their columns line up (KAN-2100).
      // The other logs size it to its buttons.
      id: 'actions', label: 'Action', align: 'right', width: def.fit ? (def.endable ? 188 : 104) : undefined,
      render: (row) => (
        <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.25, whiteSpace: 'nowrap' }}>
          {!readOnly && endable && onEnd && (
            <Box sx={{ mr: 0.5, display: 'inline-flex' }}>
              <PermissionGate permission={write}>
                <CustomButton variant="outline-danger" size="sm" icon={<MaterialSymbol name="stop_circle" size={16} />} onClick={() => onEnd(row)}>End</CustomButton>
              </PermissionGate>
            </Box>
          )}
          {!readOnly && onEdit && <PermissionGate permission={write}><Action label="Edit" icon="edit" onClick={() => onEdit(row)} /></PermissionGate>}
          {onView && <Action label="View" icon="visibility" onClick={() => onView(row)} />}
          {onPrint && <PermissionGate permission={PRINT_PROCEDURE_FORMS}><Action label="Print" icon="print" onClick={() => onPrint(row)} /></PermissionGate>}
          {!readOnly && onDelete && <PermissionGate permission={write}><Action label="Remove" icon="delete" danger onClick={() => onDelete(row)} /></PermissionGate>}
        </Box>
      ),
    });
  }
  return (
    <DataTable
      columns={columns} rows={rows} getRowKey={(r) => r.uuid} loading={loading} skeletonRows={3}
      filtered={filtered}
      {...(def.fit && { tableLayout: 'fixed' as const, minWidth: 0 })}
      rowSx={(row) => ({
        ...(row.uuid === latest ? { backgroundColor: palette.primary['00'] } : {}),
        // Design: a flagged row carries a warning bar on its first cell.
        ...(def.flagged?.(row) ? { '& td:first-of-type': { boxShadow: `inset 3px 0 0 ${palette.warning['50']}` } } : {}),
      })}
    />
  );
}

function SplitHeader({ label, count }: { label: string; count: number }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1.25, py: 0.75, mb: 1, borderRadius: '6px', backgroundColor: palette.neutral['05'] }}>
      <Typography sx={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.04em', textTransform: 'uppercase', color: palette.text.secondary }}>{label}</Typography>
      <Typography component="span" sx={badgeToneSx('neutral')}>{count}</Typography>
    </Box>
  );
}

/** Every row of one log; IV and oxygen split into "Running now" and the done pile. */
export default function LogTable(props: LogTableProps) {
  const { def, rows } = props;
  const { split } = def;
  if (!split) return <Table {...props} endable={false} />;
  const active = rows.filter((r) => r[split.field] === split.active);
  const done = rows.filter((r) => r[split.field] !== split.active);
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box>
        <SplitHeader label={split.activeLabel} count={active.length} />
        <Table {...props} rows={active} endable />
      </Box>
      <Box>
        <SplitHeader label={split.doneLabel} count={done.length} />
        <Table {...props} rows={done} endable={false} onEnd={undefined} />
      </Box>
    </Box>
  );
}
