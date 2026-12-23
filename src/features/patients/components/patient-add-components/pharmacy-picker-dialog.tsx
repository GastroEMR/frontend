import { useState } from 'react';
import { Box, Skeleton, Typography } from '@mui/material';
import {
  CustomButton,
  CustomDialog,
  CustomInput,
  CustomSelect,
  DataTable,
  type DataTableColumn,
} from '../../../../components/common';
import { palette } from '../../../../theme/palette';
import { toSelectItems } from '../../../../lib/select-options';
import { useSettingsMasterPharmaciesList } from '../../../../sdk/settings-master-pharmacies';
import type { Pharmacy } from '../../../../sdk/schemas';
import { PHARMACY_TYPE_OPTIONS } from '../../constants/patient-add-constants';
import type { PharmacyRecord } from '../../types';
import FormField from './form-field';

interface PharmacyPickerDialogProps {
  /** Pharmacies already on the patient — hidden from the list. */
  selectedIds: string[];
  onCancel: () => void;
  onPick: (pharmacy: PharmacyRecord) => void;
}

const FILTER_GRID = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(3, minmax(0, 1fr))' },
  gap: 1.5,
} as const;

/**
 * The pharmacy directory, filtered rather than typed — picking a row is what
 * keeps one pharmacy from living on three patients under three spellings.
 */
/** Master pharmacy row -> the picker's shape. `id` carries the API's uuid. */
function fromApi(row: Pharmacy): PharmacyRecord {
  const record = row as Pharmacy & {
    uuid: string;
    status: number;
    phone?: string;
  };
  return {
    id: record.uuid,
    rcopiaId: row.rcopia_id ?? '',
    name: row.name,
    type: row.pharmacy_type ?? '',
    address: row.address?.address_line1 ?? '',
    city: row.address?.city ?? '',
    phone: record.phone ?? '',
    status: record.status === 0 ? 'Inactive' : 'Active',
  };
}

export default function PharmacyPickerDialog({ selectedIds, onCancel, onPick }: PharmacyPickerDialogProps) {
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [type, setType] = useState('All types');

  // One page of the master directory, active only — an inactive pharmacy is
  // not one a patient can be sent to. The filters below narrow it client-side.
  const pharmaciesQuery = useSettingsMasterPharmaciesList({ status: 1, page_size: 200 });
  const directory = (pharmaciesQuery.data?.data.results ?? []).map(fromApi);

  const rows = directory.filter(
    (pharmacy) =>
      !selectedIds.includes(pharmacy.id) &&
      pharmacy.name.toLowerCase().includes(name.trim().toLowerCase()) &&
      pharmacy.city.toLowerCase().includes(city.trim().toLowerCase()) &&
      (type === 'All types' || pharmacy.type === type),
  );

  const columns: DataTableColumn<PharmacyRecord>[] = [
    {
      id: 'name',
      label: 'Name',
      render: (row) => (
        <Box>
          <Typography sx={{ fontSize: 15, fontWeight: 500, color: palette.text.primary }}>
            {row.name}
          </Typography>
          <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>
            {[row.address, row.city].filter(Boolean).join(', ')}
          </Typography>
        </Box>
      ),
    },
    { id: 'type', label: 'Type', render: (row) => row.type },
    { id: 'phone', label: 'Phone', render: (row) => row.phone },
    { id: 'rcopiaId', label: 'RCopia ID', render: (row) => row.rcopiaId || '—' },
    {
      id: 'pick',
      label: '',
      align: 'right',
      render: (row) => (
        <CustomButton variant="outline" size="sm" onClick={() => onPick(row)}>
          Select
        </CustomButton>
      ),
    },
  ];

  return (
    <CustomDialog title="Pharmacy list" open onClose={onCancel} width="58rem">
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 0.5 }}>
        <Box sx={FILTER_GRID}>
          <FormField label="Name">
            <CustomInput name="pharmacyName" placeholder="Search by pharmacy name" value={name} onChange={(e) => setName(e.target.value)} bgWhite />
          </FormField>
          <FormField label="City">
            <CustomInput name="pharmacyCity" placeholder="Enter City" value={city} onChange={(e) => setCity(e.target.value)} bgWhite />
          </FormField>
          <FormField label="Type">
            <CustomSelect name="pharmacyType" placeholder="Select" enableDeselect={false} value={type} items={toSelectItems(['All types', ...PHARMACY_TYPE_OPTIONS])} onChange={(e) => setType(e.target.value)} />
          </FormField>
        </Box>

        {/* Capped list: ~4 rows visible, the rest scroll under a sticky header. */}
        <Box sx={{ height: 300 }}>
          <DataTable<PharmacyRecord>
            columns={columns}
            rows={rows}
            getRowKey={(row) => row.id}
            minWidth={600}
            fillHeight
            loading={pharmaciesQuery.isLoading}
            searched={!!name}
            filtered={!!city || type !== 'All types'}
            onRowClick={onPick}
          />
        </Box>

        <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>
          {pharmaciesQuery.isLoading ? (
            <Skeleton variant="text" width={120} />
          ) : (
            <>{rows.length} {rows.length === 1 ? 'pharmacy' : 'pharmacies'} shown</>
          )}
        </Typography>

        <Box sx={{ display: 'flex', justifyContent: 'flex-start' }}>
          <CustomButton variant="outline" size="sm" onClick={onCancel}>
            Close
          </CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}
