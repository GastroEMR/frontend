import { useEffect, useRef, useState } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import dayjs from '../../../../lib/dayjs';
import {
  ConfirmationPopUp,
  CustomButton,
  CustomDrawer,
  DialogFooter,
  CustomLabel,
  MaterialSymbol,
} from '../../../../components/common';
import { RHFDatePicker, RHFTextArea } from '../../../../components/common/rhf-wrappers';
import { palette } from '../../../../theme/palette';
import type { Instrument, InstrumentRepair } from '../../types';
import {
  addRepairSchema,
  REPAIR_DETAILS_MAX_LENGTH,
  type AddRepairValues,
} from './repair-history-schema-master';
import { DATE_FORMAT } from '../../../../lib/formatters';
import PermissionGate from '../../../auth/components/permission-gate';

export type { AddRepairValues };

export interface RepairHistoryDrawerProps {
  /** The instrument whose log this is. `null` closes the drawer. */
  instrument: Instrument | null;
  onClose: () => void;
  onAddRepair: (instrumentId: string, values: AddRepairValues) => void;
  onDeleteRepair: (instrumentId: string, repairId: string) => void;
  /** A repair write is in flight: lock the form and the delete confirm. */
  isSaving?: boolean;
}

const EMPTY_VALUES: AddRepairValues = {
  repairDate: '',
  sentDate: '',
  returnedDate: '',
  details: '',
};

const formatDate = (iso?: string) => (iso ? dayjs(iso).format(DATE_FORMAT) : null);

/** One logged repair. */
function RepairRecord({
  repair,
  onDelete,
}: {
  repair: InstrumentRepair;
  onDelete: () => void;
}) {
  const isAway = !repair.returnedDate;

  return (
    <Box
      sx={{
        p: 1.5,
        mb: 1.5,
        borderRadius: '8px',
        border: `1px solid ${palette.neutral['10']}`,
        backgroundColor: palette.neutral['05'],
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <Typography sx={{ fontFamily: 'monospace', fontSize: 13, color: palette.text.primary }}>
              {formatDate(repair.repairDate)}
            </Typography>
            {/* The one thing that changes what the instrument can be used for
                today, so it sits beside the date rather than in the detail line. */}
            {isAway && (
              <Typography sx={{ fontSize: 12, color: palette.warning['70'] }}>
                Not yet returned
              </Typography>
            )}
          </Box>

          <Typography sx={{ mt: 0.75, fontSize: 13, lineHeight: 1.55, color: palette.text.primary }}>
            {repair.details}
          </Typography>

          <Typography sx={{ mt: 0.5, fontSize: 12, color: palette.text.secondary }}>
            Sent {formatDate(repair.sentDate) ?? '—'} · Returned{' '}
            {formatDate(repair.returnedDate) ?? 'not yet'}
          </Typography>
        </Box>

        <IconButton
          size="small"
          aria-label="Delete this repair record"
          onClick={onDelete}
          sx={{ color: palette.text.secondary, '&:hover': { color: palette.negative.main } }}
        >
          <MaterialSymbol name="delete" size={22} />
        </IconButton>
      </Box>
    </Box>
  );
}

/**
 * Repair log for one instrument: a form to add a repair, then the records
 * already logged, newest first.
 *
 * Add and history share one surface because they are read together — you log a
 * repair having just looked at what was done last time.
 */
export default function RepairHistoryDrawerMaster({
  instrument,
  onClose,
  onAddRepair,
  onDeleteRepair,
  isSaving = false,
}: RepairHistoryDrawerProps) {
  const { control, handleSubmit, reset } = useForm<AddRepairValues>({
    resolver: zodResolver(addRepairSchema),
    defaultValues: EMPTY_VALUES,
    mode: 'onTouched',
  });

  const [deletingRepair, setDeletingRepair] = useState<InstrumentRepair | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const details = useWatch({ control, name: 'details' }) ?? '';

  /*
   * `CustomDrawer` keeps its children mounted, so the form has to be cleared on
   * each open — otherwise the previous instrument's half-typed repair would be
   * sitting in the fields, ready to be logged against the wrong scope.
   */
  useEffect(() => {
    if (!instrument) return;
    reset(EMPTY_VALUES);
  }, [instrument, reset]);

  const submit = handleSubmit((values) => {
    if (!instrument) return;
    onAddRepair(instrument.id, values);
    // Cleared rather than closed: logging two repairs in a row is normal, and
    // the record just added appears in the list below.
    reset(EMPTY_VALUES);
  });

  const repairs = instrument?.repairs ?? [];

  return (
    <>
      <CustomDrawer
        open={instrument !== null}
        title={instrument ? `Repair history: ${instrument.name}` : 'Repair history'}
        onClose={onClose}
        drawerWidth={{ xs: '100vw', sm: '560px', md: '620px' }}
      >
        {instrument && (
          <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100%', pb: 2 }}>
            <Box sx={{ flex: 1 }}>
              <Typography
                sx={{
                  mb: 2,
                  pb: 1,
                  fontSize: 14,
                  fontWeight: 600,
                  color: palette.text.primary,
                  borderBottom: `1px solid ${palette.divider}`,
                }}
              >
                Add new repair
              </Typography>

              <Box
                component="form"
                ref={formRef}
                onSubmit={submit}
                noValidate
                sx={{ mb: 3 }}
              >
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                    columnGap: 2,
                    rowGap: 2,
                  }}
                >
                  <Box>
                    <CustomLabel label="Date sent for repair" />
                    <RHFDatePicker<AddRepairValues> name="sentDate" control={control} disableFuture />
                  </Box>

                  <Box>
                    <CustomLabel label="Repair date" isRequired />
                    <RHFDatePicker<AddRepairValues> name="repairDate" control={control} disableFuture />
                  </Box>

                  <Box sx={{ gridColumn: { sm: '1 / -1' } }}>
                    <CustomLabel label="Date returned from repair" />
                    <RHFDatePicker<AddRepairValues> name="returnedDate" control={control} disableFuture />
                    <Typography sx={{ mt: 0.5, fontSize: 12, color: palette.text.secondary }}>
                      Leave blank while the instrument is still away.
                    </Typography>
                  </Box>

                  <Box sx={{ gridColumn: { sm: '1 / -1' } }}>
                    <CustomLabel label="Repair details" isRequired />
                    <RHFTextArea<AddRepairValues>
                      name="details"
                      control={control}
                      placeholder="Describe the repair work performed..."
                      minRow={3}
                      maxRow={8}
                      disableResize
                    />
                    <Typography
                      sx={{
                        mt: 0.5,
                        fontSize: 12,
                        textAlign: 'right',
                        color:
                          details.length > REPAIR_DETAILS_MAX_LENGTH
                            ? palette.negative.main
                            : palette.text.secondary,
                      }}
                    >
                      {details.length}/{REPAIR_DETAILS_MAX_LENGTH}
                    </Typography>
                  </Box>
                </Box>

                <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 2 }}>
                  <PermissionGate permission="settings.edit_clinical_masters">
                    <CustomButton type="submit" loading={isSaving}>
                      Add repair
                    </CustomButton>
                  </PermissionGate>
                </Box>
              </Box>

              <Typography
                sx={{
                  mb: 1.5,
                  pb: 1,
                  fontSize: 14,
                  fontWeight: 600,
                  color: palette.text.primary,
                  borderBottom: `1px solid ${palette.divider}`,
                }}
              >
                Repair records{' '}
                <Box component="span" sx={{ fontWeight: 400, color: palette.text.secondary }}>
                  {repairs.length} {repairs.length === 1 ? 'repair' : 'repairs'}
                </Box>
              </Typography>

              {repairs.length === 0 ? (
                <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>
                  Nothing logged yet for this instrument.
                </Typography>
              ) : (
                repairs.map((repair) => (
                  <RepairRecord
                    key={repair.id}
                    repair={repair}
                    onDelete={() => setDeletingRepair(repair)}
                  />
                ))
              )}
            </Box>

            <DialogFooter>
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'flex-end',
                  pt: 2,
                  pb: 2,
                  backgroundColor: palette.background.default,
                  borderTop: `1px solid ${palette.divider}`,
                }}
              >
                <CustomButton variant="outline" onClick={onClose}>
                  Close
                </CustomButton>
              </Box>
            </DialogFooter>
          </Box>
        )}
      </CustomDrawer>

      {/* A repair log is a maintenance record, so removing an entry is confirmed
          rather than done on one click of a small icon. */}
      <ConfirmationPopUp
        open={deletingRepair !== null}
        onClose={() => setDeletingRepair(null)}
        loading={isSaving}
        onConfirm={() => {
          if (instrument && deletingRepair) onDeleteRepair(instrument.id, deletingRepair.id);
          setDeletingRepair(null);
        }}
        confirmLabel="Delete"
        destructive
        title="Delete Repair Record?"
        message="Are you sure you want to delete this repair record? It will be removed from the instrument's history."
      />
    </>
  );
}
