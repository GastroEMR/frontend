import { Box, Typography } from '@mui/material';
import { DATE_FORMAT, formatDate } from '../../../../lib/formatters';
import type { EncounterDetail } from '../../../../sdk/schemas';
import { clinicTime } from '../../../schedule/data/clinic-time';
import DocumentStep, { type DocumentFormProps } from '../document-step';
import Fact from '../fact';
import SpecForm from '../spec-form/spec-form';
import { sectionCardSx, sectionTitleSx } from '../styles';

/** Step 6, the front desk: the patient overview (read-only facts), readiness with the derived Aldrete line, discharge details, signature. */
export default function CheckoutStep({ encounter, onError, onSigned, onSuccess, onInfo, onWarning }: {
  encounter: EncounterDetail; onError: (m: string) => void; onSigned: () => void; onSuccess: (m: string) => void; onInfo: (m: string) => void; onWarning: (m: string) => void;
}) {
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
