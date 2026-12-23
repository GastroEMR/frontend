import { useState, type ReactNode } from 'react';
import { Box, Tooltip, Typography } from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import StarOutlineIcon from '@mui/icons-material/StarOutline';
import ToggleOnOutlinedIcon from '@mui/icons-material/ToggleOnOutlined';
import {
  ConfirmationPopUp,
  DataTable,
  type DataTableColumn,
} from '../../../../components/common';
import { ActionMenu } from '../../../../components/common/action-menu';
import { palette } from '../../../../theme/palette';
import type { ChartPatient, PaymentCardRow } from '../../types';
import PatientToneChip from '../patient-add-components/patient-tone-chip';
import { cardCellSx, expiredSx, infoIconSx, subLineSx } from './patient-chart-styles';
import { useItemGate } from '../../../auth/hooks/use-permissions';

/**
 * Card Info: the cards the desk keeps on file.
 *
 * A card is only ever its brand and last four here, because that is all that
 * is stored — no number, no CVV. See `PatientPaymentCard` on the backend for
 * why. The mutations and their toasts live in `ProfileModule`, which owns the
 * one snackbar for the whole Profile section.
 */
export default function ProfileCardsTab({
  patient,
  cards,
  footer,
  isLoading,
  isSaving,
  onEdit,
  onSetDefault,
  onToggleStatus,
  onDelete,
}: {
  patient: ChartPatient;
  cards: PaymentCardRow[];
  footer: ReactNode;
  isLoading: boolean;
  isSaving: boolean;
  onEdit: (row: PaymentCardRow) => void;
  onSetDefault: (row: PaymentCardRow) => void;
  onToggleStatus: (row: PaymentCardRow) => void;
  /** Resolves once the row is gone, so the confirmation can close. */
  onDelete: (row: PaymentCardRow) => Promise<unknown>;
}) {
  const [pendingDelete, setPendingDelete] = useState<PaymentCardRow | null>(null);
  const gate = useItemGate();
  const [pendingStatus, setPendingStatus] = useState<PaymentCardRow | null>(null);

  const confirmDelete = () => {
    if (!pendingDelete) return;
    onDelete(pendingDelete).then(() => setPendingDelete(null), () => setPendingDelete(null));
  };

  const columns: DataTableColumn<PaymentCardRow>[] = [
    {
      id: 'card',
      label: 'Card Number',
      width: '30%',
      render: (row) => (
        <Box sx={cardCellSx}>
          <Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              {/* The number as a card shows it — only the last four exist. */}
              <Typography component="span">{row.maskedNumber}</Typography>
              <Tooltip title="Only the last four digits are kept on file. The full card number is never stored, so it cannot be shown.">
                <InfoOutlinedIcon sx={infoIconSx} />
              </Tooltip>
            </Box>
            <Typography sx={subLineSx}>{row.brand}</Typography>
          </Box>
          {row.isDefault && <PatientToneChip label="Default" tone="informative" />}
        </Box>
      ),
    },
    { id: 'cardholder', label: 'Cardholder Name', width: '20%', render: (row) => row.cardholderName },
    {
      id: 'expiry',
      label: 'Expires',
      width: '14%',
      render: (row) =>
        row.isExpired ? (
          <Box sx={cardCellSx}>
            <Typography component="span" sx={expiredSx}>{row.expiry}</Typography>
            <PatientToneChip label="Expired" tone="negative" />
          </Box>
        ) : (
          row.expiry
        ),
    },
    {
      id: 'status',
      label: 'Status',
      width: '14%',
      render: (row) => (
        <PatientToneChip label={row.isActive ? 'Active' : 'Inactive'} tone={row.isActive ? 'positive' : 'negative'} />
      ),
    },
    {
      id: 'added',
      label: 'Added On',
      width: '14%',
      render: (row) => (
        <Box>
          {row.addedOn}
          <Typography sx={subLineSx}>{row.addedBy}</Typography>
        </Box>
      ),
    },
    {
      id: 'actions',
      label: 'Actions',
      width: '8%',
      align: 'right',
      render: (row) => (
        <ActionMenu
          ariaLabel={`Actions for ${row.brand} ${row.maskedNumber}`}
          disabled={patient.locked}
          items={[
            gate({ label: 'Edit', icon: <EditOutlinedIcon />, disabled: isSaving, onClick: () => onEdit(row) }, 'chart.edit_profile'),
            // Only an active card that is not already the default can be set.
            ...(row.isDefault || !row.isActive
              ? []
              : [gate({ label: 'Set as default', icon: <StarOutlineIcon />, disabled: isSaving, onClick: () => onSetDefault(row) }, 'chart.edit_profile')]),
            gate({
              label: row.isActive ? 'Mark as Inactive' : 'Mark as Active',
              icon: <ToggleOnOutlinedIcon />,
              disabled: isSaving,
              onClick: () => setPendingStatus(row),
            }, 'chart.edit_profile'),
            gate({ label: 'Delete', icon: <DeleteOutlineIcon />, color: palette.negative.main, disabled: isSaving, onClick: () => setPendingDelete(row) }, 'chart.edit_profile'),
          ]}
        />
      ),
    },
  ];

  return (
    <>
      <DataTable<PaymentCardRow>
        columns={columns}
        rows={cards}
        getRowKey={(row) => row.uuid}
        loading={isLoading}
        minWidth={820}
        tableLayout="fixed"
        footer={footer}
      />

      <ConfirmationPopUp
        open={pendingStatus !== null}
        destructive={pendingStatus?.isActive}
        title={pendingStatus?.isActive ? 'Deactivate Card?' : 'Activate Card?'}
        confirmLabel={pendingStatus?.isActive ? 'Deactivate' : 'Activate'}
        message={pendingStatus?.isActive ? 'Are you sure you want to deactivate this card?' : 'Are you sure you want to activate this card?'}
        onClose={() => setPendingStatus(null)}
        onConfirm={() => {
          onToggleStatus(pendingStatus!);
          setPendingStatus(null);
        }}
      />

      <ConfirmationPopUp
        open={pendingDelete !== null}
        destructive
        title="Delete Card?"
        confirmLabel="Delete"
        message="Are you sure you want to delete this card? This action cannot be undone."
        onClose={() => setPendingDelete(null)}
        loading={isSaving}
        onConfirm={confirmDelete}
      />
    </>
  );
}
