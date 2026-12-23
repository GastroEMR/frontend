import { Box, Typography } from '@mui/material';
import dayjs from '../../../../lib/dayjs';
import { DATE_FORMAT, formatPhone } from '../../../../lib/formatters';
import { palette } from '../../../../theme/palette';
import { addressLines, type PracticeLocation } from '../../types';
import MasterDetailDrawer, {
  DetailLines,
  DetailRow,
  DetailSection,
} from '../settings-detail-drawer';
import StatusChip from '../master-components/master-status-chip';

export interface ViewLocationDrawerProps {
  /** The row to show. `null` closes the drawer — there is nothing to display. */
  location: PracticeLocation | null;
  onClose: () => void;
}

/** The identifier fields, in the order the edit form lists them. */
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

/** One line per entry, or a muted note when the list is empty. */
function ListOrNone({ items, emptyLabel }: { items: string[]; emptyLabel: string }) {
  if (items.length === 0) {
    return (
      <Typography component="span" sx={{ fontSize: 14, color: palette.text.disabled }}>
        {emptyLabel}
      </Typography>
    );
  }

  return (
    <Box>
      {items.map((item) => (
        <Typography key={item} sx={{ fontSize: 14, lineHeight: 1.6 }}>
          {item}
        </Typography>
      ))}
    </Box>
  );
}

const formatDate = (iso: string) => (iso ? dayjs(iso).format(DATE_FORMAT) : '');

/**
 * Read-only detail view for a single location.
 *
 * Worth having beside an edit page that already shows every field: the form is
 * sixty inputs across two columns, and "what is this location's NPI" should not
 * mean opening something that can be saved by accident.
 */
export default function ViewLocationDrawer({ location, onClose }: ViewLocationDrawerProps) {
  const lines = location ? addressLines(location.address) : [];

  /*
   * Every identifier, filled or not.
   *
   * It used to list only the ones with a value, which made this the single
   * section that changed shape per record — and left the reader unable to tell
   * "no CLIA number recorded" from "this view does not show CLIA numbers". The
   * blanks are the answer to a question somebody is asking.
   */
  const identifiers = location
    ? IDENTIFIER_LABELS.map(({ key, label }) => ({ label, value: location.identifiers[key] }))
    : [];

  return (
    <MasterDetailDrawer
      open={location !== null}
      title="Location Details"
      onClose={onClose}
      width={{ xs: '100vw', sm: '90vw', md: '560px' }}
    >
      {location && (
        <>
          <DetailSection title="Location">
            <DetailRow label="Name">
              {/* The swatch beside the name, because the colour is what this
                  location looks like on a schedule — not a separate fact. */}
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                {location.color && (
                  <Box
                    sx={{
                      width: 14,
                      height: 14,
                      flexShrink: 0,
                      borderRadius: '3px',
                      backgroundColor: location.color,
                      boxShadow: 'inset 0 0 0 1px rgba(0, 0, 0, 0.12)',
                    }}
                  />
                )}
                <Box component="span" sx={{ fontWeight: 600, color: palette.primary['80'] }}>
                  {location.name}
                </Box>
              </Box>
            </DetailRow>

            <DetailRow label="Status">
              <StatusChip status={location.status} />
            </DetailRow>

            {/* The swatch beside the name shows it; this shows what it *is*,
                which is the value someone copies into a schedule filter. */}
            <DetailRow label="Color">{location.color}</DetailRow>

            <DetailRow label="Business Unit">{location.businessUnit}</DetailRow>

            <DetailRow label="Place of Service">{location.placeOfService}</DetailRow>

            <DetailRow label="Description">{location.description}</DetailRow>

            {/* Stated either way rather than shown only when true: "specimens
                are run here" is as much a fact as the opposite, and a missing
                row cannot be told from a field nobody set. */}
            <DetailRow label="Outside Lab">{location.isOutsideLab ? 'Yes' : 'No'}</DetailRow>

            <DetailRow label="Tax Rate">{`${location.taxRate}%`}</DetailRow>
          </DetailSection>

          <DetailSection title="Contact">
            <DetailRow label="Contact Person">
              {[location.contactFirstName, location.contactMiddleName, location.contactLastName]
                .filter(Boolean)
                .join(' ')}
            </DetailRow>

            <DetailRow label="Numbers">
              <ListOrNone
                items={location.contactNumbers.map((row) => `${row.type}: ${formatPhone(row.number)}`)}
                emptyLabel="No numbers recorded"
              />
            </DetailRow>

            <DetailRow label="Direct Address">{location.directAddress}</DetailRow>
          </DetailSection>

          <DetailSection title="Address">
            {/* An empty string rather than an empty element, so a location with
                nothing on file falls through to the shared em dash. */}
            <DetailRow label="Located at">
              {lines.length > 0 ? <DetailLines lines={lines} /> : ''}
            </DetailRow>
          </DetailSection>

          <DetailSection title="Billing">
            {/* Not falling back to the location's name: in a read-only view that
                  reads as a stored value, and the reader cannot tell whether a
                  facility name was ever set. Blank says so. */}
              <DetailRow label="Facility Name">{location.facilityName}</DetailRow>

            <DetailRow label="Billing Types">
              <ListOrNone
                items={location.billingTypes.map((row) => `${row.businessUnit}: ${row.billingType}`)}
                emptyLabel="None set"
              />
            </DetailRow>

            <DetailRow label="Cost Centers">
              <ListOrNone
                items={location.costCenters.map((row) => {
                  const from = formatDate(row.effectiveDate);
                  const to = formatDate(row.expirationDate);
                  // An open-ended centre has no expiry, and saying "ongoing" is
                  // clearer than a dangling dash.
                  const period = from ? ` (${from} – ${to || 'ongoing'})` : '';
                  return `${row.name}${period}`;
                })}
                emptyLabel="None set"
              />
            </DetailRow>
          </DetailSection>

          <DetailSection title="Identifiers">
            {identifiers.map((entry) => (
              <DetailRow key={entry.label} label={entry.label}>
                {/* Monospace: these are read off a payer letter and compared
                    character by character, which proportional type makes
                    harder. An empty one falls through to `DetailRow`'s em
                    dash. */}
                {entry.value ? (
                  <Box component="span" sx={{ fontFamily: 'monospace', fontSize: 13 }}>
                    {entry.value}
                  </Box>
                ) : undefined}
              </DetailRow>
            ))}
          </DetailSection>

          <DetailSection title="Connections">
            <DetailRow label="Users">
              <ListOrNone
                items={location.users.map((row) =>
                  [row.firstName, row.middleName, row.lastName].filter(Boolean).join(' '),
                )}
                emptyLabel="Nobody assigned"
              />
            </DetailRow>

            <DetailRow label="Interface Mappings">
              <ListOrNone
                items={location.connectionMappings.map(
                  (row) => `${row.interfaceName}: ${row.vendorItem}`,
                )}
                emptyLabel="None mapped"
              />
            </DetailRow>

            <DetailRow label="DFT Billing Types">
              <ListOrNone
                items={location.dftBillingTypes.map((row) => `${row.source}: ${row.billingType}`)}
                emptyLabel="None set"
              />
            </DetailRow>
          </DetailSection>
        </>
      )}
    </MasterDetailDrawer>
  );
}
