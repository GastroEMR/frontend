import { describe, expect, it } from 'vitest';
import { DONE_ROOM_KIOSK, HISTORY_QUESTIONS, SAMPLE_ROOM_KIOSK, SYMPTOM_QUESTIONS } from '../data/room-kiosk-data';
import { chartKiosk, HAS_ROOM_KIOSK, kioskNotes, kioskStatus, roomKioskFor, withSession } from './use-room-kiosk';

const waiting = SAMPLE_ROOM_KIOSK['10360'];
const inChart = SAMPLE_ROOM_KIOSK['10325'];
const lobby = SAMPLE_ROOM_KIOSK['10262'];

describe('in-room kiosk design', () => {
  it('is not there without the dummy data', () => {
    expect(HAS_ROOM_KIOSK).toBe(false);
    expect(roomKioskFor('10360')).toBeUndefined();
    expect(roomKioskFor('10360', true)).toBe(waiting);
    expect(roomKioskFor('99999', true)).toBe(DONE_ROOM_KIOSK);
  });

  it('asks about medicines, allergies, surgeries and new conditions, then about symptoms', () => {
    expect(HISTORY_QUESTIONS.map(({ id }) => id)).toEqual(['medicines', 'allergies', 'surgeries', 'conditions']);
    expect(SYMPTOM_QUESTIONS.length).toBeGreaterThan(0);
  });

  it('writes each answer as one note line, in the patient\'s words', () => {
    const notes = kioskNotes(waiting.answers!);
    expect(notes.history).toHaveLength(4);
    expect(notes.history[0]).toBe('Medicines: changed. Started ibuprofen for knee pain, most days.');
    expect(notes.history[1]).toBe('Allergies: no change');
    expect(notes.symptoms[0]).toContain('Belly pain: yes.');
    expect(kioskNotes({ pain: { yes: true, text: ' ' } }).symptoms).toEqual(['Belly pain: yes']);
  });

  it('keeps the time markers in order: room, kiosk start, clinician in, clinician out', () => {
    expect(lobby.markers).toEqual({});
    expect(waiting.markers).toMatchObject({ roomedBy: 'Jordan Ellis, MA', roomedAt: expect.any(String), kioskStartedAt: expect.any(String) });
    expect(waiting.markers.clinicianInAt).toBeUndefined();
    expect(inChart.markers.clinicianInAt).toBeTruthy();
    expect(inChart.markers.clinicianOutAt).toBeUndefined();
    expect(DONE_ROOM_KIOSK.markers.clinicianOutAt).toBeTruthy();
  });

  it('waits for the MA with staff, and transfers the notes alone when fully autonomous', () => {
    expect(kioskStatus(lobby)).toBe('none');
    expect(kioskStatus(waiting, {}, 'staff')).toBe('check');
    expect(kioskStatus(waiting, { addedAt: '2026-01-05T10:00:00Z' }, 'staff')).toBe('added');
    expect(kioskStatus(waiting, {}, 'autonomous')).toBe('alone');
    expect(kioskStatus(inChart, {}, 'staff')).toBe('added');
  });

  it('shows the provider the kiosk notes only once they are in the chart', () => {
    expect(chartKiosk(waiting, {}, 'staff')).toBeUndefined();
    expect(chartKiosk(lobby, {}, 'autonomous')).toBeUndefined();
    expect(chartKiosk(waiting, {}, 'autonomous')!.history).toHaveLength(4);
    expect(chartKiosk(inChart)!.symptoms).toHaveLength(3);
    expect(chartKiosk(undefined)).toBeUndefined();
  });

  it('replaces the sample with what the patient enters on the tablet, unchecked, with the start time', () => {
    const started = withSession(inChart, { startedAt: '2026-01-05T10:00:00' });
    expect(started.answers).toBeUndefined();
    expect(started.markers).toMatchObject({ roomedBy: 'Priya Nair, MA', kioskStartedAt: '10:00 AM' });
    const state = { startedAt: '2026-01-05T10:00:00', answers: { pain: { yes: false, text: '' } } };
    expect(kioskStatus(inChart, state, 'staff')).toBe('check');
    expect(kioskNotes(withSession(inChart, state).answers!).symptoms).toEqual(['Belly pain: no']);
  });
});
