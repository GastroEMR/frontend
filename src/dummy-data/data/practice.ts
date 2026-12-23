import catalog from '../catalog.json';
import { find, idOf, remember, type Row } from '../fill';
import { rowsOf, type DummyArea, type Handler } from '../server';
import { at, day, LOCATIONS, ME, nameOf, pick, PROVIDERS, STAFF, times } from './people';

const roleId = (name: string) => idOf(`role ${name}`);
const NON_CLINICAL = ['Super Admin', 'Practice Admin', 'Front Desk / Scheduler', 'Billing Admin', 'Inventory / Materials'];
const roles = () => catalog.roleColumns.map((name, i): Row => ({
  uuid: roleId(name), name, type: NON_CLINICAL.includes(name) ? 'staff' : 'clinical', description: `${name} access`,
  codes: catalog.permissions.map((p) => p.code).filter((_, n) => i < 2 || n % (i + 1) !== 0), is_protected: i === 0,
  user_count: i % 4 + 1, created_by_name: 'System', created_at: at(-365), updated_by_name: ME.full_name, updated_at: at(-i - 3),
}));

const users = () => [
  ...STAFF.map((s, i): Row => ({
    ...s, profile_uuid: s.uuid, type: 'user', status: i === 4 ? 'pending' : 'active', phone: `(555) 555-02${10 + i}`,
    locations: [LOCATIONS[0].name], access_role: roleId(String(s.role)), access_role_name: s.role, last_login: at(-i, '08:10'),
    kiosk_access: i < 3, date_joined: at(-300 + i * 10), created_by: 'System',
  })),
  ...PROVIDERS.map((p, i): Row => ({
    ...p, profile_uuid: p.uuid, type: 'provider', status: 'active', role: p.provider_type, phone: `(555) 555-03${10 + i}`,
    locations: LOCATIONS.slice(0, 2).map((l) => l.name), access_role: roleId('Physician'), access_role_name: i === 3 ? 'NP / PA' : 'Physician',
    last_login: at(-i, '07:45'), date_joined: at(-320), created_by: 'System', provider: p,
  })),
];

const WEEKDAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'];

const profile = (short_name: string, name: string): Row => ({
  uuid: idOf(name), short_name, kind: short_name === 'ASC' ? 'Ambulatory surgery center' : 'Clinic', name, specialty: 'Gastroenterology',
  group_npi: '0000000000', website: 'www.example.com', contact_number: '(555) 555-0100', fax_number: '(555) 555-0101', email: 'office@example.com',
  contact_person: 'Robin Ellis', time_zone: 'America/Chicago', information: 'Digestive health care', appointment_type_count: 8,
  address_line1: '100 Example Parkway', city: 'Springfield', state: 'IL', zip_code: '62701', billing_same_as_physical: true, claim_form: 'CMS-1500',
  place_of_service: short_name === 'ASC' ? 'Ambulatory Surgical Center (24)' : 'Office (11)', taxonomy_code: '207RG0100X', tax_id: '00-0000000', accepts_assignment: true,
  office_hours: WEEKDAYS.map((weekday) => ({ day: weekday, isOpen: true, openTime: '08:00', closeTime: '17:00' })),
});

export const PRINT_CONFIG: Row = {
  uuid: idOf('print config'), name: 'GastroEMR letterhead', description: 'Default letterhead', header_text: 'GastroEMR', layout: 'text_only',
  logo_alignment: 'left', text_alignment: 'left', text_style: { is_bold: true, size: 'normal' }, practice_fields: ['practiceName', 'address', 'phone', 'fax'],
  footer_fields: ['confidentialFooter', 'pageNumber'], header_height: 80, footer_height: 40, is_default: true, versions: 2,
  created_by_name: 'System', created_at: at(-200), updated_by_name: ME.full_name, updated_at: at(-12),
};

/** A new provider or staff member joins the users list, invited and not signed in yet. */
const addUser = (type: 'provider' | 'user'): Handler => ({ body }) => {
  const uuid = idOf(`user ${new Date().toISOString()}`);
  const full_name = [body.first_name, body.last_name].filter(Boolean).join(' ');
  const row: Row = {
    ...body, uuid, profile_uuid: uuid, type, name: full_name, full_name, role: body.role ?? body.provider_type, status: 'pending',
    access_role_name: roles().find((role) => role.uuid === body.access_role)?.name ?? '', locations: [], last_login: null, date_joined: new Date().toISOString(), created_by: ME.full_name,
  };
  rowsOf('/api/settings/practice/users/').unshift(row);
  remember([row]);
  return row;
};

export const practice: DummyArea = {
  lists: {
    '/api/settings/practice/users/': { rows: users },
    '/api/settings/practice/locations/': { rows: () => LOCATIONS, match: (_, name) => (name === 'provider' ? true : undefined) },
    '/api/settings/practice/roles/': { rows: roles },
    '/api/settings/practice/permissions/': { rows: () => catalog.permissions },
    '/api/settings/practice/profiles/': { rows: () => [profile('Clinic', 'GastroEMR Clinic'), profile('ASC', 'GastroEMR Endoscopy Center')] },
    '/api/settings/practice/print-configurations/': { rows: () => [PRINT_CONFIG] },
    '/api/settings/availability/providers/': {
      rows: () => PROVIDERS.map((p, i) => ({ ...p, availability_slot_count: 5, block_day_count: i % 3, last_updated_at: at(-i - 2), last_updated_by: ME.full_name })),
    },
    '/api/settings/availability/providers/:uuid/block-days/': {
      rows: ({ uuid }) => times(uuid === PROVIDERS[0].uuid ? 0 : 2, (i) => ({
        uuid: idOf(`block ${uuid} ${i}`), title: pick(['Conference', 'Vacation'], i), start_date: day(14 + i * 9), end_date: day(15 + i * 9),
        start_time: '08:00:00', end_time: '17:00:00', timezone: 'America/Chicago', location_name: 'All locations', updated_at: at(-4),
      })),
    },
  },
  handlers: {
    'GET /api/settings/practice/users/me/': () => rowsOf('/api/settings/practice/users/').find((row) => row.uuid === ME.uuid),
    'POST /api/settings/practice/providers/': addUser('provider'),
    'POST /api/settings/practice/staff/': addUser('user'),
    'GET /api/settings/practice/providers/:uuid/': ({ params }) => find(params.uuid),
    'GET /api/settings/practice/staff/:uuid/': ({ params }) => find(params.uuid),
    'GET /api/settings/practice/users/:uuid/kiosk-pin/': () => ({ pin: '1234' }),
    'GET /api/settings/availability/providers/:uuid/slots/': ({ params }) => ({
      provider_name: nameOf(params.uuid), timezone: 'America/Chicago', overrides: [],
      ranges: [{
        effective_from: day(-90), effective_to: null,
        days: WEEKDAYS.map((day_of_week, i) => ({
          day_of_week,
          blocks: [{ start_time: '08:00:00', end_time: '17:00:00', location: pick(LOCATIONS, i).uuid, location_name: pick(LOCATIONS, i).name, appointment_types: [], slot_duration_minutes: 30 }],
        })),
      }],
    }),
  },
};
