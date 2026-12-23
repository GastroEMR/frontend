import { describe, expect, it } from 'vitest';
import type { PermissionDefinition, Role as ApiRole } from '../../../../sdk/schemas';
import { groupIntoModules } from './practice-use-permission-catalog';
import { catalogForType, fromApiRole, seedCodesForType } from './practice-use-roles';

const apiRole = (overrides: Partial<ApiRole> = {}): ApiRole => ({
  uuid: '2f1c9e1a-0000-4000-8000-000000000001',
  name: 'Front Desk',
  type: 'staff',
  description: 'Books patients in.',
  codes: ['schedule.view_appointment', 'schedule.add_appointment'],
  is_protected: false,
  user_count: 11,
  created_by_name: 'Amara Mensah',
  created_at: '2025-04-02T10:00:00Z',
  updated_by_name: 'Lucas Thomas',
  updated_at: '2026-07-15T13:22:00Z',
  ...overrides,
});

const permission = (code: string, group: string): PermissionDefinition => ({
  code,
  name: code,
  description: '',
  group,
});

describe('fromApiRole', () => {
  it("uses the row's uuid as the id — there is no integer id on the wire", () => {
    const role = fromApiRole(apiRole());

    expect(role.id).toBe('2f1c9e1a-0000-4000-8000-000000000001');
    expect(role).not.toHaveProperty('uuid');
  });

  it('maps every snake_case field the table and editor read', () => {
    const role = fromApiRole(apiRole());

    expect(role.userCount).toBe(11);
    expect(role.isProtected).toBe(false);
    expect(role.createdBy).toBe('Amara Mensah');
    expect(role.updatedBy).toBe('Lucas Thomas');
    expect(role.permissions).toEqual(['schedule.view_appointment', 'schedule.add_appointment']);
  });

  it('reads a role granting nothing as an empty list, not undefined', () => {
    // `codes` is optional on the generated type; the editor counts `.length`.
    expect(fromApiRole(apiRole({ codes: undefined })).permissions).toEqual([]);
    expect(fromApiRole(apiRole({ description: undefined })).description).toBe('');
  });
});

describe('groupIntoModules', () => {
  const catalog = [
    permission('patients.view_patient', 'Patients — General'),
    permission('patients.add_patient', 'Patients — General'),
    permission('patients.view_allergy', 'Patients — Allergies'),
    permission('schedule.view_appointment', 'Schedule — Appointments'),
    permission('dashboard.view', 'Dashboard'),
  ];

  it('groups by the code prefix, not by the group label', () => {
    expect(groupIntoModules(catalog).map((module) => module.id)).toEqual([
      'patients',
      'schedule',
      'dashboard',
    ]);
  });

  it('splits a module into one section per group, keeping catalog order', () => {
    const [patients] = groupIntoModules(catalog);

    expect(patients.label).toBe('Patients');
    expect(patients.sections.map((section) => section.name)).toEqual(['General', 'Allergies']);
    expect(patients.sections[0].permissions).toHaveLength(2);
  });

  it("counts a module's total across all of its sections — the rail shows it", () => {
    const [patients] = groupIntoModules(catalog);

    expect(patients.total).toBe(3);
  });

  it('files a group with no dash under General', () => {
    const dashboard = groupIntoModules(catalog).find((module) => module.id === 'dashboard')!;

    expect(dashboard.label).toBe('Dashboard');
    expect(dashboard.sections[0].name).toBe('General');
  });

  it('returns nothing for an empty catalog rather than throwing', () => {
    // What the editor renders against while the catalog is still in flight.
    expect(groupIntoModules([])).toEqual([]);
  });
});


describe('seedCodesForType', () => {
  const catalog = [
    permission('dashboard.view', 'Dashboard'),
    permission('patients.view_patient', 'Patients — General'),
    permission('patients.add_patient', 'Patients — General'),
    permission('patients.delete_patient', 'Patients — General'),
    permission('billing.view_claim', 'Billing — Claims'),
    permission('billing.submit_claim', 'Billing — Claims'),
  ];

  it('gives a staff role what can be read and nothing that changes anything', () => {
    expect(seedCodesForType('staff', catalog)).toEqual([
      'dashboard.view',
      'patients.view_patient',
      'billing.view_claim',
    ]);
  });

  it('gives a clinical role writes in its own modules and reads everywhere else', () => {
    const codes = seedCodesForType('clinical', catalog);

    // Writes where a clinician works...
    expect(codes).toContain('patients.add_patient');
    expect(codes).toContain('patients.delete_patient');
    // ...reads elsewhere, but no writes.
    expect(codes).toContain('billing.view_claim');
    expect(codes).not.toContain('billing.submit_claim');
  });

  it('never starts a clinical role able to see every provider\'s appointments (KAN-1846)', () => {
    const withViewAll = [...catalog, permission('schedule.view_all_appointments', 'Scheduling — Appointments')];

    expect(seedCodesForType('clinical', withViewAll)).not.toContain('schedule.view_all_appointments');
    expect(seedCodesForType('staff', withViewAll)).toContain('schedule.view_all_appointments');
  });

  it('never offers a clinical role everyone\'s time or editing it (KAN-2533)', () => {
    const time = [
      permission('reports.view_all_time', 'Reports — Time Reports'),
      permission('reports.edit_time_entry', 'Reports — Time Reports'),
    ];
    const codes = (type: 'clinical' | 'staff') => catalogForType(type, [...catalog, ...time]).map((row) => row.code);

    expect(codes('clinical')).not.toContain('reports.view_all_time');
    expect(codes('clinical')).not.toContain('reports.edit_time_entry');
    expect(codes('staff')).toContain('reports.edit_time_entry');
  });

  it('grants no code twice — a duplicate would double a granted count', () => {
    const codes = seedCodesForType('clinical', catalog);

    expect(new Set(codes).size).toBe(codes.length);
  });

  it('never invents a code the catalog does not define', () => {
    // The API rejects an unknown code, so a seed that produced one would make
    // every new role of that type unsaveable.
    const known = new Set(catalog.map((entry) => entry.code));

    for (const type of ['clinical', 'staff'] as const) {
      for (const code of seedCodesForType(type, catalog)) {
        expect(known.has(code)).toBe(true);
      }
    }
  });

  it('never starts a role with everything — that is the editor\'s job', () => {
    // `admin` used to do exactly this, and was one dropdown away from an
    // accidental super admin.
    for (const type of ['clinical', 'staff'] as const) {
      expect(seedCodesForType(type, catalog).length).toBeLessThan(catalog.length);
    }
  });
});
