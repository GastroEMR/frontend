import { describe, expect, it } from 'vitest';
import { appointmentRows, schedule } from '../../../dummy-data/data/schedule';
import { templateSections } from '../../../dummy-data/data/settings';
import { register } from '../../../dummy-data/server';
import dayjs from '../../../lib/dayjs';
import { DEFAULT_KEEP_DAYS, KEEP_DAYS, SAMPLE_SCRIBE_VISITS } from '../data/scribe-data';
import { deleteOn, draftOf, linesToCopy, SCRIBE_VISITS, scribeLock, scribeVisitFor } from './use-scribe';

const [visit] = SAMPLE_SCRIBE_VISITS;
const all = visit.lines.length;
const section = (field: string, heard = all) => draftOf(visit, heard).find((row) => row.field === field);

describe('AI scribe design', () => {
  it('is not there without the dummy data', () => {
    expect(SCRIBE_VISITS).toEqual([]);
    expect(scribeVisitFor('10325', 'Hannah Fitzgerald')).toBeUndefined();
  });

  it("belongs to a clinic visit that is ready to start on today's dummy schedule", () => {
    register(schedule);
    const row = appointmentRows().find((booked) => (booked.patient as { mrn: string }).mrn === visit.mrn && dayjs(String(booked.start_datetime)).isSame(dayjs(), 'day'));
    expect(row).toMatchObject({ patient: { name: visit.patient }, care_type: 'clinical', status: { system_code: 'ready_encounter' } });
  });

  it('drafts only for sections the note has, and names the ones it leaves blank', () => {
    const drafted = visit.sections.map(({ title }) => title);
    expect([...drafted, ...visit.blank].sort()).toEqual(templateSections.map(({ title }) => title).sort());
    visit.sections.forEach(({ field, title }) => expect(templateSections).toContainEqual(expect.objectContaining({ field, title })));
  });

  it('ties every sentence to something that was said, never to a gap', () => {
    [...visit.sections.flatMap(({ sentences }) => sentences), ...visit.toDo].forEach(({ from }) => {
      expect(from.length).toBeGreaterThan(0);
      from.forEach((line) => expect(['clinician', 'patient', 'other']).toContain(visit.lines[line]?.who));
    });
  });

  it('never writes what another person in the room said as the patient\'s own words', () => {
    const fromOther = visit.sections.flatMap(({ sentences }) => sentences).filter(({ from }) => from.some((line) => visit.lines[line].who === 'other'));
    expect(fromOther.length).toBeGreaterThan(0);
    fromOther.forEach(({ check }) => expect(check).toContain('not the patient'));
  });

  it('is for in-person visits: on a video visit the room microphone hears only the clinician', () => {
    expect(scribeLock('telehealth')).toContain('in-person visits');
    expect(scribeLock('in_person')).toBe('');
    expect(scribeLock(undefined)).toBe('');
  });

  it('keeps an unsigned recording for the time the practice sets: 30 days suggested, never 7', () => {
    expect(DEFAULT_KEEP_DAYS).toBe(30);
    expect(Math.min(...KEEP_DAYS)).toBeGreaterThan(7);
    expect(deleteOn('2026-01-05T10:00:00', 30).format('YYYY-MM-DD HH:mm')).toBe('2026-02-04 23:59');
  });

  it('drafts nothing from what came after the stop', () => {
    expect(draftOf(visit, 0)).toEqual([]);
    expect(section('chief-complaint', 4)).toBeDefined();
    expect(section('history-of-present-illness', 4)?.sentences.map(({ id }) => id)).toEqual(['followup', 'blood']);
    expect(section('physical-exam', 4)).toBeUndefined();
  });

  it('holds a section back until the clinician settles what was not clear', () => {
    const exam = section('physical-exam')!;
    expect(linesToCopy(exam, {})).toBeUndefined();
    expect(linesToCopy(exam, { tender: 'right' })).toHaveLength(2);
    expect(linesToCopy(exam, { tender: 'out' })).toEqual(['No masses and no guarding.']);
    expect(linesToCopy(section('review-of-systems')!, {})).toHaveLength(1);
  });
});
