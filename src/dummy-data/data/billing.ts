import dayjs from '../../lib/dayjs';
import { idOf, type Row } from '../fill';
import { rowsOf, type DummyArea } from '../server';
import { at, author, CPT, day, icdRef, PATIENTS, patientRef, PAYERS, pick, times } from './people';
import { appointmentRows, codeOf } from './schedule';

const money = (n: number) => n.toFixed(2);
const PRACTICE = idOf('GastroEMR Clinic');
const PRACTICE_REF = { uuid: PRACTICE, short_name: 'Clinic', name: 'GastroEMR Clinic', group_npi: '0000000000' };
const CLAIMS = '/api/billing/claims/';
const INVOICES = '/api/billing/invoices/';
const PAYMENTS = '/api/billing/payments/';
const REMITS = '/api/billing/remits/';
const COLLECTIONS = '/api/billing/collections/';

/** What billing works from: finished visits, newest first. */
const billedVisits = () => appointmentRows().filter((row) => codeOf(row) === 'completed' && String(row.start_datetime) < at(0, '00:00')).sort((a, b) => String(b.start_datetime).localeCompare(String(a.start_datetime)));
const procedureFor = (visit: Row, i: number) => (visit.care_type === 'procedure' ? pick(CPT.slice(0, 5), i) : visit.care_type === 'infusion' ? CPT[9] : pick(CPT.slice(6, 8), i));
/** The Clinic or the ASC, which is how billing names a location. */
const unitOf = (visit: Row) => (visit.location as Row).business_unit;
const visitDate = (visit: Row) => String(visit.start_datetime).slice(0, 10);

const CLAIM_STATUS = ['new', 'ready', 'submitted', 'accepted', 'processed', 'denied', 'scrub_error', 'ch_rejected', 'processed', 'submitted'];
const claimRows = () => billedVisits().slice(6, 46).map((visit, i): Row => {
  const [code, description, , fee] = procedureFor(visit, i);
  const status = pick(CLAIM_STATUS, i);
  const charge = Number(fee);
  const allowed = charge * 0.72;
  const paid = status === 'processed' ? allowed * 0.8 : 0;
  const owed = status === 'processed' ? allowed - paid : 0;
  const payer = pick(PAYERS, i);
  const patient = visit.patient as Row;
  const doctor = visit.provider as Row;
  const claim_number = `CLM-${20480 - i}`;
  const event = (kind: string, daysAfter: number, message: string): Row => ({ uuid: idOf(`${claim_number} ${kind}`), kind, status, source: 'System', message, codes: [], occurred_at: plusDays(visit, daysAfter), actor_name: author(3) });
  return {
    uuid: idOf(claim_number), claim_number, kind: visit.care_type === 'procedure' && i % 2 ? 'facility' : 'professional', status, patient, appointment: visit.uuid, appointment_type: visit.appointment_type, care_type: visit.care_type, service_date: visitDate(visit), practice: unitOf(visit), payer_name: payer.name, payer: payer.uuid,
    rendering_provider_name: doctor.name, payer_order: 'primary', policy_order: 'PRIMARY', frequency_code: '1', total_charge: money(charge), insurance_paid: money(paid), patient_responsibility: money(owed), expected_collection: money(allowed), claim_ageing_days: dayjs().diff(dayjs(String(visit.start_datetime)), 'day'),
    error_count: status === 'scrub_error' ? 1 : 0, submission_count: ['new', 'ready', 'scrub_error'].includes(status) ? 0 : 1, last_submitted_at: ['new', 'ready', 'scrub_error'].includes(status) ? null : plusDays(visit, 2), created_at: plusDays(visit, 1), updated_at: plusDays(visit, 3),
    pcn: claim_number, insurance: { uuid: idOf(`policy ${i}`), payer_name: payer.name, member_id: `DEMO${200100 + i}`, coverage_order: 'Primary', insurance_plan: 'PPO', group_number: 'G-410' }, payerid: payer.payer_id, payer_uuid: payer.uuid, rendering_provider: { uuid: doctor.uuid, name: doctor.name, npi: '0000000000' },
    service_location: visit.location, billing_practice: PRACTICE_REF, patient_paid: '0.00', adjusted: money(status === 'processed' ? charge - allowed : 0), scrub_errors: status === 'scrub_error' ? [{ field: 'member_id', message: 'Member ID is missing a suffix.', severity: 'error' }] : [], diagnoses: [{ sequence: 1, code_uuid: icdRef(i).uuid, ...icdRef(i) }],
    lines: [{ uuid: idOf(`${claim_number} line`), line_number: 1, procedure_uuid: idOf(`CPT ${code}`), procedure_code: code, procedure_description: description, modifiers: [], units: '1', place_of_service: visit.care_type === 'procedure' ? '24' : '11', service_date: visitDate(visit), charge: money(charge), diagnosis_pointers: [1], allowed: money(allowed), paid: money(paid), adjusted: money(charge - allowed), patient_responsibility: money(owed), transferred_to_patient: '0.00', primary_adjustments: [] }],
    events: [event('created', 1, 'Claim created from the visit.'), ...(status === 'denied' ? [event('payer', 9, 'Denied: prior authorization required.')] : [])], comments: [], attachments: [], collected: { copay: '30.00', coinsurance: '0.00', deductible: '0.00' }, payer_denials: status === 'denied' ? [{ line_number: 1, procedure_code: code, group: 'CO', code: '197', amount: money(charge) }] : [], patient_policies: [],
  };
});
function plusDays(visit: Row, days: number) {
  return dayjs(String(visit.start_datetime)).add(days, 'day').toISOString();
}

const INVOICE_STATUS = ['pending', 'partially_paid', 'paid', 'pending', 'paid', 'written_off'];
const invoiceRows = () => billedVisits().slice(0, 34).map((visit, i): Row => {
  const [code, description, , fee] = procedureFor(visit, i);
  const total = Math.round(Number(fee) * 0.2 * 100) / 100;
  const status = pick(INVOICE_STATUS, i);
  const paid = status === 'paid' ? total : status === 'partially_paid' ? total / 2 : 0;
  const writtenOff = status === 'written_off' ? total : 0;
  const number = `INV-${10560 - i}`;
  return {
    uuid: idOf(number), invoice_number: number, invoice_date: plusDays(visit, 1).slice(0, 10), due_date: plusDays(visit, 31).slice(0, 10), service_date: visitDate(visit), patient: visit.patient, provider: visit.provider, appointment_type: visit.appointment_type, care_type: visit.care_type, practice: unitOf(visit),
    invoice_type: pick(['patient_responsibility', 'self_pay', 'outstanding_balance'], i), status, subtotal: money(total), insurance_amount: '0.00', total: money(total), paid_amount: money(paid), written_off_amount: money(writtenOff), balance: money(total - paid - writtenOff), created_at: plusDays(visit, 1), appointment: visit.uuid,
    lines: [{ uuid: idOf(`${number} line`), line_number: 1, procedure: idOf(`CPT ${code}`), code, description, quantity: '1', unit_price: money(total), amount: money(total), bill_to: 'patient' }], patient_email: 'patient@example.com', editable: status === 'pending', available_credit: '0.00',
    providers: { billing: { name: 'GastroEMR Clinic', npi: '0000000000' }, rendering: { name: (visit.provider as Row).name, npi: '0000000000' } },
    allocations: paid ? [{ uuid: idOf(`${number} allocation`), amount: money(paid), created_at: plusDays(visit, 5), payment: { uuid: idOf(`payment ${number}`), receipt_number: `RCT-${8100 + i}`, method: 'card', received_at: plusDays(visit, 5) } }] : [],
  };
});

const paymentRows = () => rowsOf(INVOICES).filter((invoice) => Number(invoice.paid_amount) > 0).map((invoice, i): Row => ({
  uuid: idOf(`payment ${invoice.invoice_number}`), receipt_number: `RCT-${8100 + i}`, received_at: `${invoice.invoice_date}T17:00:00Z`, patient: invoice.patient, method: pick(['card', 'cash', 'check'], i), reason: 'patient_responsibility', amount: invoice.paid_amount, refunded_amount: '0.00', card: i % 3 ? null : { brand: 'Visa', last_four: '4242' }, status: 'succeeded',
  collected_by: author(3), provider_name: (invoice.provider as Row).name, created_at: `${invoice.invoice_date}T17:00:00Z`,
  allocations: [{ invoice: invoice.uuid, invoice_number: invoice.invoice_number, invoice_date: invoice.invoice_date, service_date: invoice.service_date, billed_by: 'GastroEMR Clinic', invoice_total: invoice.total, invoice_balance: invoice.balance, appointment_type: (invoice.appointment_type as Row).name, amount: invoice.paid_amount, created_at: `${invoice.invoice_date}T17:00:00Z` }],
}));

const remitRows = () => times(10, (i): Row => {
  const claims = rowsOf(CLAIMS).filter((claim) => claim.status === (i % 4 === 3 ? 'denied' : 'processed')).slice(0, (i % 3) + 1);
  const isDenied = i % 4 === 3;
  return {
    uuid: idOf(`remit ${i}`), claimmd_era_id: `DEMO${i}`, check_number: `EFT${55120 + i}`, payment_method: 'ACH', paid_date: day(-i * 3 - 2), received_at: at(-i * 3 - 1), payer_name: pick(PAYERS, i).name, payerid: pick(PAYERS, i).payer_id, practice: PRACTICE, practice_name: 'GastroEMR Clinic', source: 'clearinghouse', status: pick(['posted', 'not_posted', 'posted', 'partially_posted'], i),
    paid_amount: money(claims.reduce((sum, claim) => sum + Number(claim.insurance_paid), 0)), claim_count: claims.length, review_count: i % 4 === 1 ? 1 : 0, outcome: isDenied ? 'denied' : 'paid', patients: claims.map((claim) => (claim.patient as Row).name), created_at: at(-i * 3 - 1),
    claims: claims.map((claim) => ({
      uuid: idOf(`remit ${i} ${claim.uuid}`), claim: { uuid: claim.uuid, patient_name: (claim.patient as Row).name, claim_number: claim.claim_number, status: claim.status }, match_method: 'pcn', pcn: claim.pcn, payer_icn: `ICN${9000 + i}`, status_code: isDenied ? '4' : '1', patient_name: (claim.patient as Row).name, member_id: 'DEMO200100', service_date: claim.service_date,
      total_charge: claim.total_charge, total_paid: claim.insurance_paid, remark_codes: [], posted_at: at(-i * 3), patient_responsibility: claim.patient_responsibility, claim_adjustments: [],
      lines: (claim.lines as Row[]).map((l) => ({ proc_code: l.procedure_code, modifiers: [], units: '1', service_date: claim.service_date, charge: l.charge, allowed: l.allowed, paid: l.paid, claim_line: l.uuid, adjustments: [{ group: 'CO', code: isDenied ? '197' : '45', amount: l.adjusted }] })),
    })),
  };
});

const BUCKETS = ['0-29', '30-44', '45-59', '60-89', '90+'];
const COLLECTION_STATUS = ['new_balance', 'statement_due', 'notice_sent', 'payment_plan', 'ready_to_escalate', 'with_agency'];
const collectionRows = () => times(14, (i): Row => {
  const total = 60 + i * 37.5;
  const { uuid, name, mrn } = patientRef(i * 3);
  const status = pick(COLLECTION_STATUS, i);
  return {
    uuid, patient: uuid, account_number: `ACC-${3300 + i}`, name, mrn, clinic: money(total * 0.4), asc: money(total * 0.6), total: money(total), age_days: [12, 36, 50, 72, 110][i % 5], bucket: pick(BUCKETS, i), attempts: i % 4, status, last_notice_at: i % 4 ? at(-i - 6) : null, plan: status === 'payment_plan' ? { uuid: idOf(`plan ${i}`), status: 'active' } : null,
    last_payment_at: i % 3 ? null : at(-40), email: 'patient@example.com', credit: '0.00', held_credit: '0.00', held_visits: [], payments: [], events: [],
    charges: [{ invoice: idOf(`charge ${i}`), number: `INV-${10300 + i}`, date: day(-40 - i), age: 40 + i, entity: 'Clinic', description: 'Office visit', amount: money(total), total: money(total), paid: '0.00', status: 'pending', invoice_type: 'patient_responsibility', payments: [], with_agency: status === 'with_agency', agency: status === 'with_agency' ? 'Demo Recovery' : '' }],
  };
});

const AGEING = ['0–30', '31–60', '61–90', '91–120', '120+'];
const account = (row: Row, i: number, scale: number): Row => {
  const buckets = [420, 210, 95, 40, 15].map((n, b) => ((i + b) % 3 === 0 && b > 1 ? 0 : (n + i * 17) * scale));
  return { uuid: row.uuid, account_id: `A-${700 + i}`, name: row.name, buckets: buckets.map(money), total: money(buckets.reduce((a, b) => a + b, 0)) };
};
const totalsOf = (rows: Row[]) => ({ buckets: AGEING.map((_, b) => money(rows.reduce((sum, r) => sum + Number((r.buckets as string[])[b]), 0))), total: money(rows.reduce((sum, r) => sum + Number(r.total), 0)) });
const patientAccounts = () => PATIENTS.slice(0, 16).map((p, i) => account(p, i, 0.4));
const payerAccounts = () => PAYERS.map((p, i) => account(p, i, 6));
const accountPage = (rows: Row[], query: URLSearchParams) => {
  const wanted = rows.filter((r) => String(r.name).toLowerCase().includes(query.get('search')?.toLowerCase() ?? ''));
  const size = Number(query.get('page_size')) || 10;
  const page = Number(query.get('page')) || 1;
  return { count: wanted.length, next: null, previous: null, results: wanted.slice((page - 1) * size, page * size), labels: AGEING, totals: totalsOf(wanted) };
};

const ofPatient = (route: string, uuid: string) => rowsOf(route).filter((row) => (row.patient as Row).uuid === uuid);
const sum = (rows: Row[], field: string) => money(rows.reduce((total, row) => total + Number(row[field]), 0));

export const ledgerOf = (uuid: string) => {
  let balance = 0;
  const entries = ofPatient(INVOICES, uuid).reverse().flatMap((invoice): Row[] => {
    const charge = { date: invoice.invoice_date, kind: 'charge', description: (invoice.lines as Row[])[0].description, reference: invoice.invoice_number, charge: invoice.total, credit: '0.00', balance: money(balance += Number(invoice.total)), wallet: '0.00', wallet_balance: '0.00', invoice: invoice.uuid };
    if (!Number(invoice.paid_amount)) return [charge];
    return [charge, { ...charge, kind: 'payment', description: 'Payment — card', charge: '0.00', credit: invoice.paid_amount, balance: money(balance -= Number(invoice.paid_amount)) }];
  });
  const invoices = ofPatient(INVOICES, uuid);
  return { entries, summary: { total_charges: sum(invoices, 'total'), total_payments: sum(invoices, 'paid_amount'), total_adjustments: sum(invoices, 'written_off_amount'), balance: money(balance), wallet: '0.00', insurance_billed: sum(ofPatient(CLAIMS, uuid), 'total_charge'), insurance_paid: sum(ofPatient(CLAIMS, uuid), 'insurance_paid'), insurance_adjustments: '0.00', patient_paid: sum(invoices, 'paid_amount') } };
};

const matchBilling = (row: Row, name: string, values: string[]) => {
  if (name === 'dos_from' || name === 'date_from') return String(row.service_date) >= values[0];
  if (name === 'dos_to' || name === 'date_to') return String(row.service_date) <= values[0];
  if (name === 'payer') return values.includes(String(row.payer)) || values.includes(String(row.payer_name));
  return undefined;
};

export const billing: DummyArea = {
  lists: {
    [CLAIMS]: { rows: claimRows, match: matchBilling },
    [INVOICES]: { rows: invoiceRows, match: matchBilling },
    [PAYMENTS]: { rows: paymentRows },
    [REMITS]: { rows: remitRows },
    [COLLECTIONS]: { rows: collectionRows },
    '/api/billing/unbilled/': {
      rows: () => billedVisits().slice(0, 16).map((visit, i) => {
        const [, , , fee] = procedureFor(visit, i);
        const isSelfPay = i % 6 === 5;
        return {
          uuid: visit.uuid, appointment: visit.uuid, service_date: visitDate(visit), start_datetime: visit.start_datetime, patient: visit.patient, provider: visit.provider, appointment_type: visit.appointment_type, reason: visit.reason, source: visit.care_type === 'procedure' ? 'procedure' : 'visit', location: (visit.location as Row).name, place_of_service: visit.place_of_service,
          business_unit: (visit.location as Row).business_unit, payer_name: isSelfPay ? '' : pick(PAYERS, i).name, payer_type: isSelfPay ? '' : pick(PAYERS, i).payer_type, network: isSelfPay ? '' : 'in', care_type: visit.care_type, coverage: isSelfPay ? 'self_pay' : 'insurance', claim_policy_order: isSelfPay ? '' : 'PRIMARY', policies: isSelfPay ? [] : [{ order: 'Primary', payer_name: pick(PAYERS, i).name }],
          coding_complete: i % 4 !== 2, coding_missing: i % 4 === 2 ? ['Diagnosis code'] : [], bill_amount: fee, insurance_amount: isSelfPay ? '0.00' : fee, patient_amount: isSelfPay ? fee : '0.00', desk_paid: '0.00', eligibility_status: 'active', eligibility_checked_at: at(-1),
        };
      }),
    },
    '/api/billing/appeals/': {
      rows: () => rowsOf(CLAIMS).filter((claim) => claim.status === 'denied').map((claim, i) => ({
        uuid: idOf(`appeal ${claim.uuid}`), status: pick(['draft', 'mailed'], i), letter: 'We are writing to appeal the denial of this claim. The service was medically necessary, as the enclosed records show.', evidence: [], claim: { uuid: claim.uuid, claim_number: claim.claim_number, status: claim.status, service_date: claim.service_date, total_charge: claim.total_charge, patient_name: (claim.patient as Row).name, payer_name: claim.payer_name },
        created_by_name: author(3), created_at: at(-i - 2), updated_at: at(-i - 1), mailed_at: i % 2 ? at(-i) : null,
      })),
    },
    '/api/billing/payment-plans/': {
      rows: () => times(3, (i) => ({ uuid: idOf(`plan ${i * 6 + 3}`), patient: patientRef(i * 18 + 9), total_amount: '480.00', installment_amount: '80.00', frequency: 'monthly', start_date: day(-30), status: 'active', card: { brand: 'Visa', last_four: '4242' }, note: '', created_at: at(-31) })),
    },
    '/api/billing/enrollments/': { rows: () => PAYERS.map((p, i) => ({ uuid: idOf(`enrollment ${p.uuid}`), practice: PRACTICE, practice_short_name: 'Clinic', payer: p.uuid, payer_name: p.name, enroll_type: pick(['era', 'elig', '1500'], i), status: pick(['enrolled', 'requested', 'enrolled'], i), created_at: at(-90), updated_at: at(-9) })) },
    '/api/billing/cancelled-appointments/': {
      rows: () => appointmentRows().filter((row) => ['cancelled', 'no_show'].includes(codeOf(row))).sort((a, b) => String(b.start_datetime).localeCompare(String(a.start_datetime))).slice(0, 24).map((row, i) => ({
        uuid: row.uuid, appointment: row.uuid, start_datetime: row.start_datetime, patient: row.patient, provider: row.provider, appointment_type: row.appointment_type, care_type: row.care_type, status_code: codeOf(row), cancelled_at: row.cancelled_at, cancellation_reason: row.cancellation_reason, fee_amount: i % 2 ? '75.00' : null, fee_label: i % 2 ? '$75.00' : '',
      })),
    },
    '/api/billing/patients/:uuid/claims/': { rows: ({ uuid }) => ofPatient(CLAIMS, uuid) },
    '/api/billing/patients/:uuid/invoices/': { rows: ({ uuid }) => ofPatient(INVOICES, uuid) },
    '/api/billing/patients/:uuid/payments/': { rows: ({ uuid }) => ofPatient(PAYMENTS, uuid) },
  },
  handlers: {
    'GET /api/billing/ar/summary/': () => {
      const [patient, insurance] = [totalsOf(patientAccounts()), totalsOf(payerAccounts())];
      return { as_of: day(0), width: 30, buckets: AGEING.map((label, b) => ({ label, patient: patient.buckets[b], insurance: insurance.buckets[b] })), totals: { patient: patient.total, insurance: insurance.total } };
    },
    'GET /api/billing/ar/patients/': ({ query }) => accountPage(patientAccounts(), query),
    'GET /api/billing/ar/payers/': ({ query }) => accountPage(payerAccounts(), query),
    'GET /api/billing/ar/patients/:uuid/': ({ params }) => ({
      ...patientAccounts().find((a) => a.uuid === params.uuid), labels: AGEING,
      documents: ofPatient(INVOICES, params.uuid).map((invoice) => ({ uuid: invoice.uuid, number: invoice.invoice_number, invoice_number: invoice.invoice_number, service_date: invoice.service_date, billed_on: invoice.invoice_date, bill_amount: invoice.total, patient_paid: invoice.paid_amount, balance: invoice.balance, age: 20, bucket: 0 })),
    }),
    'GET /api/billing/ar/payers/:uuid/': ({ params }) => ({
      ...payerAccounts().find((a) => a.uuid === params.uuid), labels: AGEING,
      documents: rowsOf(CLAIMS).filter((claim) => claim.payer === params.uuid).map((claim) => ({ uuid: claim.uuid, claim_number: claim.claim_number, patient: (claim.patient as Row).name, service_date: claim.service_date, billed_on: claim.service_date, submitted_on: claim.last_submitted_at, bill_amount: claim.total_charge, claim_amount: claim.total_charge, paid_amount: claim.insurance_paid, balance: claim.total_charge, age: claim.claim_ageing_days, bucket: 0 })),
    }),
    'GET /api/billing/invoices/visits/': ({ query }) => billedVisits().filter((v) => !query.get('patient') || (v.patient as Row).uuid === query.get('patient')).slice(0, 10).map((v) => ({ appointment: v.uuid, service_date: visitDate(v), appointment_type: (v.appointment_type as Row).name, provider: (v.provider as Row).name })),
    'GET /api/billing/patients/:uuid/billing-summary/': ({ params: { uuid } }) => {
      const [invoices, claims, payments] = [ofPatient(INVOICES, uuid), ofPatient(CLAIMS, uuid), ofPatient(PAYMENTS, uuid)];
      return {
        invoices: { count: invoices.length, total: sum(invoices, 'total'), paid: sum(invoices, 'paid_amount'), written_off: sum(invoices, 'written_off_amount'), balance: sum(invoices, 'balance') },
        claims: { count: claims.length, total_charge: sum(claims, 'total_charge'), insurance_paid: sum(claims, 'insurance_paid'), adjusted: sum(claims, 'adjusted'), patient_responsibility: sum(claims, 'patient_responsibility') },
        payments: { count: payments.length, total: sum(payments, 'amount'), refunded: '0.00', credit: '0.00', refundable: '0.00', held_for_visits: '0.00', held_visits: [] },
      };
    },
    'GET /api/billing/patients/:uuid/ledger/': ({ params }) => ledgerOf(params.uuid),
    'GET /api/billing/patients/:uuid/ledger/visits/': ({ params }) => ofPatient(INVOICES, params.uuid).map((invoice) => ({
      appointment: invoice.appointment, service_date: invoice.service_date, appointment_type: invoice.appointment_type, provider: (invoice.provider as Row).name, summary: { total_charges: invoice.total, total_payments: invoice.paid_amount, total_adjustments: '0.00', balance: invoice.balance, wallet: '0.00', insurance_billed: '0.00', insurance_paid: '0.00', insurance_adjustments: '0.00', patient_paid: invoice.paid_amount },
      entries: ledgerOf(params.uuid).entries.filter((entry) => entry.invoice === invoice.uuid),
    })),
    'GET /api/billing/patients/:uuid/encounter-payments/': ({ params }) => ofPatient(INVOICES, params.uuid).map((invoice) => ({
      appointment: invoice.appointment, service_date: invoice.service_date, appointment_type: invoice.appointment_type, provider: (invoice.provider as Row).name, total: invoice.total, paid: invoice.paid_amount, due: invoice.balance, written_off: invoice.written_off_amount, invoice: invoice.uuid, invoice_number: invoice.invoice_number, payments: [],
    })),
  },
};
