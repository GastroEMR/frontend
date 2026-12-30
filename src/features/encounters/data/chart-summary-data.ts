/**
 * The pre-visit chart summary as a design: a patient's earlier signed notes and procedure reports, summarized so a
 * clinician who has never seen the patient can read the history before entering the room. No AI model reads anything
 * behind it, so it shows only on the dummy data. One sample set stands in for every patient.
 */
import dayjs from '../../../lib/dayjs';
import { DATE_FORMAT } from '../../../lib/formatters';

/** A signed note or report the summary was written from. Unsigned notes are never read. */
export interface PriorVisit {
  id: string;
  /** As shown. */
  date: string;
  kind: 'Office visit' | 'Procedure report' | 'Pathology report';
  title: string;
  by: string;
  /** The first lines of the note, shown when a point's source link is opened. */
  excerpt: string;
}

export interface SummaryParagraph {
  id: string;
  heading: string;
  text: string;
  /** The notes it was written from. */
  from: string[];
  /** "Please check": two notes disagree on this point, and what each one says. */
  check?: string;
}

/** How long the summary is. The practice sets one length for everyone. Each is its own text: none is a cut of another. */
export const SUMMARY_LENGTHS = [
  { value: 'short', label: 'Short', text: '1 paragraph' },
  { value: 'standard', label: 'Standard', text: '3 to 4 paragraphs' },
  { value: 'detailed', label: 'Detailed', text: '6 paragraphs' },
] as const;
export type SummaryLength = (typeof SUMMARY_LENGTHS)[number]['value'];
/** Our suggested default: the 3 to 4 paragraphs the client asked for. */
export const DEFAULT_LENGTH: SummaryLength = 'standard';

export interface ChartSummary {
  /** When it was prepared, as shown: the evening before the visit, so it opens at once. */
  prepared: string;
  visits: PriorVisit[];
  summaries: Record<SummaryLength, SummaryParagraph[]>;
  /** Signed notes older than 3 years, or beyond the 12 newest. They are counted, never dropped silently. */
  olderNotes: number;
}

/** What the patient entered on the in-room kiosk today, once it is in the chart (`data/room-kiosk-data.ts`). */
export interface KioskBlock { history: string[]; symptoms: string[] }

const shown = (daysAgo: number) => dayjs().subtract(daysAgo, 'day').format(DATE_FORMAT);

export const sampleChartSummary = (): ChartSummary => {
  const [first, egd, colo, path, second, last] = [1085, 1050, 760, 753, 400, 92].map(shown);
  return {
    prepared: `${shown(1)}, 06:00 PM`,
    olderNotes: 0,
    visits: [
      { id: 'last', date: last, kind: 'Office visit', title: 'Follow-up visit', by: 'Marcus Reed, MD', excerpt: 'Heartburn about twice a week, mostly after a late dinner. Misses doses on most weekends. Medication list: omeprazole 40 mg daily.' },
      { id: 'second', date: second, kind: 'Office visit', title: 'Follow-up visit', by: 'Marcus Reed, MD', excerpt: 'Heartburn well controlled on omeprazole 20 mg daily. No night symptoms. Dose kept.' },
      { id: 'path', date: path, kind: 'Pathology report', title: 'Colon polyps, 3 specimens', by: 'Demo Pathology Group', excerpt: 'Three specimens, all tubular adenomas. No high-grade dysplasia. Repeat colonoscopy advised in 3 years.' },
      { id: 'colo', date: colo, kind: 'Procedure report', title: 'Colonoscopy', by: 'Marcus Reed, MD', excerpt: 'Complete to the cecum, preparation good. 3 polyps removed by cold snare, the largest 8 mm.' },
      { id: 'egd', date: egd, kind: 'Procedure report', title: 'EGD with biopsy', by: 'Marcus Reed, MD', excerpt: 'Mild esophagitis, Los Angeles grade A. 2 cm hiatal hernia. Biopsies taken.' },
      { id: 'first', date: first, kind: 'Office visit', title: 'New patient visit', by: 'Marcus Reed, MD', excerpt: 'Referred for heartburn of several years. Father had colon cancer at age 62. Omeprazole 20 mg daily started.' },
    ],
    summaries: {
      short: [
        {
          id: 'all', heading: 'In brief', from: ['first', 'egd', 'colo', 'path', 'second', 'last'],
          check: `Two notes disagree on the medication list. The visit on ${second} says omeprazole 20 mg daily. The medication list on ${last} says omeprazole 40 mg daily.`,
          text: `Seen here since ${first} for reflux and for colon polyp surveillance. EGD on ${egd} showed mild esophagitis; biopsies were negative for Barrett's. Colonoscopy on ${colo} removed 3 polyps, all tubular adenomas; repeat due 3 years from that date. At the last visit on ${last} heartburn came about twice a week on omeprazole 20 mg daily, and a return visit in 3 months was planned.`,
        },
      ],
      standard: [
        {
          id: 'why', heading: 'Why the patient is seen here', from: ['first'],
          text: `First seen on ${first}, referred for heartburn of several years and a family history of colon cancer (father, at age 62). No trouble swallowing or weight loss was recorded at that visit.`,
        },
        {
          id: 'procedures', heading: 'Procedures and results', from: ['egd', 'colo', 'path'],
          text: `EGD on ${egd}: mild esophagitis, Los Angeles grade A; biopsies negative for Barrett's esophagus and for H. pylori. Colonoscopy on ${colo}: 3 polyps removed from the ascending and sigmoid colon, the largest 8 mm; preparation rated good. Pathology dated ${path}: all three tubular adenomas, no high-grade dysplasia. The report advised a repeat colonoscopy in 3 years.`,
        },
        {
          id: 'course', heading: 'Course since then', from: ['second', 'last'],
          check: `Two notes disagree on the medication list. The visit on ${second} says omeprazole 20 mg daily. The medication list on ${last} says omeprazole 40 mg daily.`,
          text: `On ${second} heartburn was well controlled on omeprazole 20 mg daily and the dose was kept. On ${last} heartburn had come back about twice a week, mostly after late meals; the patient missed doses on most weekends. No bleeding, no abdominal pain.`,
        },
        {
          id: 'plan', heading: 'Plan at the last visit', from: ['last'],
          text: `Continue omeprazole 20 mg every morning, taken daily. Finish dinner 3 hours before bed. Return in 3 months. The colonoscopy recall is set for 3 years after ${colo}.`,
        },
      ],
      detailed: [
        {
          id: 'why', heading: 'Why the patient is seen here', from: ['first'],
          text: `First seen on ${first}, referred by primary care for heartburn of several years, worse at night, partly relieved by over-the-counter antacids. Family history of colon cancer (father, at age 62); no earlier colonoscopy. No trouble swallowing, vomiting, weight loss or bleeding was recorded. Omeprazole 20 mg daily was started, and an EGD and a colonoscopy were ordered.`,
        },
        {
          id: 'egd', heading: 'Upper endoscopy', from: ['egd'],
          text: `EGD on ${egd} under moderate sedation, no complications recorded. Mild esophagitis, Los Angeles grade A, in the lower esophagus. A 2 cm hiatal hernia. Stomach and duodenum normal. Biopsies of the lower esophagus were negative for Barrett's esophagus; gastric biopsies were negative for H. pylori.`,
        },
        {
          id: 'colo', heading: 'Colonoscopy and pathology', from: ['colo', 'path'],
          text: `Colonoscopy on ${colo}, complete to the cecum, preparation rated good (Boston score 8), no complications recorded. 3 polyps removed: 8 mm in the ascending colon by cold snare, 5 mm and 4 mm in the sigmoid colon by cold snare. Pathology dated ${path}: all three tubular adenomas, no high-grade dysplasia, margins clear on the largest. The report advised a repeat colonoscopy in 3 years.`,
        },
        {
          id: 'second', heading: `Visit on ${second}`, from: ['second'],
          text: 'Heartburn well controlled on omeprazole 20 mg daily; no night symptoms. Weight stable. Abdomen soft and not tender. Omeprazole kept at the same dose. Pathology and the 3-year interval were discussed with the patient.',
        },
        {
          id: 'last', heading: `Last visit on ${last}`, from: ['second', 'last'],
          check: `Two notes disagree on the medication list. The visit on ${second} says omeprazole 20 mg daily. The medication list on ${last} says omeprazole 40 mg daily.`,
          text: 'Heartburn about twice a week, mostly after a late dinner. A companion reported missed doses on most weekends, and the patient confirmed it. No bleeding, no abdominal pain, no trouble swallowing. Abdomen soft and not tender, no masses.',
        },
        {
          id: 'plan', heading: 'Plan at the last visit', from: ['last'],
          text: `Continue omeprazole 20 mg every morning, weekends too. Finish dinner 3 hours before bed. Return in 3 months to review the heartburn. The colonoscopy recall is set for 3 years after ${colo}.`,
        },
      ],
    },
  };
};
