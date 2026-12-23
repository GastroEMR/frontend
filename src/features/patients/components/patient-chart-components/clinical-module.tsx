import { Box, Skeleton, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import PrintOutlinedIcon from '@mui/icons-material/PrintOutlined';
import { CustomButton } from '../../../../components/common';
import PermissionGate from '../../../auth/components/permission-gate';
import { DATE_FORMAT, TIME_FORMAT, formatDate } from '../../../../lib/formatters';
import { usePatientsMedicationsActiveList } from '../../../../sdk/patients';
import type { ClinicalMedication } from '../../../../sdk/schemas';
import { clinicTime } from '../../../schedule';
import { SettingsToneChip } from '../../../settings';
import { RECALL_STATUS_META } from '../../../tasks';
import {
  ALLERGY_SEVERITY_TONE,
  BLANK,
  CONDITION_STATUS_TONE,
  DIAGNOSIS_STATUS_TONE,
  PRIORITY_TONE,
  SOCIAL_QUESTIONS,
  byConditionStatus,
  type ChartSectionId,
} from '../../constants/patient-chart-constants';
import { chartSectionPath } from '../../hooks/use-chart-section';
import { usePatientAllergies } from '../../hooks/use-patient-allergies';
import { usePatientAppointments } from '../../hooks/use-patient-appointments';
import { usePatientDiagnoses } from '../../hooks/use-patient-diagnoses';
import { MED_SOURCE } from '../../hooks/use-patient-medications';
import { usePatientMedicalHistory, usePatientSocialHistory, usePatientSurgicalHistory } from '../../hooks/use-patient-history';
import { labOrderStatus, usePatientLabOrders } from '../../hooks/use-patient-lab-orders';
import { usePatientAlertNotes, usePatientNotes } from '../../hooks/use-patient-notes';
import { usePatientRecalls } from '../../hooks/use-patient-recalls';
import { usePatientVitals } from '../../hooks/use-patient-vitals';
import type { ChartPatient } from '../../types';
import PatientToneChip from '../patient-add-components/patient-tone-chip';
import { ChartCard, ItemList, ModuleFrame, type ChartItem } from './chart-primitives';
import { clinicalColumnSx, clinicalGridSx, pairListSx } from './patient-chart-styles';

/** What a card glances at — its section's View All has the rest. */
const GLANCE = { page: 1, page_size: 5 };/** Every social answer: the title counts how many questions have one. */
const ALL_SOCIAL = { page: 1, page_size: 100 };
/** Recalls still waiting on a booking — booked and cancelled ones are done. */
const OPEN_RECALLS = 'overdue,due,upcoming,letter_sent';
/** The next visits, soonest first, without cancelled or no-show ones. */
const NEXT_VISITS = { ordering: 'start_datetime', hide_cancelled: true };
const SOCIAL_QUESTION_COUNT = Object.keys(SOCIAL_QUESTIONS).length;

function CardBody({ loading, items, emptyText }: { loading: boolean; items: ChartItem[]; emptyText: string }) {
  if (loading) return <Skeleton variant="rounded" height={48} />;
  return <ItemList items={items} emptyText={emptyText} />;
}

/** Current (triage), infusion or procedure: the card shows where it came from and the visit. */
const activeMedItem = (m: ClinicalMedication): ChartItem => ({
  key: m.key,
  title: [m.name, m.dose].filter(Boolean).join(' '),
  chip: <PatientToneChip label={MED_SOURCE[m.source]} tone={m.source === 'triage' ? 'informative' : 'neutral'} />,
  meta: [
    // Name, dose and route (KAN-124 AC1) — a current medication's frequency too.
    [m.phase, m.source === 'triage' && m.frequency, m.route].filter(Boolean).join(' · '),
    `${formatDate(m.visit_date)}${m.visit_type ? ` · ${m.visit_type}` : ''}`,
  ].filter(Boolean),
});

/** Label – value rows (vitals, social history). */
function Pairs({ loading, rows, emptyText }: { loading: boolean; rows: [string, string][]; emptyText: string }) {
  if (loading) return <Skeleton variant="rounded" height={48} />;
  if (rows.length === 0) return <ItemList items={[]} emptyText={emptyText} />;
  return (
    <Box sx={pairListSx}>
      {rows.map(([label, value], index) => (
        <Box key={`${label}-${index}`} sx={{ display: 'contents' }}>
          <Typography component="span">{label}</Typography>
          <Typography component="span">{value}</Typography>
        </Box>
      ))}
    </Box>
  );
}

/**
 * Clinical (design `patient-chart.html#profile-clinical`): a read-only glance
 * at the whole record, one card per chart section, each reading the same API
 * as the section it links to with View All.
 *
 * ponytail: the design's Recommendations, Implantable
 * Devices, Family History, Immunizations and Dx Studies cards are left out —
 * nothing in the backend records them yet. Add each card with its table.
 */
export default function ClinicalModule({ patient }: { patient: ChartPatient }) {
  const navigate = useNavigate();
  const viewAll = (section: ChartSectionId, tab = '') => () => navigate(chartSectionPath(patient.uuid, section, tab));

  const notes = usePatientNotes(patient.uuid, { page: 1, page_size: 3 });
  const alerts = usePatientAlertNotes(patient.uuid);
  // Face sheet = current problems and allergies, open recalls and real upcoming
  // visits; each card's View All still lists everything.
  const diagnoses = usePatientDiagnoses(patient.uuid, 'Active', GLANCE);
  const allergies = usePatientAllergies(patient.uuid, 'Active', GLANCE);
  const orders = usePatientLabOrders(patient.uuid, '', GLANCE);
  const recalls = usePatientRecalls(patient.uuid, GLANCE, OPEN_RECALLS);
  const appointments = usePatientAppointments(patient.uuid, 'upcoming', { page: 1, page_size: 3 }, NEXT_VISITS);
  const vitals = usePatientVitals(patient.uuid, undefined, { page: 1, page_size: 1 });
  const medical = usePatientMedicalHistory(patient.uuid, GLANCE);
  const surgical = usePatientSurgicalHistory(patient.uuid, GLANCE);
  const social = usePatientSocialHistory(patient.uuid, ALL_SOCIAL);
  const activeMeds = usePatientsMedicationsActiveList(patient.uuid, GLANCE, { query: { enabled: !!patient.uuid } });

  const latestVital = vitals.vitals[0];
  const answered = new Set(social.rows.map((row) => row.problemType)).size;
  const medicalRows = byConditionStatus(medical.rows);

  return (
    <ModuleFrame
      title="Clinical"
      actions={
        <PermissionGate permission="chart.print_chart">
          <CustomButton variant="outline" size="sm" icon={<PrintOutlinedIcon sx={{ fontSize: 16 }} />} onClick={() => window.print()}>
            Print Chart
          </CustomButton>
        </PermissionGate>
      }
    >
      <Box sx={clinicalGridSx}>
        <Box sx={clinicalColumnSx}>
          <ChartCard title="Summary / Notes" emptyText="" onViewAll={viewAll('notes')}>
            <CardBody
              loading={notes.isLoading}
              emptyText="No notes yet."
              items={notes.notes.map((n) => ({ key: n.uuid, title: n.text, meta: [`${n.author} · ${n.date}`] }))}
            />
          </ChartCard>
          <ChartCard title="Alerts" emptyText="" onViewAll={viewAll('notes', 'alerts')}>
            <CardBody
              loading={alerts.isLoading}
              emptyText="No active alerts."
              items={alerts.activeAlerts.map((a) => ({
                key: a.uuid,
                title: a.text,
                chip: <PatientToneChip label={a.priority} tone={PRIORITY_TONE[a.priority]} />,
                meta: [],
              }))}
            />
          </ChartCard>
          <ChartCard title="Problems / Diagnoses" emptyText="" onViewAll={viewAll('diagnoses')}>
            <CardBody
              loading={diagnoses.isLoading}
              emptyText="No problems or diagnoses recorded."
              items={diagnoses.rows.map((d) => ({
                key: d.uuid,
                title: `${d.code} - ${d.description}`,
                chip: <PatientToneChip label={d.status} tone={DIAGNOSIS_STATUS_TONE[d.status] ?? 'neutral'} />,
                meta: [`Onset Date - ${formatDate(d.onsetDate)}`],
              }))}
            />
          </ChartCard>
          <ChartCard title="Active Medications" emptyText="" onViewAll={viewAll('medication')}>
            <CardBody
              loading={activeMeds.isLoading}
              emptyText="No active medications."
              items={(activeMeds.data?.data.results ?? []).map(activeMedItem)}
            />
          </ChartCard>
          <ChartCard title="Allergies" emptyText="" onViewAll={viewAll('allergies')}>
            <CardBody
              loading={allergies.isLoading}
              emptyText="No known allergies recorded."
              items={allergies.rows.map((a) => ({
                key: a.uuid,
                title: a.type ? `${a.type} : ${a.allergen}` : a.allergen,
                chip: a.severity ? <PatientToneChip label={a.severity} tone={ALLERGY_SEVERITY_TONE[a.severity] ?? 'neutral'} /> : undefined,
                meta: [a.reaction && `Reaction - ${a.reaction}`, `Onset Date - ${formatDate(a.onsetDate)}`],
              }))}
            />
          </ChartCard>
        </Box>

        <Box sx={clinicalColumnSx}>
          <ChartCard title="Medical Orders" emptyText="" onViewAll={viewAll('orders')}>
            <CardBody
              loading={orders.isLoading}
              emptyText="No orders placed."
              items={orders.rows.map((o) => {
                const status = labOrderStatus(o);
                return {
                  key: o.uuid,
                  title: `Lab : ${o.tests.map((t) => t.name).join(', ') || o.name}`,
                  chip: <PatientToneChip label={status} tone={status === 'Received' ? 'positive' : 'warning'} />,
                  meta: [`Ordered - ${formatDate(o.recordedDate)}`],
                };
              })}
            />
          </ChartCard>
          {/* The Tasks workspace picks its tab from `?tab=`, not a path segment. */}
          <ChartCard title="Recalls" emptyText="" onViewAll={() => navigate(`${chartSectionPath(patient.uuid, 'tasks')}?tab=recalls`)}>
            <CardBody
              loading={recalls.isLoading}
              emptyText="No recalls scheduled."
              items={recalls.rows.map((r) => ({
                key: r.uuid,
                title: r.recall_type.name,
                chip: <SettingsToneChip label={RECALL_STATUS_META[r.display_status].label} tone={RECALL_STATUS_META[r.display_status].tone} />,
                meta: [`Due - ${formatDate(r.due_date)}`],
              }))}
            />
          </ChartCard>
          <ChartCard title="Future Appointments" emptyText="" onViewAll={viewAll('appointments')}>
            <CardBody
              loading={appointments.isLoading}
              emptyText="No upcoming appointments."
              items={appointments.rows.map((a) => ({
                key: a.uuid,
                title: clinicTime(a.start_datetime, a.timezone).format(`dddd, ${DATE_FORMAT} · ${TIME_FORMAT}`),
                meta: [[a.appointment_type?.name, a.provider.name].filter(Boolean).join(' : ')],
              }))}
            />
          </ChartCard>
          <ChartCard title={latestVital ? `Vitals (${latestVital.date})` : 'Vitals'} emptyText="" onViewAll={viewAll('vitals')}>
            <Pairs
              loading={vitals.isLoading}
              emptyText="No vitals recorded."
              rows={
                latestVital
                  ? [
                      ['Blood pressure', latestVital.bloodPressure],
                      ['Pulse', latestVital.pulse],
                      ['Height', latestVital.height],
                      ['Weight', latestVital.weight],
                      ['BMI', latestVital.bmi],
                      ['Pain', latestVital.pain],
                    ]
                  : []
              }
            />
          </ChartCard>
        </Box>

        <Box sx={clinicalColumnSx}>
          <ChartCard title="Past Medical History" emptyText="" onViewAll={viewAll('history', 'medical')}>
            <CardBody
              loading={medical.isLoading}
              emptyText="No past medical history recorded."
              items={medicalRows.map((m) => ({
                key: m.uuid,
                title: m.condition,
                chip: <PatientToneChip label={m.status} tone={CONDITION_STATUS_TONE[m.status] ?? 'neutral'} />,
                meta: [`Onset - ${formatDate(m.onsetDate)}`, m.note && `Note - ${m.note}`],
              }))}
            />
          </ChartCard>
          <ChartCard title="Surgical History" emptyText="" onViewAll={viewAll('history', 'surgical')}>
            <CardBody
              loading={surgical.isLoading}
              emptyText="No surgical history recorded."
              items={surgical.rows.map((s) => ({
                key: s.uuid,
                title: s.date ? `${s.procedure} : ${formatDate(s.date)}` : s.procedure,
                meta: [s.surgeon || s.facility ? `Performed by - ${[s.surgeon, s.facility].filter(Boolean).join(', ')}` : ''],
              }))}
            />
          </ChartCard>
          <ChartCard
            title={social.rows.length ? `Social History (${answered} of ${SOCIAL_QUESTION_COUNT} answered)` : 'Social History'}
            emptyText=""
            onViewAll={viewAll('history', 'social')}
          >
            <Pairs
              loading={social.isLoading}
              emptyText="No social history recorded."
              rows={social.rows.map((s) => [s.problemType, [s.response, s.quantity].filter(Boolean).join(' · ') || BLANK])}
            />
          </ChartCard>
        </Box>
      </Box>
    </ModuleFrame>
  );
}
