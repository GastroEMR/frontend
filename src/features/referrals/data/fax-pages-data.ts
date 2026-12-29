/**
 * Building an outgoing fax page by page, as a design: sample documents to pick from, each with named pages. No PDF is
 * split behind it, so it shows only on the dummy data.
 */

export interface FaxSource {
  id: string;
  name: string;
  /** From a patient's chart, or a scan with no chart behind it (an order, a records request). */
  kind: 'chart' | 'scan';
  /** Whose chart it is from. A scan has none. */
  patient?: string;
  pages: string[];
  /** Which of its pages is the barcode page the receiver's system reads first. */
  barcode?: number;
}

export const SAMPLE_SOURCES: FaxSource[] = [
  { id: 'records-request', name: 'Records request, Demo Records Service', kind: 'scan', pages: ['Request letter', 'Signed release', 'Barcode cover sheet'], barcode: 2 },
  { id: 'supply-order', name: 'Supply order form', kind: 'scan', pages: ['Order form'] },
  { id: 'visit-note', name: 'Signed visit note', kind: 'chart', patient: 'Theodore Banks', pages: ['Visit note, page 1', 'Visit note, page 2'] },
  { id: 'colonoscopy', name: 'Colonoscopy report', kind: 'chart', patient: 'Theodore Banks', pages: ['Procedure report', 'Findings and photos', 'Recommendations'] },
  { id: 'pathology', name: 'Pathology report', kind: 'chart', patient: 'Theodore Banks', pages: ['Pathology report'] },
  { id: 'labs', name: 'Lab results', kind: 'chart', patient: 'Isaac Thornton', pages: ['Complete blood count', 'Metabolic panel'] },
];

/** One page in the fax being built. */
export interface FaxPageItem {
  id: string;
  source: string;
  sourceName: string;
  label: string;
  patient?: string;
  barcode: boolean;
}
