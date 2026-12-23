// App-wide dayjs plugins (utc/timezone), as main.tsx registers them.
import '../../../lib/dayjs';
import { describe, expect, it } from 'vitest';
import type { EncounterHistory, EncounterHistoryReport, EncounterTriage } from '../../../sdk/schemas';
import type { VisitNoteTemplate } from '../constants/visit-note-templates';
import { entryText, historyEntries, procedureLines, visitNoteLines } from './encounter-history';

const report = (over: Partial<EncounterHistoryReport> = {}) => ({
  kind: 'colonoscopy', status: 'signed', signed_at: null, signed_name: '', procedures_performed: ['45385 Snare'],
  indication: 'Screening', complications: '', findings: ['Polyp in the cecum.'], impression: 'One polyp.',
  recommendations: ['Repeat procedure in 3 years'], ...over,
}) as EncounterHistoryReport;

const procedure = (uuid: string, appointment: string, start: string, reports = [report()]) => ({
  uuid, appointment, procedure_name: 'Colonoscopy', provider_name: 'Dr Rao', start_datetime: start, timezone: 'America/New_York',
  status: 'closed', closed_at: null, reports,
}) as EncounterHistory;

const note = (uuid: string, appointment: string, start: string, answers: Record<string, unknown>, template?: string) => ({
  uuid, appointment, template, form_name: 'SOAP Note', answers, status: 'signed',
  visit: { start_datetime: start, timezone: 'America/New_York', appointment_type: { name: 'Consult' }, provider: { name: 'Dr Lee' } },
}) as unknown as EncounterTriage;

const soap = {
  id: 't1', title: 'SOAP Note', type: 'visit',
  sections: [
    { id: 's0', title: 'Subjective', fields: [{ key: 'a', type: 'textarea', label: 'Chief complaint' }, { key: 'b', type: 'textarea', label: 'History' }] },
    { id: 's1', title: 'Plan', fields: [{ key: 'c', type: 'table', label: 'Orders' }] },
  ],
} as VisitNoteTemplate;

describe('visitNoteLines', () => {
  it('prints a header row the way the note does — a stored ISO date in the platform format', () => {
    const dated = {
      id: 't2', title: 'Visit', type: 'visit',
      sections: [{ id: 's0', title: '', fields: [{ key: 'd', type: 'auto', control: 'date', source: 'service-date', label: 'Date:' }] }],
    } as VisitNoteTemplate;
    expect(visitNoteLines({ 'Date:': '2026-10-08' }, dated).map((l) => l.meta)).toEqual(['10-08-2026']);
    expect(visitNoteLines({ 'Date:': '2026-10-08' }).map((l) => l.meta)).toEqual(['2026-10-08']);
  });

  it('skips headings, printed lists and blanks; splits a table into rows', () => {
    const lines = visitNoteLines({
      Subjective: 'Subjective', 'Plan — items': 'Diet', 'Chief complaint': 'Heartburn', History: '  ',
      Orders: [['CBC', 'today'], ['', '']],
    });
    expect(lines.map((l) => [l.text, l.meta])).toEqual([['Chief complaint', 'Heartburn'], ['Orders', 'CBC | today']]);
  });

  it('follows the template order, answers no field claims last', () => {
    // jsonb hands keys back shortest first — not the order of the form.
    const lines = visitNoteLines({ Extra: 'x', Orders: [['CBC']], History: 'Two weeks', 'Chief complaint': 'Pain' }, soap);
    expect(lines.map((l) => l.text)).toEqual(['Chief complaint', 'History', 'Orders', 'Extra']);
  });
});

describe('procedureLines', () => {
  it('reads a report top to bottom and heads it when the visit has several', () => {
    const lines = procedureLines(report(), true);
    expect(lines.map((l) => l.text)).toEqual(['Colonoscopy report', 'Procedures', 'Indication', 'Finding 1', 'Impression', 'Recommendation']);
    expect(procedureLines(report())[0].text).toBe('Procedures');
  });
});

describe('historyEntries', () => {
  it('interleaves procedures and notes newest first and leaves out the open visit', () => {
    const entries = historyEntries(
      [procedure('p1', 'appt-1', '2026-08-01T14:00:00Z'), procedure('p2', 'current', '2026-10-01T14:00:00Z')],
      [note('n1', 'appt-2', '2026-09-01T14:00:00Z', { 'Chief complaint': 'Pain' }, 't1')],
      'current',
      [soap],
    );
    expect(entries.map((e) => e.key)).toEqual(['note-n1', 'procedure-p1']);
    expect(entries[0].label).toBe('09-01-2026 · SOAP Note · Dr Lee');
    expect(entries[0].status).toBe('Signed');
  });

  it('keeps every report of a bidirectional procedure under one entry', () => {
    const [entry] = historyEntries([procedure('p', 'a', '2026-08-01T14:00:00Z', [report(), report({ kind: 'egd', findings: [] })])], [], 'current');
    expect(entry.items.filter((i) => i.text.endsWith(' report')).map((i) => i.text)).toEqual(['Colonoscopy report', 'EGD report']);
  });

  it('copies an entry line by line', () => {
    expect(entryText({ label: 'Visit', items: [{ key: '1', text: 'Plan', meta: 'Diet' }, { key: '2', text: 'Heading' }] })).toBe('Visit\nPlan — Diet\nHeading');
  });
});
