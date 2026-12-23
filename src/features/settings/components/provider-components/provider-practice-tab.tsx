import { Box, Typography } from '@mui/material';
import ImageOutlinedIcon from '@mui/icons-material/ImageOutlined';
import { CardSkeleton, CustomSelect } from '../../../../components/common';
import { formatDate, formatPhone } from '../../../../lib/formatters';
import { palette } from '../../../../theme/palette';
import { useActiveLocationOptions } from '../../hooks/practice-hooks/practice-use-location-options';
import { addressLines, type PracticeLocation } from '../../types';
import { PracticeCard, PracticeChip, PracticeField } from '../practice-components/practice-view-parts';
import SettingsStackedField from '../settings-stacked-field';
import SettingsToneChip from '../settings-tone-chip';

export interface ProviderPracticeTabProps {
  /** Ids of the locations on this provider's record. */
  locationIds: string[];
  selectedId: string;
  onSelect: (id: string) => void;
}

/** A small table: headings, then rows, or one muted line when there are none. */
function MiniTable({
  columns,
  rows,
  emptyLabel,
}: {
  columns: string[];
  rows: string[][];
  emptyLabel: string;
}) {
  // Stacks below `sm`, where three or four equal columns leave nothing legible
  // in any of them; each cell then carries its own heading instead.
  const grid = {
    display: 'grid',
    gridTemplateColumns: {
      xs: '1fr',
      sm: `repeat(${columns.length}, minmax(0, 1fr))`,
    },
    gap: { xs: 0.5, sm: 1.5 },
  };

  return (
    <Box>
      <Box
        sx={{
          ...grid,
          display: { xs: 'none', sm: 'grid' },
          pb: 0.75,
          borderBottom: `1px solid ${palette.divider}`,
        }}
      >
        {columns.map((column) => (
          <Typography key={column} sx={{ fontSize: 12, fontWeight: 500, color: palette.text.secondary }}>
            {column}
          </Typography>
        ))}
      </Box>

      {rows.length === 0 ? (
        <Typography sx={{ py: 2, textAlign: 'center', fontSize: 13, color: palette.text.disabled }}>
          {emptyLabel}
        </Typography>
      ) : (
        rows.map((row) => (
          <Box
            key={row.join('|')}
            sx={{
              ...grid,
              py: 1,
              // Stacked, the rows need a line between them to read as rows.
              borderBottom: { xs: `1px solid ${palette.divider}`, sm: 'none' },
              '&:last-of-type': { borderBottom: 'none' },
            }}
          >
            {row.map((cell, index) => (
              <Box key={columns[index]} sx={{ minWidth: 0 }}>
                <Typography
                  sx={{
                    display: { xs: 'block', sm: 'none' },
                    fontSize: 12,
                    fontWeight: 500,
                    color: palette.text.secondary,
                  }}
                >
                  {columns[index]}
                </Typography>
                <Typography sx={{ fontSize: 14 }}>{cell || '—'}</Typography>
              </Box>
            ))}
          </Box>
        ))
      )}
    </Box>
  );
}

/** Cards stacked in one half of a two-column split. */
const COLUMN = { display: 'flex', flexDirection: 'column', gap: 1.25, minWidth: 0 } as const;

/** The identifiers worth showing, in the order a biller reads them. */
const IDENTIFIER_LABELS: { key: keyof PracticeLocation['identifiers']; label: string }[] = [
  { key: 'locationNpi', label: 'Location NPI' },
  { key: 'cliaNumber', label: 'CLIA Number' },
  { key: 'stateId', label: 'State ID' },
  { key: 'immunizationRegistryId', label: 'Immunization Registry ID' },
  { key: 'immunizationLocationId', label: 'Immunization Location ID' },
  { key: 'syndromicSurveillanceId', label: 'Syndromic Surveillance ID' },
  { key: 'externalErxLocationId', label: 'External eRX Location ID' },
  { key: 'location340bId', label: '340B Location ID' },
  { key: 'cahpsId', label: 'CAHPS ID' },
  { key: 'ccn', label: 'CCN' },
  { key: 'ccnName', label: 'CCN Name' },
];

/**
 * The locations on this provider's record, one at a time.
 *
 * A switcher rather than a list: a provider works at two or three sites and the
 * question is always "what are the details *here*" — stacking every site's full
 * record would make you scroll past two to reach the third.
 */
export default function ProviderPracticeTab({
  locationIds,
  selectedId,
  onSelect,
}: ProviderPracticeTabProps) {
  /* Every location by id, active or not: an assignment made before a site was
   * switched off still has to render with its name rather than a bare uuid. */
  const { byId, isLoading } = useActiveLocationOptions();

  const locations = locationIds
    .map((id) => byId.get(id))
    .filter(Boolean) as PracticeLocation[];

  const location = locations.find((entry) => entry.id === selectedId) ?? locations[0];

  if (isLoading) {
    return (
      <Box aria-busy aria-label="Loading locations">
        <CardSkeleton fields={5} />
      </Box>
    );
  }

  if (!location) {
    return (
      <Typography sx={{ fontSize: 14, color: palette.text.secondary }}>
        No locations on this provider's record.
      </Typography>
    );
  }

  // Only the identifiers that have a value. Eleven rows of em dash is a form
  // with the labels left in, not a record.
  const identifiers = IDENTIFIER_LABELS.filter(({ key }) => location.identifiers[key]);

  return (
    <Box sx={{ height: '100%', minHeight: 0, overflowY: 'auto', px: 0.25, pb: 0.5 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 2, mb: 2 }}>
        <Box sx={{ width: { xs: '100%', sm: 340 } }}>
          <CustomSelect
            name="provider-location"
            placeholder="Select"
            value={location.id}
            items={locations.map((entry) => ({ value: entry.id, label: entry.name }))}
            onChange={(event) => onSelect(event.target.value)}
            bgWhite
            fontSize="14px"
          />
        </Box>
        <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>
          {locations.length} working {locations.length === 1 ? 'location' : 'locations'} on this
          provider&apos;s record
        </Typography>
      </Box>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: '320px minmax(0, 1fr)' },
          gap: 1.25,
          alignItems: 'start',
        }}
      >
        {/* Left: which place this is, and how to reach it. */}
        <PracticeCard>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              height: { xs: 96, md: 120 },
              mb: 2,
              borderRadius: '8px',
              backgroundColor: palette.neutral['05'],
            }}
          >
            <ImageOutlinedIcon sx={{ fontSize: 26, color: palette.text.disabled }} />
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, mb: 1 }}>
            {/* The swatch, because that is how this site is picked out on a
                schedule. */}
            <Box
              sx={{
                width: 26,
                height: 16,
                mt: 0.5,
                flexShrink: 0,
                borderRadius: '3px',
                backgroundColor: location.color || palette.neutral['20'],
                boxShadow: 'inset 0 0 0 1px rgba(0, 0, 0, 0.12)',
              }}
            />
            <Typography sx={{ fontSize: 16, fontWeight: 600, lineHeight: 1.4 }}>
              {location.name}
            </Typography>
          </Box>

          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 2 }}>
            <PracticeChip label={location.businessUnit} />
            <SettingsToneChip
              label={location.status === 'active' ? 'Active' : 'Inactive'}
              tone={location.status === 'active' ? 'positive' : 'negative'}
            />
          </Box>

          <SettingsStackedField label="Location NPI">{location.identifiers.locationNpi}</SettingsStackedField>
          <SettingsStackedField label="Contact Number">{formatPhone(location.contactNumbers[0]?.number)}</SettingsStackedField>
          <SettingsStackedField label="Direct Address">{location.directAddress}</SettingsStackedField>
          <SettingsStackedField label="Located at">
            {addressLines(location.address).map((line) => (
              <Typography key={line} sx={{ fontSize: 14, lineHeight: 1.6 }}>
                {line}
              </Typography>
            ))}
          </SettingsStackedField>
        </PracticeCard>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25, minWidth: 0 }}>
          <PracticeCard title="Basic Information">
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' },
                columnGap: 4,
              }}
            >
              <Box>
                <PracticeField label="Business Unit">{location.businessUnit}</PracticeField>
                <PracticeField label="Place of service">{location.placeOfService}</PracticeField>
                {/* Stated either way: "specimens are run here" is as much a fact
                    as the opposite. */}
                <PracticeField label="Outside Lab">
                  {location.isOutsideLab ? 'Yes' : 'No'}
                </PracticeField>
                <PracticeField label="Tax Rate">{`${location.taxRate.toFixed(2)} %`}</PracticeField>
              </Box>
              <Box>
                <PracticeField label="Contact Person">
                  {[location.contactFirstName, location.contactMiddleName, location.contactLastName]
                    .filter(Boolean)
                    .join(' ')}
                </PracticeField>
                {/* Falls back to the location name, which is what a claim uses
                    when no separate facility name is set. */}
                <PracticeField label="Facility Name">
                  {location.facilityName || location.name}
                </PracticeField>
              </Box>
            </Box>

            <PracticeField label="Description">{location.description}</PracticeField>
          </PracticeCard>

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', lg: 'repeat(2, minmax(0, 1fr))' },
              gap: 1.25,
              alignItems: 'start',
            }}
          >
            {/* Two independent columns, not grid rows: a grid row is as tall as
                its tallest card, which leaves a band of empty page under the
                shorter one. */}
            <Box sx={COLUMN}>
              <PracticeCard title="Contact Numbers">
                <MiniTable
                  columns={['Type', 'Contact Number']}
                  rows={location.contactNumbers.map((row) => [row.type, formatPhone(row.number)])}
                  emptyLabel="None recorded."
                />
              </PracticeCard>

              <PracticeCard title="Cost Centers">
                <MiniTable
                  columns={['Name', 'Effective', 'Expiration']}
                  rows={location.costCenters.map((row) => [
                    row.name,
                    row.effectiveDate ? formatDate(row.effectiveDate) : '',
                    // An open-ended centre has no expiry, and saying so beats a dash.
                    row.expirationDate ? formatDate(row.expirationDate) : 'ongoing',
                  ])}
                  emptyLabel="None recorded."
                />
              </PracticeCard>
            </Box>

            <Box sx={COLUMN}>
              <PracticeCard title="Billing type per business unit">
                <MiniTable
                  columns={['Business Unit', 'Billing Type']}
                  rows={location.billingTypes.map((row) => [row.businessUnit, row.billingType])}
                  emptyLabel="None recorded."
                />
              </PracticeCard>

              <PracticeCard title="Location ID's">
                {identifiers.length === 0 ? (
                  <Typography sx={{ fontSize: 13, color: palette.text.disabled }}>
                    None recorded.
                  </Typography>
                ) : (
                  identifiers.map(({ key, label }) => (
                    <PracticeField key={key} label={label}>
                      {location.identifiers[key]}
                    </PracticeField>
                  ))
                )}
              </PracticeCard>
            </Box>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
