import { SAMPLE_SOURCES, type FaxPageItem, type FaxSource } from '../data/fax-pages-data';

/** Compared inline so a build on the real API drops the samples: nothing there can split a PDF yet. */
export const FAX_SOURCES: FaxSource[] = import.meta.env.VITE_USE_DUMMY_DATA === 'true' ? SAMPLE_SOURCES : [];

export const HAS_FAX_PAGES = FAX_SOURCES.length > 0;

/** What one fax may hold. Longer faxes fail more often and tie up the line. */
export const MAX_FAX_PAGES = 50;

export const pagesOf = ({ id, name, patient, pages, barcode }: FaxSource): FaxPageItem[] =>
  pages.map((label, index) => ({ id: `${id}-${index}`, source: id, sourceName: name, label, patient, barcode: index === barcode }));

/** The fax with every page of this document at the end. Pages already in it are not added twice. */
export const addSource = (pages: FaxPageItem[], source: FaxSource): FaxPageItem[] =>
  [...pages, ...pagesOf(source).filter(({ id }) => !pages.some((page) => page.id === id))];

/** The page at `index` moved `by` places; unchanged when that would leave the list. */
export function movePage(pages: FaxPageItem[], index: number, by: number): FaxPageItem[] {
  const to = index + by;
  if (index < 0 || index >= pages.length || to < 0 || to >= pages.length) return pages;
  const next = [...pages];
  next.splice(to, 0, ...next.splice(index, 1));
  return next;
}

export const pageToFront = (pages: FaxPageItem[], index: number) => movePage(pages, index, -index);

export const removePage = (pages: FaxPageItem[], id: string) => pages.filter((page) => page.id !== id);

/** Where a barcode page sits when it is not the first page, or -1. The receiver's system reads the barcode page first. */
export const barcodeNotFirst = (pages: FaxPageItem[]) => (pages[0]?.barcode ? -1 : pages.findIndex(({ barcode }) => barcode));

/** Whose pages are in the fax. */
export const patientsIn = (pages: FaxPageItem[]) => [...new Set(pages.flatMap(({ patient }) => (patient ? [patient] : [])))];

/** Why this fax cannot go out, or nothing. Two patients' pages in one fax would show one patient's record to the other's receiver. */
export function pagesLock(pages: FaxPageItem[]): string {
  const patients = patientsIn(pages);
  if (patients.length > 1) return `This fax holds pages of ${patients.length} patients: ${patients.join(' and ')}. Send one fax per patient.`;
  return pages.length > MAX_FAX_PAGES ? `A fax can hold at most ${MAX_FAX_PAGES} pages. This one has ${pages.length}.` : '';
}
