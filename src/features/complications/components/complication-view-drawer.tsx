import { Box, Skeleton, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { CustomButton, CustomDrawer, MaterialSymbol } from '../../../components/common';
import { formatDateTime } from '../../../lib/formatters';
import { useComplicationsRetrieve } from '../../../sdk/complications';
import { palette } from '../../../theme/palette';
import SettingsToneChip from '../../settings/components/settings-tone-chip';
import { COMPLICATION_TYPE_META, formatOccurredOn, SEVERITY_META } from '../constants/complications-constants';
import type { Complication } from '../types';

export interface ComplicationViewDrawerProps {
  open: boolean;
  onClose: () => void;
  /** The row the kebab was opened on; the drawer reads it back by uuid. */
  viewing: Complication | null;
}

const EMPTY = '—';

const labelSx = { fontSize: 12, fontWeight: 500, color: palette.text.secondary, mb: 0.5 };
const valueSx = { fontSize: 14, color: palette.text.primary, whiteSpace: 'pre-wrap' as const };

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Box sx={{ mb: 2.5 }}>
      <Typography sx={labelSx}>{label}</Typography>
      {typeof children === 'string' ? <Typography sx={valueSx}>{children || EMPTY}</Typography> : children}
    </Box>
  );
}

/** Read-only detail, straight from the server rather than the table's copy. */
export default function ComplicationViewDrawer({ open, onClose, viewing }: ComplicationViewDrawerProps) {
  const uuid = viewing?.uuid;
  const detail = useComplicationsRetrieve(uuid ?? '', { query: { enabled: open && Boolean(uuid) } });
  const row = detail.data?.data ?? viewing;
  const isLoading = Boolean(uuid) && detail.isPending;
  const navigate = useNavigate();

  return (
    <CustomDrawer open={open} title="Complication Details" onClose={onClose} drawerWidth={{ xs: '100vw', sm: '460px', md: '520px' }}>
      {open && (isLoading || !row ? (
        <Box>
          {[1, 2, 3, 4, 5].map((line) => (
            <Box key={line} sx={{ mb: 2.5 }}>
              <Skeleton variant="text" width={120} height={18} />
              <Skeleton variant="text" width="70%" height={24} />
            </Box>
          ))}
        </Box>
      ) : (
        <Box>
          {row.linked && (
            <>
              <Field label="Patient">{row.patient_name ?? ''}</Field>
              <Field label="Provider">{row.physician_name ?? ''}</Field>
            </>
          )}
          <Field label="Procedure">{row.procedure_name}</Field>

          <Field label="Complication Type">
            <SettingsToneChip
              label={COMPLICATION_TYPE_META[row.complication_type].label}
              tone={COMPLICATION_TYPE_META[row.complication_type].tone}
              outlined
            />
          </Field>

          {row.other_type && <Field label="Other Complication Type">{row.other_type}</Field>}

          <Field label="Severity">
            {row.severity && SEVERITY_META[row.severity] ? (
              <SettingsToneChip label={SEVERITY_META[row.severity].label} tone={SEVERITY_META[row.severity].tone} outlined />
            ) : (
              <Typography sx={valueSx}>{EMPTY}</Typography>
            )}
          </Field>

          <Field label="Date of Occurrence">{formatOccurredOn(row.occurred_on)}</Field>
          <Field label="Notes">{row.notes}</Field>

          {/* Recorded in an encounter: edited and deleted there, so that is where this leads. */}
          {row.linked && row.appointment_uuid && (
            <Box sx={{ mb: 2.5 }}>
              <CustomButton variant="outline" size="sm" icon={<MaterialSymbol name="north_east" size={16} />} onClick={() => navigate(`/encounters/${row.appointment_uuid}`)}>
                Open encounter
              </CustomButton>
            </Box>
          )}

          {/* Who touched it and when — the row's own metadata, not part of the form. */}
          <Box sx={{ borderTop: `1px solid ${palette.neutral['10']}`, pt: 2, mt: 1 }}>
            <Field label="Recorded by">{`${row.created_by ?? EMPTY} · ${formatDateTime(row.created_at)}`}</Field>
            <Field label="Last updated by">{`${row.updated_by ?? EMPTY} · ${formatDateTime(row.updated_at)}`}</Field>
          </Box>
        </Box>
      ))}
    </CustomDrawer>
  );
}
