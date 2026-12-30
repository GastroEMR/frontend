/**
 * "Since the last visit" as a design: what arrived for a patient by fax or as a PDF since their last signed visit, and
 * a summary of it the clinician can put into the note. No AI model reads anything behind it, so it shows only on the
 * dummy data. One sample set stands in for every patient.
 */
import dayjs from '../../../lib/dayjs';
import { DATE_FORMAT } from '../../../lib/formatters';

export interface ReceivedItem {
  id: string;
  kind: 'Lab report' | 'Imaging report' | 'Outside records';
  title: string;
  from: string;
  how: 'Fax' | 'PDF upload';
  /** The date on the document, as shown. */
  dated: string;
  pages: number;
  /** What the document says, line by line: every summary sentence points back at these. */
  lines: string[];
  /** Why nothing was summarized from it. The clinician reads it in Documents. */
  unread?: string;
}

export interface SummarySentence {
  id: string;
  text: string;
  /** The document and the lines of it this sentence comes from. */
  from: { item: string; lines: number[] };
  /** What the clinician has to decide before the summary can go into the note. */
  check?: string;
  /** The document flags a result as abnormal: shown first, and the provider is alerted. */
  abnormal?: boolean;
}

export interface SinceVisit {
  /** The last signed visit, as shown. None for a new patient: everything in the chart came before the first visit. */
  lastVisit?: string;
  items: ReceivedItem[];
  sentences: SummarySentence[];
}

const shown = (daysAgo: number) => dayjs().subtract(daysAgo, 'day').format(DATE_FORMAT);

/** The sample visit with nothing new: the panel says "No new results since the last visit". */
export const NO_RESULTS_MRN = '10262';

export const sampleSinceVisit = (): SinceVisit => ({
  lastVisit: shown(92),
  items: [
    {
      id: 'labs', kind: 'Lab report', title: 'Complete blood count and iron studies', from: 'Demo Reference Lab', how: 'Fax', dated: shown(12), pages: 2,
      lines: ['Hemoglobin 10.8 g/dL. Flag: low. Reference 13.5 to 17.5.', 'Ferritin 9 ng/mL. Flag: low. Reference 30 to 400.', 'Platelets 240 x10^3/uL. Reference 150 to 400.'],
    },
    {
      id: 'ct', kind: 'Imaging report', title: 'CT abdomen and pelvis with contrast', from: 'Demo Imaging Group', how: 'Fax', dated: shown(20), pages: 3,
      lines: ['No bowel obstruction.', 'Mild wall thickening of the sigmoid colon.', 'Incidental 4 mm stone in the left kidney.'],
    },
    {
      id: 'discharge', kind: 'Outside records', title: 'Hospital discharge summary', from: 'Demo General Hospital', how: 'PDF upload', dated: shown(31), pages: 5,
      lines: ['Admitted for 2 days with lower gastrointestinal bleeding.', 'Received 1 unit of packed red blood cells.', 'Discharge medicine: (not readable) twice daily.'],
    },
    {
      id: 'faint', kind: 'Lab report', title: 'Lab report, 1 page', from: 'Unknown sender', how: 'Fax', dated: 'Not readable', pages: 1,
      lines: [], unread: 'The page is too faint to read.',
    },
  ],
  sentences: [
    { id: 'ct', text: `CT abdomen and pelvis dated ${shown(20)} (Demo Imaging Group): no bowel obstruction; mild wall thickening of the sigmoid colon; incidental 4 mm stone in the left kidney.`, from: { item: 'ct', lines: [0, 1, 2] } },
    { id: 'labs', text: `Labs dated ${shown(12)} (Demo Reference Lab): hemoglobin 10.8 g/dL, flagged low; ferritin 9 ng/mL, flagged low; platelets 240, within the reference range.`, from: { item: 'labs', lines: [0, 1, 2] }, abnormal: true },
    { id: 'stay', text: `Discharge summary dated ${shown(31)} (Demo General Hospital): admitted for 2 days with lower gastrointestinal bleeding; received 1 unit of packed red blood cells.`, from: { item: 'discharge', lines: [0, 1] } },
    {
      id: 'medicine', text: 'Discharged on a medicine taken twice daily. Its name could not be read.', from: { item: 'discharge', lines: [2] },
      check: 'The medicine name on the discharge summary is not readable. Read the page, then keep this sentence or leave it out.',
    },
  ],
});

/** The note sections a summary can go into, by their catalog key. */
export const SUMMARY_SECTIONS = [
  { value: 'history-of-present-illness', label: 'History of Present Illness' },
  { value: 'assessment', label: 'Assessment' },
  { value: 'notes', label: 'Notes' },
];
