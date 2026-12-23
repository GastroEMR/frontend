import { Box } from '@mui/material';
import { PATIENT_STATUS_TONE } from '../../constants/patient-directory-constants';
import type { ChartPatient } from '../../types';
import PatientToneChip from '../patient-add-components/patient-tone-chip';
import { ChartSection, FieldGrid, ItemList } from './chart-primitives';
import { listsRowSx } from './patient-chart-styles';

/** A contact skipped at registration reads with the reason given. */
const withNote = (value: string, note: string) => (note ? `${value} — ${note}` : value);

/** Profile Info: the registration record, read back in the prototype's order. */
export default function ProfileInfoTab({ patient }: { patient: ChartPatient }) {
  return (
    <>
      <ChartSection title="Patient Basic Details">
        <FieldGrid
          fields={[
            { label: 'Full name', value: patient.fullName },
            { label: 'Preferred name', value: patient.preferredName },
            { label: 'Previous name', value: patient.previousName },
            { label: 'Date of birth', value: patient.dobLabel },
            { label: 'Birth sex', value: patient.birthSex },
            { label: 'Social Security Number', value: patient.ssnMasked },
          ]}
        />
      </ChartSection>

      <ChartSection title="Contact & Address Details">
        <FieldGrid
          fields={[
            { label: 'Mobile phone', value: withNote(patient.mobilePhone, patient.mobileNote) },
            { label: 'Home phone', value: patient.homePhone },
            { label: 'Work phone', value: patient.workPhone },
            { label: 'Email', value: withNote(patient.email, patient.emailNote) },
            { label: 'Contact preference', value: patient.contactPreference },
            { label: 'Preferred language', value: patient.language },
            { label: 'Address', value: patient.address, wide: true },
          ]}
        />
      </ChartSection>

      {/* Only on a chart that has one — in practice a minor's; an adult is their own guarantor. */}
      {patient.guarantor && (
        <ChartSection title="Guarantor">
          <FieldGrid
            fields={[
              { label: 'Full name', value: patient.guarantor.name },
              { label: 'Relationship', value: patient.guarantor.relationship },
              { label: 'Date of birth', value: patient.guarantor.dob },
              { label: 'Phone', value: patient.guarantor.phone },
              { label: 'Email', value: patient.guarantor.email },
              { label: 'Address', value: patient.guarantor.address, wide: true },
            ]}
          />
        </ChartSection>
      )}

      <ChartSection title="Demographics">
        <FieldGrid
          fields={[
            { label: 'Patient type', value: patient.patientType },
            { label: 'Nationality', value: patient.nationality },
            { label: 'Race', value: patient.race },
            { label: 'Ethnicity', value: patient.ethnicity },
            { label: 'Tribal affiliation', value: patient.tribalAffiliation },
            { label: 'Marital status', value: patient.maritalStatus },
            { label: 'Sexual orientation', value: patient.sexualOrientation },
            { label: 'Gender Identity', value: patient.genderIdentity },
            { label: 'Pronouns', value: patient.pronouns },
            { label: 'Sex for clinical use', value: patient.sexForClinicalUse },
          ]}
        />
      </ChartSection>

      <ChartSection title="Registration Details">
        <FieldGrid
          fields={[
            { label: 'Record number', value: patient.mrn },
            {
              label: 'Record status',
              value: <PatientToneChip label={patient.status} tone={PATIENT_STATUS_TONE[patient.status]} />,
            },
            { label: 'Preferred clinical lab', value: patient.preferredLab },
            { label: 'Opted out of Text to Pay' },
            { label: 'Opted out of portal reminders' },
            { label: 'Notes', wide: true },
          ]}
        />
      </ChartSection>

      <ChartSection title="Information Sharing">
        <FieldGrid
          fields={[
            { label: 'Privacy policy acknowledged', value: patient.sharing.privacyPolicy },
            { label: 'Protect data', value: patient.sharing.protectData },
            { label: 'Medication history import', value: patient.sharing.medicationHistory },
            { label: 'CAHPS state restriction', value: patient.sharing.cahps },
            { label: 'Resides in nursing home', value: patient.sharing.residesInNursingHome },
            { label: 'Incarcerated', value: patient.sharing.incarcerated },
            { label: 'Declines care reminders', value: patient.sharing.declinesReminders },
            { label: 'Excluded from financial reports', value: patient.sharing.excludedFromReports },
          ]}
        />
      </ChartSection>

      <ChartSection title="Chart accessible only by">
        <FieldGrid fields={[{ label: 'Restricted to', value: 'Everyone', wide: true }]} />
      </ChartSection>

      <Box sx={listsRowSx}>
        <ChartSection title="Providers">
          <ItemList
            emptyText="No providers on file."
            items={patient.providers.map((row) => ({
              key: row.uuid,
              title: row.name,
              chip: <PatientToneChip label={row.role} tone="neutral" />,
              meta: [`${row.specialty} · ${row.phone}`, row.email],
            }))}
          />
        </ChartSection>

        <ChartSection title="Pharmacies">
          <ItemList
            emptyText="No pharmacies on file."
            items={patient.pharmacies.map((row) => ({
              key: row.uuid,
              title: row.name,
              chip: row.isPreferred ? <PatientToneChip label="Primary" tone="informative" /> : undefined,
              meta: [row.address, row.phone],
            }))}
          />
        </ChartSection>

        <ChartSection title="Support Persons">
          <ItemList
            emptyText="No support persons on file."
            items={patient.supportPersons.map((row, index) => ({
              key: `${row.name}-${index}`,
              title: row.name,
              chip: (
                <>
                  {row.isEmergency && <PatientToneChip label="Emergency" tone="warning" />}
                  {row.isHipaa && <PatientToneChip label="HIPAA" tone="informative" />}
                </>
              ),
              meta: [row.relationship, `${row.phone} · ${row.email}`],
            }))}
          />
        </ChartSection>
      </Box>
    </>
  );
}
