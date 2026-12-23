import { useState } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import PeopleAltOutlinedIcon from '@mui/icons-material/PeopleAltOutlined';
import { ConfirmationPopUp, CustomButton, DataTable, type DataTableColumn } from '../../../../components/common';
import { formatPhone } from '../../../../lib/formatters';
import { palette } from '../../../../theme/palette';
import type { SupportPerson } from '../../types';
import AddSectionCard from './add-section-card';
import PatientToneChip from './patient-tone-chip';
import SupportPersonDialog from './support-person-dialog';
import { phoneDigits, type SupportPersonValues } from './support-person-schema';

interface SupportPersonsSectionProps {
  /** Owned by the page — the create payload reads these rows on submit. */
  rows: SupportPerson[];
  onChange: (rows: SupportPerson[]) => void;
  /** Digits of the numbers the last save was refused for — shown in red. */
  refusedPhones?: string[];
}

/**
 * The designation is the whole point: an emergency contact may be rung, a
 * HIPAA contact may be told things, and treating the two as one is how the
 * wrong person hears a diagnosis.
 */
export default function SupportPersonsSection({ rows, onChange, refusedPhones = [] }: SupportPersonsSectionProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [editing, setEditing] = useState<SupportPerson | null>(null);
  const [pendingRemove, setPendingRemove] = useState<SupportPerson | null>(null);

  const add = (values: SupportPersonValues) => {
    onChange([...rows, { id: `SP-${Date.now()}`, ...values }]);
    setIsAdding(false);
  };

  // Same id, so the row keeps its place in the table.
  const update = (values: SupportPersonValues) => {
    onChange(rows.map((person) => (person.id === editing?.id ? { ...person, ...values } : person)));
    setEditing(null);
  };

  const columns: DataTableColumn<SupportPerson>[] = [
    {
      id: 'name',
      label: 'Name',
      render: (row) => (
        <Box>
          <Typography sx={{ fontSize: 15, fontWeight: 500, color: palette.text.primary }}>
            {row.firstName} {row.lastName}
          </Typography>
          <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>
            {row.relationship}
          </Typography>
        </Box>
      ),
    },
    {
      id: 'phone',
      label: 'Contact number',
      render: (row) =>
        refusedPhones.includes(phoneDigits(row.phone)) ? (
          <Typography sx={{ fontSize: 'inherit', color: palette.negative.main, fontWeight: 500 }}>
            {formatPhone(row.phone)}
          </Typography>
        ) : (
          formatPhone(row.phone)
        ),
    },
    { id: 'email', label: 'E-mail', render: (row) => row.email || '—' },
    {
      id: 'permissions',
      label: 'Permissions',
      render: (row) =>
        row.emergency || row.hipaa ? (
          <Box sx={{ display: 'flex', gap: 0.75 }}>
            {row.emergency && <PatientToneChip label="Emergency" tone="warning" />}
            {row.hipaa && <PatientToneChip label="HIPAA" tone="informative" />}
          </Box>
        ) : (
          <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>
            None recorded
          </Typography>
        ),
    },
    {
      id: 'remove',
      label: 'Action',
      align: 'right',
      render: (row) => (
        <Box sx={{ display: 'inline-flex', gap: 0.5 }}>
          <IconButton size="small" aria-label={`Edit ${row.firstName} ${row.lastName}`} onClick={() => setEditing(row)}>
            <EditOutlinedIcon sx={{ fontSize: 16, color: palette.primary.main }} />
          </IconButton>
          <IconButton
            size="small"
            aria-label={`Remove ${row.firstName} ${row.lastName}`}
            onClick={() => setPendingRemove(row)}
          >
            <DeleteOutlineIcon sx={{ fontSize: 16, color: palette.negative.main }} />
          </IconButton>
        </Box>
      ),
    },
  ];

  return (
    <AddSectionCard
      title="Support Persons"
      icon={<PeopleAltOutlinedIcon />}
      headSlot={
        <CustomButton variant="outline" size="sm" icon={<AddIcon sx={{ fontSize: 16 }} />} onClick={() => setIsAdding(true)}>
          Add support person
        </CustomButton>
      }
    >
      <DataTable<SupportPerson>
        columns={columns}
        rows={rows}
        getRowKey={(row) => row.id}
        minWidth={640}
      />

      {isAdding && <SupportPersonDialog existing={rows} onCancel={() => setIsAdding(false)} onSave={add} />}
      {editing && (
        <SupportPersonDialog
          initial={editing}
          existing={rows.filter((person) => person.id !== editing.id)}
          onCancel={() => setEditing(null)}
          onSave={update}
        />
      )}
      <ConfirmationPopUp
        open={pendingRemove !== null}
        destructive
        title="Remove Support Person?"
        confirmLabel="Remove"
        message="Are you sure you want to remove this support person? This action cannot be undone."
        onClose={() => setPendingRemove(null)}
        onConfirm={() => {
          onChange(rows.filter((person) => person.id !== pendingRemove?.id));
          setPendingRemove(null);
        }}
      />
    </AddSectionCard>
  );
}
