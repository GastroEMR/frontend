import { useState } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import LinkIcon from '@mui/icons-material/Link';
import { ConfirmationPopUp, CustomButton, DataTable, type DataTableColumn } from '../../../../components/common';
import { palette } from '../../../../theme/palette';
import type { PatientPharmacyEntry, PharmacyRecord } from '../../types';
import AddSectionCard from './add-section-card';
import PharmacyPickerDialog from './pharmacy-picker-dialog';

interface PharmaciesSectionProps {
  /** Owned by the page — the create payload reads these rows on submit. */
  rows: PatientPharmacyEntry[];
  onChange: (rows: PatientPharmacyEntry[]) => void;
}

/** The patient's pharmacies, each picked from the directory. */
export default function PharmaciesSection({ rows, onChange }: PharmaciesSectionProps) {
  const [isPicking, setIsPicking] = useState(false);
  const [pendingRemove, setPendingRemove] = useState<PatientPharmacyEntry | null>(null);

  // The picker stays open on Select so several pharmacies go on in one visit;
  // picked rows drop out of its list instead.
  const add = (pharmacy: PharmacyRecord) => {
    if (rows.some((entry) => entry.id === pharmacy.id)) return;
    onChange([
      ...rows,
      {
        id: pharmacy.id,
        name: pharmacy.name,
        type: pharmacy.type,
        address: [pharmacy.address, pharmacy.city].filter(Boolean).join(', '),
        phone: pharmacy.phone,
        rcopiaId: pharmacy.rcopiaId,
      },
    ]);
  };

  const columns: DataTableColumn<PatientPharmacyEntry>[] = [
    {
      id: 'name',
      label: 'Pharmacy',
      render: (row) => (
        <Box>
          <Typography sx={{ fontSize: 15, fontWeight: 500, color: palette.text.primary }}>
            {row.name}
          </Typography>
          <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>
            {row.address}
          </Typography>
        </Box>
      ),
    },
    { id: 'type', label: 'Type', render: (row) => row.type },
    { id: 'phone', label: 'Phone', render: (row) => row.phone || '—' },
    { id: 'rcopiaId', label: 'RCopia ID', render: (row) => row.rcopiaId || '—' },
    {
      id: 'remove',
      label: 'Action',
      align: 'right',
      render: (row) => (
        <IconButton
          size="small"
          aria-label={`Remove ${row.name}`}
          onClick={() => setPendingRemove(row)}
        >
          <DeleteOutlineIcon sx={{ fontSize: 16, color: palette.negative.main }} />
        </IconButton>
      ),
    },
  ];

  return (
    <AddSectionCard
      title="Pharmacies"
      icon={<LinkIcon />}
      headSlot={
        <CustomButton variant="outline" size="sm" icon={<AddIcon sx={{ fontSize: 16 }} />} onClick={() => setIsPicking(true)}>
          Add pharmacy
        </CustomButton>
      }
    >
      <DataTable<PatientPharmacyEntry>
        columns={columns}
        rows={rows}
        getRowKey={(row) => row.id}
        minWidth={640}
      />

      <ConfirmationPopUp
        open={pendingRemove !== null}
        destructive
        title="Remove Pharmacy?"
        confirmLabel="Remove"
        message="Are you sure you want to remove this pharmacy? This action cannot be undone."
        onClose={() => setPendingRemove(null)}
        onConfirm={() => {
          onChange(rows.filter((entry) => entry.id !== pendingRemove?.id));
          setPendingRemove(null);
        }}
      />
      {isPicking && (
        <PharmacyPickerDialog
          selectedIds={rows.map((row) => row.id)}
          onCancel={() => setIsPicking(false)}
          onPick={add}
        />
      )}
    </AddSectionCard>
  );
}
