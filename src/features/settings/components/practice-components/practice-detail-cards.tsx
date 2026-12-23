import { Box, Typography } from '@mui/material';
import { formatPhone } from '../../../../lib/formatters';
import { palette } from '../../../../theme/palette';
import { addressLines, type PracticeProfile } from '../../types';
import PracticeOfficeHoursList from './practice-office-hours-list';
import { PracticeCard, PracticeField } from './practice-view-parts';

/**
 * The two right-hand cards.
 *
 * Both are two columns on a wide screen and one below `md`. The split is not
 * cosmetic: each card holds two groups that are read independently — how to
 * reach the practice versus when it is open, what it bills as versus what it is
 * registered as — so the column break falls where the subject changes.
 */

export function PracticeBasicInformationCard({ profile }: { profile: PracticeProfile }) {
  const billingLines = addressLines(profile.billingAddress);

  return (
    <PracticeCard title="Basic Information">
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' },
          columnGap: 4,
        }}
      >
        <Box>
          <PracticeField label="Practice Fax Number">{formatPhone(profile.faxNumber)}</PracticeField>
          <PracticeField label="EHR System">{profile.ehrSystem}</PracticeField>
          <PracticeField label="Billing Address">
            {billingLines.length > 0 ? billingLines.join(', ') : ''}
          </PracticeField>
        </Box>

        <Box>
          <Typography
            sx={{ fontSize: 13, color: palette.text.secondary, lineHeight: 1.6, py: 0.875 }}
          >
            Practice Office Hours
          </Typography>
          <PracticeOfficeHoursList hours={profile.officeHours} />
        </Box>
      </Box>

      {/* Full width beneath both columns: it is a paragraph, and a paragraph in
          a half-width column wraps every four or five words. */}
      <Box sx={{ mt: 1 }}>
        <PracticeField label="Practice Information">{profile.information}</PracticeField>
      </Box>
    </PracticeCard>
  );
}

export function PracticeBillingCard({ profile }: { profile: PracticeProfile }) {
  return (
    <PracticeCard title="Billing">
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' },
          columnGap: 4,
        }}
      >
        {/* Left: how this entity bills. Right: what it is registered as. */}
        <Box>
          <PracticeField label="Billing Type">{profile.billingType}</PracticeField>
          <PracticeField label="Claim Form">{profile.claimForm}</PracticeField>
          <PracticeField label="Place of Service">{profile.placeOfService}</PracticeField>
          <PracticeField label="Fee Schedule">{profile.feeSchedule}</PracticeField>
          <PracticeField label="Taxonomy Code">{profile.taxonomyCode}</PracticeField>
        </Box>

        <Box>
          <PracticeField label={`Tax ID (${profile.taxIdType === 'S' ? 'SSN' : 'EIN'})`}>{profile.taxId}</PracticeField>
          {/* Both of the next two are legitimately empty on one entity or the
              other, which is exactly what the em dash is there to say. */}
          <PracticeField label="CMS Certification Number">
            {profile.cmsCertificationNumber}
          </PracticeField>
          <PracticeField label="CLIA Number">{profile.cliaNumber}</PracticeField>
          <PracticeField label="Accepts Assignment">
            {profile.acceptsAssignment ? 'Yes' : 'No'}
          </PracticeField>
          {profile.idQualifiers.length > 0 && (
            <PracticeField label="Other Identifiers">
              {profile.idQualifiers.map((entry) => (
                <Typography key={entry.id} sx={{ fontSize: 14, lineHeight: 1.6 }}>
                  {entry.qualifier}: {entry.number}
                </Typography>
              ))}
            </PracticeField>
          )}
        </Box>
      </Box>
    </PracticeCard>
  );
}
