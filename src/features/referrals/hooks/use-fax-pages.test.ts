import { describe, expect, it } from 'vitest';
import { SAMPLE_SOURCES } from '../data/fax-pages-data';
import { addSource, barcodeNotFirst, HAS_FAX_PAGES, MAX_FAX_PAGES, movePage, pagesLock, pagesOf, pageToFront, patientsIn, removePage } from './use-fax-pages';

const source = (id: string) => SAMPLE_SOURCES.find((row) => row.id === id)!;
const request = pagesOf(source('records-request'));
const labels = (pages: { label: string }[]) => pages.map(({ label }) => label);

describe('fax page builder design', () => {
  it('is not there without the dummy data', () => {
    expect(HAS_FAX_PAGES).toBe(false);
  });

  it('adds every page of a document once', () => {
    const once = addSource([], source('visit-note'));
    expect(addSource(once, source('visit-note'))).toHaveLength(2);
    expect(labels(addSource(once, source('pathology')))).toEqual(['Visit note, page 1', 'Visit note, page 2', 'Pathology report']);
  });

  it('moves a page up or down and leaves the list alone at its ends', () => {
    expect(labels(movePage(request, 2, -1))).toEqual(['Request letter', 'Barcode cover sheet', 'Signed release']);
    expect(movePage(request, 0, -1)).toBe(request);
    expect(movePage(request, 2, 1)).toBe(request);
  });

  it('finds a barcode page that is not first and moves it there', () => {
    expect(barcodeNotFirst(request)).toBe(2);
    const fixed = pageToFront(request, 2);
    expect(labels(fixed)).toEqual(['Barcode cover sheet', 'Request letter', 'Signed release']);
    expect(barcodeNotFirst(fixed)).toBe(-1);
    expect(barcodeNotFirst(pagesOf(source('visit-note')))).toBe(-1);
  });

  it('removes one page and keeps the rest in order', () => {
    expect(labels(removePage(request, request[1].id))).toEqual(['Request letter', 'Barcode cover sheet']);
  });

  it('sends a fax with no patient, and refuses one with two patients', () => {
    expect(pagesLock(request)).toBe('');
    expect(patientsIn(request)).toEqual([]);
    const mixed = addSource(pagesOf(source('visit-note')), source('labs'));
    expect(pagesLock(mixed)).toBe('This fax holds pages of 2 patients: Theodore Banks and Isaac Thornton. Send one fax per patient.');
  });

  it('refuses a fax that is too long', () => {
    const long = Array.from({ length: MAX_FAX_PAGES + 1 }, (_, i) => ({ ...request[0], id: `p${i}` }));
    expect(pagesLock(long)).toContain(`at most ${MAX_FAX_PAGES} pages`);
  });
});
