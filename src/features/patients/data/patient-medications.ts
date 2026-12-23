/**
 * Medication fixtures for the chart's Medication section — UI only, there is
 * no medication API yet. Delete this file when the section is wired to one.
 * Same rows for every patient.
 */

export interface ActiveMedication {
  id: string;
  name: string;
  dx: string;
  quantity: string;
  unit: string;
  frequency: string;
  lot: string;
  startDate: string;
  endDate: string;
  prescriber: string;
}

export interface PastMedication extends Omit<ActiveMedication, 'lot'> {
  status: 'Completed' | 'Discontinued';
}

export interface ProcedureMedication {
  id: string;
  name: string;
  procedure: string;
  dose: string;
  route: string;
  type: string;
  givenAt: string;
  location: string;
  administeredBy: string;
}

export const ACTIVE_MEDICATIONS: ActiveMedication[] = [
  { id: 'a1', name: 'Amlodipine 5mg', dx: '', quantity: '', unit: '', frequency: 'Once daily', lot: '', startDate: '2022-01-11', endDate: '', prescriber: '' },
  { id: 'a2', name: 'Hydroxyzine 25mg Tablet', dx: 'F41.1 — Generalized anxiety disorder', quantity: '30', unit: 'Tablet', frequency: '1 tablet orally twice daily', lot: '', startDate: '2025-10-06', endDate: '2026-10-06', prescriber: 'Dr. L. Bianchi' },
  { id: 'a3', name: 'Lorazepam 1mg tablet', dx: 'F41.1 — Generalized anxiety disorder', quantity: '30', unit: 'Tablet', frequency: '1 tablet orally twice daily', lot: '', startDate: '2025-10-05', endDate: '2026-10-05', prescriber: 'Dr. A. Mensah' },
  { id: 'a4', name: 'Metformin 500mg', dx: '', quantity: '', unit: '', frequency: 'Twice daily', lot: '', startDate: '2020-08-23', endDate: '', prescriber: '' },
  { id: 'a5', name: 'Omeprazole 20mg', dx: '', quantity: '', unit: '', frequency: 'Once daily', lot: '', startDate: '2024-10-04', endDate: '', prescriber: '' },
  { id: 'a6', name: 'Sertraline 50mg tablet', dx: 'F41.1 — Generalized anxiety disorder', quantity: '30', unit: 'Tablet', frequency: '1 tablet orally twice daily', lot: '', startDate: '2025-10-07', endDate: '2026-10-07', prescriber: 'Dr. A. Mensah' },
];

export const PAST_MEDICATIONS: PastMedication[] = [
  { id: 'p1', name: 'Omeprazole 20mg capsule', dx: 'K21.9 — GERD, without esophagitis', quantity: '90', unit: 'Capsule', frequency: '1 capsule orally once daily before breakfast', startDate: '2025-01-01', endDate: '2025-04-01', prescriber: 'Dr. S. Nakamura', status: 'Completed' },
  { id: 'p2', name: 'Metronidazole 400mg tablet', dx: 'K29.70 — Gastritis, unspecified', quantity: '21', unit: 'Tablet', frequency: '1 tablet orally three times daily', startDate: '2024-11-10', endDate: '2024-11-17', prescriber: 'Dr. A. Mensah', status: 'Discontinued' },
];

export const PROCEDURE_MEDICATIONS: ProcedureMedication[] = [
  { id: 'd1', name: 'Midazolam', procedure: 'Colonoscopy — surveillance', dose: '2 mg', route: 'IV', type: 'sedation', givenAt: '2025-10-23T09:12:00', location: 'Red River ASC', administeredBy: 'M. Osei, CRNA' },
  { id: 'd2', name: 'Fentanyl', procedure: 'Colonoscopy — surveillance', dose: '50 mcg', route: 'IV', type: 'analgesic', givenAt: '2025-10-23T09:13:00', location: 'Red River ASC', administeredBy: 'M. Osei, CRNA' },
  { id: 'd3', name: 'Ondansetron', procedure: 'Colonoscopy — surveillance', dose: '4 mg', route: 'IV', type: 'antiemetic', givenAt: '2025-10-23T09:41:00', location: 'Red River ASC', administeredBy: 'M. Osei, CRNA' },
];
