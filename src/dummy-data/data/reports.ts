import { type Row } from '../fill';
import { rowsOf, type DummyArea } from '../server';
import { CPT, day, LOCATIONS, PAYERS, pick, PROVIDERS, times } from './people';

const money = (n: number) => n.toFixed(2);
const claims = () => rowsOf('/api/billing/claims/');

const dimensions = (claim: Row): Row => {
  const line = (claim.lines as Row[])[0];
  return {
    key: claim.uuid, location: (claim.service_location as Row).name, billing_provider: 'GastroEMR Clinic', business_unit: (claim.service_location as Row).business_unit, performing_provider: claim.rendering_provider_name, cpt_code: line.procedure_code, carrier: claim.payer_name,
    payer_group: PAYERS.find((p) => p.name === claim.payer_name)?.payer_type, bill_type: claim.kind === 'facility' ? 'Facility' : 'Professional',
  };
};

/** Billing reports, all read from the same claims the Billing screen lists. */
export const reports: DummyArea = {
  handlers: {
    'GET /api/billing/reports/ar-activity/': () => ({
      as_of: day(0), month_start: `${day(0).slice(0, 8)}01`,
      results: times(20, (i) => {
        const charges = 2400 + i * 310;
        return {
          key: `ar-${i}`, location: pick(LOCATIONS, i).name, billing_provider: 'GastroEMR Clinic', business_unit: pick(LOCATIONS, i).business_unit, performing_provider: pick(PROVIDERS, i).name, cpt_code: pick(CPT, i)[0], carrier: pick(PAYERS, i).name, payer_group: pick(PAYERS, i).payer_type, bill_type: i % 2 ? 'Facility' : 'Professional',
          serv_mtd: 3 + (i % 5), charges_mtd: money(charges), payments_mtd: money(charges * 0.55), adjustments_mtd: money(charges * 0.2), refunds_mtd: '0.00', serv_ytd: 38 + i, charges_ytd: money(charges * 11), payments_ytd: money(charges * 6.2), adjustments_ytd: money(charges * 2.4), refunds_ytd: '0.00', ar_month_start: money(charges * 1.4), ar_close: money(charges * 1.65),
        };
      }),
    }),
    'GET /api/billing/reports/patient-by-carrier/': () => {
      const rows = PAYERS.map((p, i) => ({ key: String(p.uuid), carrier: p.name, phone: `(555) 555-10${10 + i}`, patients: 62 - i * 9 }));
      const total = rows.reduce((sum, row) => sum + row.patients, 0);
      return { summary: { patients: total + 14, primary: total, secondary: 21, self_pay: 14, carriers: rows.length }, total, results: rows.map((row) => ({ ...row, percentage: ((row.patients / total) * 100).toFixed(1) })) };
    },
    'GET /api/billing/reports/payment-analysis/': () => ({
      truncated: false,
      results: claims().filter((c) => Number(c.insurance_paid) > 0).map((c) => ({ ...dimensions(c), source: 'insurance', date: c.updated_at, patient: c.patient, service_date: c.service_date, cpt_codes: [dimensions(c).cpt_code], referring_physician: 'Nina Alvarez, MD', reference: c.claim_number, payment_code: 'Insurance payment', amount: c.insurance_paid })),
    }),
    'GET /api/billing/reports/posted-procedures/': () => ({
      truncated: false,
      results: claims().map((c) => ({ ...dimensions(c), posted_date: String(c.created_at).slice(0, 10), service_date: c.service_date, patient: { ...(c.patient as Row), date_of_birth: (c.patient as Row).dob }, responsible: c.payer_name, modifiers: [], icd10_codes: (c.diagnoses as Row[]).map((d) => d.code), units: '1', amount: c.total_charge, balance: money(Number(c.total_charge) - Number(c.insurance_paid)) })),
    }),
    'GET /api/billing/reports/procedure-activity/': () => ({
      truncated: false,
      results: claims().map((c) => ({ ...dimensions(c), service_date: c.service_date, modifiers: [], units: '1', description: (c.lines as Row[])[0].procedure_description, category: c.care_type === 'procedure' ? 'Endoscopy' : 'Office visit', work_rvu: '3.26', total_work_rvu: '3.26', charges: c.total_charge, payments: c.insurance_paid, adjustments: c.adjusted, refunds: '0.00', net_ar: money(Number(c.total_charge) - Number(c.insurance_paid) - Number(c.adjusted)) })),
    }),
  },
};
