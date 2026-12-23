import { describe, expect, it } from 'vitest';
import { documentListParams } from './use-patient-documents';
describe('documentListParams', () => {
  const page = { page: 2, page_size: 10 };

  it('sends only the page when nothing narrows the list — no default ordering', () => {
    expect(documentListParams({}, page)).toEqual(page);
    expect(documentListParams({ search: '   ', documentType: '', sort: null }, page)).toEqual(page);
  });

  it('trims the search and adds the type filter only when set', () => {
    expect(documentListParams({ search: '  intake ', documentType: 'Intake Form' }, page)).toEqual({
      ...page,
      search: 'intake',
      document_type: 'Intake Form',
    });
  });

  it("maps a column sort onto the API's ordering field", () => {
    expect(documentListParams({ sort: { key: 'type', direction: 'asc' } }, page).ordering).toBe('document_type');
    expect(documentListParams({ sort: { key: 'date', direction: 'desc' } }, page).ordering).toBe('-created_at');
    expect(documentListParams({ sort: { key: 'name', direction: 'desc' } }, page).ordering).toBe('-name');
  });
});
