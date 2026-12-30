import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { CustomCheckbox } from '../../../../components/common';
import { DATE_FORMAT, formatDate } from '../../../../lib/formatters';
import type { EncounterDetail } from '../../../../sdk/schemas';
import { HAS_TEXT_AGENT } from '../../../communication/hooks/use-text-agent';
import { TonePill } from '../../../referrals/components/referral-badges';
import { clinicTime } from '../../../schedule/data/clinic-time';
import DocumentStep, { type DocumentFormProps } from '../document-step';
import Fact from '../fact';
import SpecForm from '../spec-form/spec-form';
import { sectionCardSx, sectionTitleSx } from '../styles';

/** Step 6, the front desk: the patient overview (read-only facts), readiness with the derived Aldrete line, discharge details, signature. */
export default function CheckoutStep({ encounter, onError, onSigned, onSuccess, onInfo, onWarning }: {
  encounter: EncounterDetail; onError: (m: string) => void; onSigned: () => void; onSuccess: (m: string) => void; onInfo: (m: string) => void; onWarning: (m: string) => void;
}) {
  // The review request agent is a design on sample data: the box changes this screen only, and only for this visit.
  const [sendReview, setSendReview] = useState(true);
  const overview = (form: DocumentFormProps) => (
    <>
      <Box component="section" sx={sectionCardSx}>
        <Typography component="h3" sx={{ ...sectionTitleSx, mb: 1.25 }}>Patient Overview</Typography>
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(auto-fit, minmax(13rem, 1fr))' }}>
          <Fact label="Patient" value={encounter.patient.name} />
          <Fact label="MRN" value={encounter.patient.mrn} />
          <Fact label="Date of birth" value={formatDate(encounter.patient.date_of_birth)} />
          <Fact label="Procedure" value={encounter.procedure_name} />
          <Fact label="Endoscopist" value={encounter.provider.name} />
          <Fact label="Date of procedure" value={clinicTime(encounter.start_datetime, encounter.timezone).format(DATE_FORMAT)} />
        </Box>
      </Box>
      {HAS_TEXT_AGENT ? (
        <Box component="section" sx={sectionCardSx}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.25 }}>
            <Typography component="h3" sx={sectionTitleSx}>Review request</Typography>
            <TonePill tone="neutral" label="Simulated" />
          </Box>
          <CustomCheckbox
            checked={sendReview}
            label="Send the Google review link"
            supportingText={sendReview ? 'The patient gets one text or email with the link about 2 hours after check-out.' : 'Review link removed at check-out. No review request is sent for this visit. The next visit is asked as usual.'}
            onChange={setSendReview}
          />
        </Box>
      ) : null}
      <SpecForm {...form} after={form.signature} dob={encounter.patient.date_of_birth} />
    </>
  );
  return (
    <DocumentStep
      key="checkout" encounter={encounter} docKey="checkout" stepLabel="Patient check-out"
      renderForm={overview} onSigned={onSigned} onSuccess={onSuccess} onError={onError} onInfo={onInfo} onWarning={onWarning}
    />
  );
}
