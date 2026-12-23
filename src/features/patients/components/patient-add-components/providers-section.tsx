import { useState } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { MaterialSymbol } from '../../../../components/common';
import { ConfirmationPopUp, CustomButton, DataTable, type DataTableColumn } from '../../../../components/common';
import { palette } from '../../../../theme/palette';
import type { PatientProviderEntry } from '../../types';
import AddSectionCard from './add-section-card';
import PatientToneChip from './patient-tone-chip';
import ProviderDialog from './provider-dialog';

interface ProvidersSectionProps {
  /** Owned by the page — the create payload reads these rows on submit. */
  rows: PatientProviderEntry[];
  onChange: (rows: PatientProviderEntry[]) => void;
}

/**
 * One list for every provider on the record — PCP and referrer alike, told
 * apart by Role, so the same person can never disagree with themselves across
 * two panels.
 */
export default function ProvidersSection({ rows, onChange }: ProvidersSectionProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [pendingRemove, setPendingRemove] = useState<PatientProviderEntry | null>(null);

  const add = (entry: PatientProviderEntry) => {
    onChange([...rows, entry]);
    setIsAdding(false);
  };

  const columns: DataTableColumn<PatientProviderEntry>[] = [
    {
      id: 'role',
      label: 'Role',
      // The provider's practice role (Settings → Roles); a provider without one shows a dash.
      render: (row) => (row.role ? <PatientToneChip label={row.role} tone="neutral" /> : '—'),
    },
    {
      id: 'name',
      label: 'Name',
      render: (row) => (
        <Box>
          <Typography sx={{ fontSize: 15, fontWeight: 500, color: palette.text.primary }}>
            {row.name}
          </Typography>
          {row.institution && (
            <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>
              {row.institution}
            </Typography>
          )}
        </Box>
      ),
    },
    { id: 'specialty', label: 'Specialty', render: (row) => row.specialty || '—' },
    { id: 'phone', label: 'Contact', render: (row) => row.phone || '—' },
    { id: 'email', label: 'Email', render: (row) => row.email || '—' },
    {
      id: 'status',
      label: 'Status',
      render: (row) => (
        <PatientToneChip label={row.status} tone={row.status === 'Active' ? 'positive' : 'negative'} />
      ),
    },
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
      title="Providers"
      icon={<MaterialSymbol name="stethoscope" size={16} />}
      headSlot={
        <CustomButton variant="outline" size="sm" icon={<AddIcon sx={{ fontSize: 16 }} />} onClick={() => setIsAdding(true)}>
          Add provider
        </CustomButton>
      }
    >
      <DataTable<PatientProviderEntry>
        columns={columns}
        rows={rows}
        getRowKey={(row) => row.id}
        minWidth={760}
      />

      {isAdding && (
        <ProviderDialog
          selectedIds={rows.map((row) => row.providerUuid).filter((id): id is string => !!id)}
          onCancel={() => setIsAdding(false)}
          onSave={add}
        />
      )}
      <ConfirmationPopUp
        open={pendingRemove !== null}
        destructive
        title="Remove Provider?"
        confirmLabel="Remove"
        message="Are you sure you want to remove this provider? This action cannot be undone."
        onClose={() => setPendingRemove(null)}
        onConfirm={() => {
          onChange(rows.filter((entry) => entry.id !== pendingRemove?.id));
          setPendingRemove(null);
        }}
      />
    </AddSectionCard>
  );
}
