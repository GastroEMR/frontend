/**
 * The referring provider update agent as a design: every 6 months it checks each referring provider's phone number, fax
 * number and address against the NPI registry and the provider's own website, and prepares any change for staff. The
 * same list holds a directory of providers near the office. No agent exists behind it, so the screen is on the dummy
 * data only (`docs/ai-agents/27-referring-provider-update.md`).
 */
import dayjs from '../../../lib/dayjs';

/** Months between two checks of one provider. */
export const CHECK_MONTHS = 6;

/** The contact information the agent compares. */
export const FIELDS = ['phone', 'fax', 'address'] as const;
export type Field = (typeof FIELDS)[number];
export const FIELD_LABEL: Record<Field, string> = { phone: 'Phone number', fax: 'Fax number', address: 'Address' };
export type Contact = Record<Field, string>;

/** Where the agent looks a provider up. */
export const SOURCES = ['npi', 'website'] as const;
export type Source = (typeof SOURCES)[number];
export const SOURCE_LABEL: Record<Source, string> = { npi: 'NPI registry', website: 'Provider\'s website' };

export interface ReferringProvider extends Contact {
  id: string;
  name: string;
  npi: string;
  specialty: string;
  practice: string;
  /** The day of the last check. */
  lastChecked: string;
  /** What the last check came back with: the provider was found, not found, or the registry shows the provider as retired. */
  result: 'found' | 'not-found' | 'retired';
  /** What each source shows, for a provider that was found. A field left out was not shown by that source. */
  sources?: Partial<Record<Source, Partial<Contact>>>;
}

const checked = (daysAgo: number) => dayjs().subtract(daysAgo, 'day').format('YYYY-MM-DD');

export const SAMPLE_REFERRING_PROVIDERS: ReferringProvider[] = [
  // Nothing changed: both sources show what is on record.
  {
    id: 'park', name: 'Helen Park, MD', npi: '1093817465', specialty: 'Internal Medicine', practice: 'Valley Internal Medicine',
    phone: '(614) 555-0142', fax: '(614) 555-0143', address: '480 Olentangy River Rd, Columbus, OH 43215', lastChecked: checked(3), result: 'found',
    sources: {
      npi: { phone: '(614) 555-0142', fax: '(614) 555-0143', address: '480 Olentangy River Rd, Columbus, OH 43215' },
      website: { phone: '(614) 555-0142', fax: '(614) 555-0143', address: '480 Olentangy River Rd, Columbus, OH 43215' },
    },
  },
  // Fax changed, and both sources show the same new number.
  {
    id: 'ortega', name: 'Samuel Ortega, DO', npi: '1487205936', specialty: 'Family Medicine', practice: 'Riverside Family Practice',
    phone: '(614) 555-0155', fax: '(614) 555-0156', address: '2210 Riverside Dr, Columbus, OH 43221', lastChecked: checked(3), result: 'found',
    sources: {
      npi: { phone: '(614) 555-0155', fax: '(614) 555-0198', address: '2210 Riverside Dr, Columbus, OH 43221' },
      website: { phone: '(614) 555-0155', fax: '(614) 555-0198', address: '2210 Riverside Dr, Columbus, OH 43221' },
    },
  },
  // Phone changed, and the two sources show different numbers.
  {
    id: 'desai', name: 'Anita Desai, MD', npi: '1629048371', specialty: 'Internal Medicine', practice: 'Dublin Primary Care',
    phone: '(614) 555-0161', fax: '(614) 555-0162', address: '7001 Post Rd, Dublin, OH 43016', lastChecked: checked(3), result: 'found',
    sources: {
      npi: { phone: '(614) 555-0177', fax: '(614) 555-0162', address: '7001 Post Rd, Dublin, OH 43016' },
      website: { phone: '(614) 555-0190', fax: '(614) 555-0162', address: '7001 Post Rd, Dublin, OH 43016' },
    },
  },
  // Not in the registry under this NPI, and no website was found.
  {
    id: 'whitfield', name: 'Grace Whitfield, NP', npi: '1750392846', specialty: 'Family Medicine', practice: 'Northside Family Health',
    phone: '(614) 555-0170', fax: '(614) 555-0171', address: '915 N High St, Columbus, OH 43201', lastChecked: checked(3), result: 'not-found',
  },
  // The registry shows the NPI as deactivated.
  {
    id: 'klein', name: 'Robert Klein, MD', npi: '1326475098', specialty: 'Internal Medicine', practice: 'Westerville Medical Group',
    phone: '(614) 555-0183', fax: '(614) 555-0184', address: '60 N State St, Westerville, OH 43081', lastChecked: checked(3), result: 'retired',
  },
  // Checked four months ago with nothing changed. Not due yet.
  {
    id: 'brandt', name: 'Thomas Brandt, MD', npi: '1568230714', specialty: 'Cardiology', practice: 'Grove City Heart Care',
    phone: '(614) 555-0126', fax: '(614) 555-0127', address: '3300 Broadway, Grove City, OH 43123', lastChecked: checked(122), result: 'found',
    sources: {
      npi: { phone: '(614) 555-0126', fax: '(614) 555-0127', address: '3300 Broadway, Grove City, OH 43123' },
      website: { phone: '(614) 555-0126', fax: '(614) 555-0127' },
    },
  },
];

/** How far from the office the directory reaches. Suggested default, the client can change it. */
export const RADIUS_OPTIONS = [10, 25, 50] as const;
export const DEFAULT_RADIUS = 25;

/** A provider of the area directory, filled from the NPI registry. `miles` is the distance from the office. */
export interface DirectoryProvider extends Contact { npi: string; name: string; specialty: string; practice: string; miles: number }

export const SAMPLE_DIRECTORY: DirectoryProvider[] = [
  { npi: '1093817465', name: 'Helen Park, MD', specialty: 'Internal Medicine', practice: 'Valley Internal Medicine', phone: '(614) 555-0142', fax: '(614) 555-0143', address: '480 Olentangy River Rd, Columbus, OH 43215', miles: 2 },
  { npi: '1841907352', name: 'Marcus Feld, MD', specialty: 'Family Medicine', practice: 'Clintonville Family Medicine', phone: '(614) 555-0111', fax: '(614) 555-0112', address: '3620 N High St, Columbus, OH 43214', miles: 4 },
  { npi: '1902746815', name: 'Lena Novak, DO', specialty: 'Internal Medicine', practice: 'Upper Arlington Internists', phone: '(614) 555-0115', fax: '(614) 555-0116', address: '1840 Zollinger Rd, Columbus, OH 43221', miles: 6 },
  { npi: '1273640981', name: 'Owen Castillo, MD', specialty: 'Cardiology', practice: 'Central Ohio Heart Group', phone: '(614) 555-0119', fax: '(614) 555-0120', address: '500 E Main St, Columbus, OH 43215', miles: 9 },
  { npi: '1640285193', name: 'Priya Raman, MD', specialty: 'Family Medicine', practice: 'Hilliard Family Care', phone: '(614) 555-0123', fax: '(614) 555-0124', address: '4000 Main St, Hilliard, OH 43026', miles: 12 },
  { npi: '1518367042', name: 'Daniel Ashby, MD', specialty: 'Oncology', practice: 'Westerville Cancer Care', phone: '(614) 555-0130', fax: '(614) 555-0131', address: '250 Polaris Pkwy, Westerville, OH 43082', miles: 16 },
  { npi: '1736019428', name: 'Joan Mercer, NP', specialty: 'Family Medicine', practice: 'Delaware Community Health', phone: '(740) 555-0134', fax: '(740) 555-0135', address: '120 W William St, Delaware, OH 43015', miles: 28 },
  { npi: '1385920467', name: 'Victor Hale, MD', specialty: 'Internal Medicine', practice: 'Newark Medical Associates', phone: '(740) 555-0138', fax: '(740) 555-0139', address: '75 S Terrace Ave, Newark, OH 43055', miles: 37 },
];
