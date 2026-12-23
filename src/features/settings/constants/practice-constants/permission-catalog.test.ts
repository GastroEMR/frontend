import { describe, expect, it } from 'vitest';
import type { PermissionDefinition } from '../../../../sdk/schemas';
import { applyNotifyRule } from './permission-catalog';

const GROUP = 'Scheduling — Wait List';
const catalog: PermissionDefinition[] = [
  'schedule.view_waitlist',
  'schedule.manage_waitlist',
  'schedule.notify_waitlist',
].map((code) => ({ code, name: code, description: '', group: GROUP }))
  .concat({ code: 'leads.view_leads', name: 'v', description: '', group: 'Leads — Leads' });

const step = (before: string[], after: string[]) =>
  [...applyNotifyRule(new Set(before), new Set(after), catalog)].sort();

describe('applyNotifyRule', () => {
  it('switching a permission on switches the section notifications on', () => {
    expect(step([], ['schedule.view_waitlist'])).toEqual(['schedule.notify_waitlist', 'schedule.view_waitlist']);
  });

  it('keeps notifications off when switched off by hand, until another permission goes on', () => {
    const off = ['schedule.view_waitlist'];
    expect(step(['schedule.view_waitlist', 'schedule.notify_waitlist'], off)).toEqual(off);
    expect(step(off, [...off, 'schedule.manage_waitlist'])).toContain('schedule.notify_waitlist');
  });

  it('switching the last permission off switches notifications off', () => {
    expect(step(['schedule.view_waitlist', 'schedule.notify_waitlist'], ['schedule.notify_waitlist'])).toEqual([]);
  });

  it('never lets notifications go on alone', () => {
    expect(step([], ['schedule.notify_waitlist'])).toEqual([]);
  });

  it('leaves sections without a notifications toggle alone', () => {
    expect(step([], ['leads.view_leads'])).toEqual(['leads.view_leads']);
  });
});
