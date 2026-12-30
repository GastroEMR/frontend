import { useState } from 'react';
import { Box } from '@mui/material';
import { CustomInput, CustomLabel, CustomSelect } from '../../../components/common';
import { FIELDS, FIELD_LABEL, type DirectoryProvider } from '../data/provider-update';
import { DIRECTORY, inRadius, specialtiesOf } from '../hooks/use-provider-update';

const fieldsSx = { display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 };

/**
 * Select a provider from the area directory and the fields fill in: for a self-referred patient, or a referral with no
 * referring provider. Nothing is typed. `radius` is the directory's reach in miles; `onPick` gets the provider chosen.
 */
export default function ProviderDirectoryPicker({ radius, onPick }: { radius: number; onPick: (provider: DirectoryProvider | undefined) => void }) {
  const [specialty, setSpecialty] = useState('');
  const [npi, setNpi] = useState('');
  const offered = inRadius(DIRECTORY, radius, specialty);
  const picked = offered.find((entry) => entry.npi === npi);
  const pick = (next: string) => { setNpi(next); onPick(offered.find((entry) => entry.npi === next)); };
  const filled = (label: string, value = '') => (
    <Box key={label}>
      <CustomLabel label={label} />
      <CustomInput name={`directory-${label}`} placeholder="Fills in from the directory" value={value} disableField onChange={() => undefined} />
    </Box>
  );
  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <Box sx={fieldsSx}>
        <Box>
          <CustomLabel label="Specialty" />
          <CustomSelect
            name="directory-specialty" placeholder="All specialties" ariaLabel="Specialty" value={specialty} searchable={false}
            items={specialtiesOf(DIRECTORY).map((value) => ({ value, label: value }))} onChange={(event) => { setSpecialty(String(event.target.value)); pick(''); }}
          />
        </Box>
        <Box>
          <CustomLabel label="Provider" isRequired />
          <CustomSelect
            name="directory-provider" placeholder={`Within ${radius} miles of the office`} ariaLabel="Provider" value={npi} enableDeselect={false}
            items={offered.map((entry) => ({ value: entry.npi, label: `${entry.name} · ${entry.specialty} · ${entry.miles} mi` }))} onChange={(event) => pick(String(event.target.value))}
          />
        </Box>
      </Box>
      <Box sx={fieldsSx}>
        {filled('Practice', picked?.practice)}
        {filled('NPI', picked?.npi)}
        {FIELDS.map((field) => filled(FIELD_LABEL[field], picked?.[field]))}
      </Box>
    </Box>
  );
}
