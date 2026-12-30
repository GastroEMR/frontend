import { describe, expect, it } from 'vitest';
import { PATIENTS } from '../../../dummy-data/data/people';
import { SAMPLE_VOICE_CALLS, SLOTS_OFFERED, TAUGHT_ANSWERS } from '../data/voice-calls-data';
import { aloneRows, CALL_BADGE, CALL_VIEWS, EMPTY_CALL_STATE, callHistory, callStatus, callsAlone, confirmSteps, confirmText, type CallStatus } from './use-voice-calls';

const call = (id: string) => SAMPLE_VOICE_CALLS.find((row) => row.id === id)!;
const at = '2026-01-05T10:00:00Z';

describe('voice agent design', () => {
  it('holds a picked time until staff confirm or release it', () => {
    expect(callStatus(call('omar'), EMPTY_CALL_STATE)).toBe('hold');
    expect(callStatus(call('omar'), { ...EMPTY_CALL_STATE, booked: { omar: at } })).toBe('booked');
    expect(callStatus(call('omar'), { ...EMPTY_CALL_STATE, released: { omar: at } })).toBe('released');
    expect(callStatus(call('omar'), { ...EMPTY_CALL_STATE, released: { omar: at }, closed: { omar: at } })).toBe('closed');
    expect(callStatus(call('lena'), EMPTY_CALL_STATE)).toBe('booked');
  });

  it('never leaves an urgent or transferred call for staff to approve', () => {
    expect(callStatus(call('grace'), { ...EMPTY_CALL_STATE, booked: { grace: at } })).toBe('urgent');
    expect(callStatus(call('billing'), EMPTY_CALL_STATE)).toBe('transferred');
    // The agent asked an urgent caller nothing after the symptoms.
    expect(call('grace').lines.filter(({ who }) => who === 'agent')).toHaveLength(2);
  });

  it('offers three times and no procedure', () => {
    SAMPLE_VOICE_CALLS.filter(({ offered }) => offered).forEach(({ offered }) => expect(offered).toHaveLength(SLOTS_OFFERED));
    expect(call('victor').offered).toBeUndefined();
    expect(callStatus(call('victor'), EMPTY_CALL_STATE)).toBe('task');
    expect(callStatus(call('ivan'), EMPTY_CALL_STATE)).toBe('task');
  });

  it('opens every call by saying it is automated and recorded', () => {
    SAMPLE_VOICE_CALLS.forEach(({ lines }) => expect(lines[0].text).toMatch(/automated assistant.*recorded.*911/));
  });

  it('books a caller with no chart on a lead, never on a new patient', () => {
    expect(confirmSteps(call('marisol')).join()).toContain('Converts the lead to a patient, after you check');
    expect(confirmSteps(call('omar'))[1]).toContain('chart of Omar Haddad');
    expect(callHistory(call('marisol'), EMPTY_CALL_STATE).map(({ text }) => text)).toContain('No chart matched. The agent created a lead');
  });

  it('texts the time and never the reason for the visit', () => {
    const text = confirmText(call('marisol'));
    expect(text).toContain('Reply STOP');
    expect(text.toLowerCase()).not.toContain('reflux');
  });

  it('releases a held time nobody confirmed, and lets the front desk close the call-back', () => {
    expect(callStatus(call('hannah'), EMPTY_CALL_STATE)).toBe('released');
    expect(callHistory(call('hannah'), EMPTY_CALL_STATE).map(({ text }) => text).join()).toContain('Not confirmed within');
    expect(callStatus(call('hannah'), { ...EMPTY_CALL_STATE, closed: { hannah: at } })).toBe('closed');
    expect(callStatus(call('ivan'), { ...EMPTY_CALL_STATE, closed: { ivan: at } })).toBe('closed');
    expect(callHistory(call('lena'), EMPTY_CALL_STATE).map(({ text }) => text).join()).toContain('Taylor Quinn confirmed');
  });

  it('reads the offered times earliest first, and shows only what the caller said', () => {
    SAMPLE_VOICE_CALLS.forEach(({ offered, picked }) => {
      if (!offered) return;
      expect(offered).toEqual([...offered].sort());
      if (picked !== undefined) expect(picked).toBeLessThan(offered.length);
    });
    expect(call('grace').dob).toBe('');
    expect(call('grace').name).toBe('');
  });

  it('uses the number, chart and birth date of a sample patient', () => {
    SAMPLE_VOICE_CALLS.forEach(({ name, match, phone, dob }) => {
      const chart = PATIENTS.find((row) => row.name === (name || match?.name));
      if (chart) expect({ mrn: match?.mrn, phone, dob: dob || chart.dob }).toEqual({ mrn: chart.mrn, phone: chart.phone, dob: chart.dob });
    });
  });

  it('never says on the call that staff confirm it: the agent may do that alone', () => {
    SAMPLE_VOICE_CALLS.forEach(({ lines }) => lines.forEach(({ text }) => expect(text).not.toMatch(/staff confirm/)));
  });

  it('books alone only for an existing patient, up to the room left today', () => {
    const ids = (room: number, state = EMPTY_CALL_STATE) => callsAlone(SAMPLE_VOICE_CALLS, state, room).map(({ id }) => id);
    // Marisol has no chart, so that held time still waits for staff. Rosa's new member ID passes the same rule.
    expect(ids(25)).toEqual(['omar', 'rosa']);
    expect(ids(0)).toEqual([]);
    const done = { ...EMPTY_CALL_STATE, booked: { omar: at }, alone: { omar: at } };
    expect(callStatus(call('omar'), done)).toBe('alone');
    expect(callHistory(call('omar'), done).map(({ text }) => text).join()).toContain('on its own');
    expect(callHistory(call('omar'), done).map(({ text }) => text).join()).not.toContain('You confirmed');
    expect(aloneRows(done, SAMPLE_VOICE_CALLS)).toMatchObject([{ id: 'omar', looked: false }]);
    expect(callStatus(call('omar'), { ...done, looked: { omar: at } })).toBe('booked');
    // Staff cancelled it: it stays cancelled, and is off the list to look at.
    const undone = { ...done, booked: {}, released: { omar: at } };
    expect(callStatus(call('omar'), undone)).toBe('released');
    expect(callsAlone(SAMPLE_VOICE_CALLS, { ...undone, released: {} }, 25).map(({ id }) => id)).toEqual(['rosa']);
    expect(aloneRows(undone, SAMPLE_VOICE_CALLS)[0].looked).toBe(true);
  });

  it('answers a taught question, and saves a summary of every call', () => {
    expect(callStatus(call('hours'), EMPTY_CALL_STATE)).toBe('answered');
    expect(call('hours').lines.map(({ text }) => text).join()).toContain(TAUGHT_ANSWERS[0].answer);
    SAMPLE_VOICE_CALLS.forEach(({ summary }) => expect(summary).not.toBe(''));
    expect(callHistory(call('hours'), EMPTY_CALL_STATE).map(({ text }) => text)).toContain('The agent saved a summary of the call');
  });

  it('opens a task for billing for a new member ID, and updates the chart alone only when fully autonomous', () => {
    expect(callStatus(call('rosa'), EMPTY_CALL_STATE)).toBe('billing');
    expect(callStatus(call('rosa'), { ...EMPTY_CALL_STATE, updated: { rosa: at } })).toBe('updated');
    const done = { ...EMPTY_CALL_STATE, updated: { rosa: at }, alone: { rosa: at } };
    expect(callStatus(call('rosa'), done)).toBe('alone');
    expect(aloneRows(done, SAMPLE_VOICE_CALLS)).toMatchObject([{ id: 'rosa', step: 'Update the member ID or insurance on the chart', looked: false }]);
    expect(callStatus(call('rosa'), { ...done, looked: { rosa: at } })).toBe('updated');
    // Staff put the old details back: the task for billing is open again, and the agent does not redo it.
    const undone = { ...done, updated: {}, released: { rosa: at } };
    expect(callStatus(call('rosa'), undone)).toBe('billing');
    expect(callsAlone(SAMPLE_VOICE_CALLS, undone, 25).map(({ id }) => id)).toEqual(['omar']);
  });

  it('opens a call-back task when nobody picks up a transfer to a live person', () => {
    expect(callStatus(call('maya'), EMPTY_CALL_STATE)).toBe('task');
    expect(callHistory(call('maya'), EMPTY_CALL_STATE).map(({ text }) => text)).toContain('The agent transferred the call to Front desk. Nobody picked up');
    expect(callHistory(call('billing'), EMPTY_CALL_STATE).map(({ text }) => text).join()).not.toContain('Nobody picked up');
  });

  it('puts every status in exactly one view', () => {
    (Object.keys(CALL_BADGE) as CallStatus[]).forEach((status) => {
      expect(CALL_VIEWS.filter(({ has }) => has?.includes(status))).toHaveLength(1);
    });
  });
});
