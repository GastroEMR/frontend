import { formatPhone } from '../../../../lib/formatters';
import { addressLines, clinicianDisplayName, type Clinician } from '../../types';
import MasterDetailDrawer, {
  DetailHeader,
  DetailLines,
  DetailRow,
  DetailSection,
} from '../settings-detail-drawer';
import StatusChip from './master-status-chip';

export interface ViewClinicianDrawerProps {
  /** The row to show. `null` closes the drawer — there is nothing to display. */
  clinician: Clinician | null;
  onClose: () => void;
}

/**
 * Read-only detail view for a single clinician.
 *
 * Grouped into who they are, how to reach them and where they are: a flat list
 * of fourteen fields gives the reader no way to skip to the one they came for,
 * and a directory is almost always opened for one of those three reasons.
 */
export default function ViewClinicianDrawerMaster({
  clinician,
  onClose,
}: ViewClinicianDrawerProps) {
  const lines = clinician ? addressLines(clinician) : [];

  return (
    <MasterDetailDrawer
      open={clinician !== null}
      title="Clinician Details"
      onClose={onClose}
    >
      {clinician && (
        <>
          <DetailHeader
            title={clinicianDisplayName(clinician)}
            subtitle={clinician.clinicName}
            status={<StatusChip status={clinician.status} />}
          />

          <DetailSection title="Clinician">

            <DetailRow label="Title">{clinician.title}</DetailRow>

            <DetailRow label="Suffix">{clinician.suffix}</DetailRow>
          </DetailSection>

          <DetailSection title="Practice">
            <DetailRow label="Phone">{formatPhone(clinician.phone)}</DetailRow>

            {/* Fax belongs to the practice rather than to the person, which is
                why it sits here and not beside the phone in the header block. */}
            <DetailRow label="Fax">{formatPhone(clinician.fax)}</DetailRow>
          </DetailSection>

          <DetailSection title="Address">
            {/* An empty string rather than an empty element, so a clinician
                with nothing on file falls through to the shared em dash. */}
            <DetailRow label="Address">
              {lines.length > 0 ? <DetailLines lines={lines} /> : ''}
            </DetailRow>
          </DetailSection>
        </>
      )}
    </MasterDetailDrawer>
  );
}
