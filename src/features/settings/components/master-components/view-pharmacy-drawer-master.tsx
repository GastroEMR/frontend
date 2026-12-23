import { Link } from '@mui/material';
import { formatPhone } from '../../../../lib/formatters';
import { palette } from '../../../../theme/palette';
import { addressLines, type Pharmacy } from '../../types';
import MasterDetailDrawer, {
  DetailHeader,
  DetailLines,
  DetailRow,
  DetailSection,
} from '../settings-detail-drawer';
import StatusChip from './master-status-chip';

export interface ViewPharmacyDrawerProps {
  /** The row to show. `null` closes the drawer — there is nothing to display. */
  pharmacy: Pharmacy | null;
  onClose: () => void;
}

/**
 * Read-only detail view for a single pharmacy.
 *
 * Grouped the same way as the clinician drawer — identity, contact, address —
 * because both are looked up for the same three reasons.
 */
export default function ViewPharmacyDrawerMaster({
  pharmacy,
  onClose,
}: ViewPharmacyDrawerProps) {
  const lines = pharmacy ? addressLines(pharmacy) : [];

  return (
    <MasterDetailDrawer
      open={pharmacy !== null}
      title="Pharmacy Details"
      onClose={onClose}
    >
      {pharmacy && (
        <>
          <DetailHeader
            title={pharmacy.name}
            subtitle={pharmacy.type}
            status={<StatusChip status={pharmacy.status} />}
          />

          <DetailSection title="Pharmacy">
            <DetailRow label="RCopia ID">{pharmacy.rcopiaId}</DetailRow>

            {/* Blank when unanswered — "we have not asked" is not the same as
                "no", and the em dash says so without inventing an answer. */}
            <DetailRow label="Open 24 Hours">{pharmacy.open24Hours}</DetailRow>
          </DetailSection>

          <DetailSection title="Contact">
            <DetailRow label="Contact Person">{pharmacy.contactPerson}</DetailRow>

            <DetailRow label="Email">
              {pharmacy.email ? (
                // A mailto rather than plain text: this drawer is opened to get
                // in touch, so the address may as well be actionable.
                <Link
                  href={`mailto:${pharmacy.email}`}
                  sx={{ color: palette.primary['80'], wordBreak: 'break-all' }}
                >
                  {pharmacy.email}
                </Link>
              ) : (
                ''
              )}
            </DetailRow>

            <DetailRow label="Phone">{formatPhone(pharmacy.phone)}</DetailRow>

            {/* Still the way most scripts leave the building, so it sits beside
                the phone rather than below the address. */}
            <DetailRow label="Fax">{formatPhone(pharmacy.fax)}</DetailRow>
          </DetailSection>

          <DetailSection title="Address">
            {/* An empty string rather than an empty element, so a pharmacy with
                nothing on file falls through to the shared em dash. */}
            <DetailRow label="Address">
              {lines.length > 0 ? <DetailLines lines={lines} /> : ''}
            </DetailRow>
          </DetailSection>
        </>
      )}
    </MasterDetailDrawer>
  );
}
