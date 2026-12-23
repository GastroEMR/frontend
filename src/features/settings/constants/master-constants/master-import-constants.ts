import { EntityEnum } from '../../../../sdk/schemas';

/**
 * Import rules and sample files for the Code Master CSV import.
 *
 * Everything here mirrors what the backend's parser actually accepts. The
 * samples are generated in the browser on purpose — there is no download
 * endpoint — so they are held as literal file bodies rather than assembled from
 * parts, and stay byte-for-byte what the parser was specified against.
 */

/** Hard limits the API enforces. Shown up front so a rejection is not the first the user hears of them. */
export const IMPORT_MAX_BYTES = 5 * 1024 * 1024;
export const IMPORT_MAX_ROWS = 20_000;

/** CPT categories the `category` column accepts. */
export const IMPORT_CATEGORY_VALUES = [
  'ENDOSCOPY',
  'OFFICE_VISIT',
  'DIAGNOSTIC',
  'PATHOLOGY',
  'ANESTHESIA',
  'INFUSION',
  'RADIOLOGY',
] as const;

/** Units a medication quantity may be measured in, for the Procedure import. */
export const IMPORT_UNIT_VALUES = ['ML', 'MG', 'GR', 'UN', 'F2', 'EA'] as const;

export interface ImportFieldRule {
  name: string;
  required: boolean;
  rules: string[];
}

export interface ImportEntityGuide {
  entity: EntityEnum;
  /** Label for the entity select. */
  label: string;
  /** Exact CSV header row the parser expects, in order. */
  headers: string[];
  fields: ImportFieldRule[];
  /** File name the sample downloads as. */
  sampleFileName: string;
  /** The sample file's literal contents. */
  sampleCsv: string;
}

/** Rules shared by both entities, so they cannot drift apart. */
const COMMON_FIELDS: ImportFieldRule[] = [
  {
    name: 'status',
    required: false,
    rules: [
      'Active or Inactive (0/1 are rejected)',
      'Blank or missing defaults to Active',
    ],
  },
];

export const IMPORT_GUIDES: Record<EntityEnum, ImportEntityGuide> = {
  [EntityEnum.ICD_CODES]: {
    entity: EntityEnum.ICD_CODES,
    label: 'ICD-10 Code',
    headers: ['code', 'description', 'status'],
    fields: [
      {
        name: 'code',
        required: true,
        rules: [
          'ICD-10 format (e.g. E11.9, I10, Z23)',
          'Upper-cased on import (e11.9 → E11.9)',
        ],
      },
      {
        name: 'description',
        required: true,
        rules: ['Maximum 255 characters'],
      },
      ...COMMON_FIELDS,
    ],
    sampleFileName: 'icd-codes-sample.csv',
    sampleCsv: `code,description,status
E11.9,"Type 2 diabetes mellitus without complications",Active
I10,"Essential (primary) hypertension",Active
Z23,"Encounter for immunization",Inactive
`,
  },
  [EntityEnum.CPT_CODES]: {
    entity: EntityEnum.CPT_CODES,
    label: 'Procedure Code',
    headers: [
      'code',
      'description',
      'category',
      'modifier',
      'ndc_number',
      'quantity',
      'unit_of_measure',
      'base_units',
      'status',
    ],
    fields: [
      {
        name: 'code',
        required: true,
        rules: [
          'CPT format (e.g. 99213, 70450)',
          'Upper-cased on import',
        ],
      },
      {
        name: 'description',
        required: true,
        rules: ['Maximum 255 characters'],
      },
      {
        name: 'category',
        required: true,
        rules: [`One of: ${IMPORT_CATEGORY_VALUES.join(', ')}`],
      },
      {
        name: 'modifier',
        required: false,
        rules: [
          'Up to four two-character modifiers, comma separated (e.g. 26,LT)',
          'Quote the cell when it holds more than one — "26,LT"',
        ],
      },
      {
        name: 'ndc_number',
        required: false,
        rules: ['National Drug Code, e.g. 57894-030-01'],
      },
      {
        name: 'quantity',
        required: false,
        rules: ['A number, up to three decimals'],
      },
      {
        name: 'unit_of_measure',
        required: false,
        rules: [`One of: ${IMPORT_UNIT_VALUES.join(', ')}`],
      },
      {
        name: 'base_units',
        required: false,
        rules: ['A number, up to two decimals'],
      },
      ...COMMON_FIELDS,
    ],
    sampleFileName: 'procedures-sample.csv',
    // The five billing columns are optional, but the sample carries them so a
    // downloaded template shows where they go rather than only naming them.
    sampleCsv: `code,description,category,modifier,ndc_number,quantity,unit_of_measure,base_units,status
99213,"Office/outpatient visit, established patient, 20-29 minutes",OFFICE_VISIT,,,,,,Active
45378,"Colonoscopy, flexible; diagnostic",ENDOSCOPY,"26,LT",,,,5,Active
45381,"Colonoscopy, flexible; with directed submucosal injection",ENDOSCOPY,,57894-030-01,20,ML,6,Active
`,
  },
  [EntityEnum.PAYERS]: {
    entity: EntityEnum.PAYERS,
    label: 'Payer',
    headers: ['name', 'payer_id', 'payer_type', 'status'],
    fields: [
      { name: 'name', required: true, rules: [] },
      {
        name: 'payer_id',
        required: true,
        rules: ['Re-imports match on this and update in place'],
      },
      { name: 'payer_type', required: true, rules: ['e.g. Commercial, Medicare, Medicaid'] },
      ...COMMON_FIELDS,
    ],
    sampleFileName: 'payers-sample.csv',
    sampleCsv: `name,payer_id,payer_type,status
Blue Cross Blue Shield of North Dakota,BCBSND,Commercial,Active
Medicare Part B — North Dakota,MCRND,Medicare,Active
`,
  },
  [EntityEnum.INSTRUMENTS]: {
    entity: EntityEnum.INSTRUMENTS,
    label: 'Instrument',
    headers: ['name', 'date_in_service', 'serial_number', 'manufacturer', 'model', 'status'],
    fields: [
      { name: 'name', required: true, rules: [] },
      { name: 'date_in_service', required: false, rules: ['MM/DD/YYYY, or blank'] },
      {
        name: 'serial_number',
        required: true,
        rules: ['Re-imports match on this and update in place'],
      },
      { name: 'manufacturer', required: false, rules: [] },
      { name: 'model', required: false, rules: [] },
      ...COMMON_FIELDS,
    ],
    sampleFileName: 'instruments-sample.csv',
    sampleCsv: `name,date_in_service,serial_number,manufacturer,model,status
Olympus CF-HQ190L,05/12/2023,2937461,Olympus,CF-HQ190L,Active
`,
  },
  [EntityEnum.CLINICIANS]: {
    entity: EntityEnum.CLINICIANS,
    label: 'Clinician Directory',
    headers: [
      'last_name', 'first_name', 'middle_name', 'title', 'suffix', 'clinic_name',
      'address_line1', 'address_line2', 'city', 'state', 'zip', 'phone', 'fax', 'status',
    ],
    fields: [
      { name: 'last_name', required: true, rules: [] },
      { name: 'first_name', required: true, rules: [] },
      {
        name: 'title',
        required: false,
        rules: ['MD, DO, NP, PA, PA-C, APRN, CNP, RN, DPM or DDS, or blank'],
      },
      { name: 'phone, fax', required: false, rules: ['10 digits, e.g. (701) 555-0142, or blank'] },
      {
        name: 'other columns',
        required: false,
        rules: ['Any other column may be blank', 'Rows are always added — the directory has no unique key'],
      },
      ...COMMON_FIELDS,
    ],
    sampleFileName: 'clinicians-sample.csv',
    sampleCsv: `last_name,first_name,middle_name,title,suffix,clinic_name,address_line1,address_line2,city,state,zip,phone,fax,status
Mensah,Amara,,MD,,Fargo Gastroenterology,3000 32nd Ave S,,Fargo,ND,58103,(701) 555-0142,(701) 555-0143,Active
`,
  },
  [EntityEnum.PHARMACIES]: {
    entity: EntityEnum.PHARMACIES,
    label: 'Pharmacy',
    headers: [
      'name', 'pharmacy_type', 'contact_person', 'email', 'open_24_hours',
      'address_line1', 'address_line2', 'city', 'state', 'zip', 'phone', 'fax', 'rcopia_id', 'status',
    ],
    fields: [
      {
        name: 'name',
        required: true,
        rules: ['A name and phone number already on file (or earlier in the file) is rejected as a duplicate'],
      },
      {
        name: 'pharmacy_type',
        required: false,
        rules: ['Retail, Specialty, Long Term Care or Certified for EPCS Services, or blank'],
      },
      { name: 'open_24_hours', required: false, rules: ['Yes, No, or blank when unknown'] },
      { name: 'phone, fax', required: false, rules: ['A 10-digit number, or blank'] },
      { name: 'rcopia_id', required: false, rules: ['Must not already be in use, or blank'] },
      {
        name: 'other columns',
        required: false,
        rules: ['Any other column may be blank'],
      },
      ...COMMON_FIELDS,
    ],
    sampleFileName: 'pharmacies-sample.csv',
    sampleCsv: `name,pharmacy_type,contact_person,email,open_24_hours,address_line1,address_line2,city,state,zip,phone,fax,rcopia_id,status
Walgreens #04412,Retail,Dana Reilly,rx04412@walgreens.example,Yes,1401 13TH AVE E,,WEST FARGO,ND,58078,(701) 282-1220,(701) 282-1229,,Active
`,
  },
  [EntityEnum.RECALL_TYPES]: {
    entity: EntityEnum.RECALL_TYPES,
    label: 'Recall Type',
    headers: ['name', 'description', 'activity', 'timeframe', 'unit', 'status'],
    fields: [
      {
        name: 'name',
        required: true,
        rules: ['Re-imports match on this and update in place'],
      },
      { name: 'description', required: false, rules: [] },
      { name: 'activity', required: true, rules: ['Must match an active Appointment Type name', 'e.g. Colonoscopy, EGD'] },
      { name: 'timeframe', required: true, rules: ['A whole number, at least 1'] },
      { name: 'unit', required: true, rules: ['WEEK, MONTH or YEAR'] },
      ...COMMON_FIELDS,
    ],
    sampleFileName: 'recall-types-sample.csv',
    sampleCsv: `name,description,activity,timeframe,unit,status
Colonoscopy 3 Years,Post-polypectomy surveillance,Colonoscopy,3,YEAR,Active
EGD 6 Months,Barrett's surveillance,EGD,6,MONTH,Active
`,
  },
};

/** Entity options for the select, in the order the tabs list them. */
export const IMPORT_ENTITY_OPTIONS = (
  [
    EntityEnum.ICD_CODES,
    EntityEnum.CPT_CODES,
    EntityEnum.PAYERS,
    EntityEnum.INSTRUMENTS,
    EntityEnum.CLINICIANS,
    EntityEnum.PHARMACIES,
    EntityEnum.RECALL_TYPES,
  ] as const
).map((entity) => ({ value: entity, label: IMPORT_GUIDES[entity].label }));

/** What makes the API reject a file outright. */
export const IMPORT_FAILURE_REASONS = [
  'A required field is empty',
  "Headers don't match exactly (case-sensitive)",
  'A code has the wrong format',
  'A category is missing or invalid (CPT only)',
  'A status is not Active or Inactive',
  'A code_type column is present',
  'The file is not UTF-8',
];

/**
 * How a file with bad rows is handled, stated before upload: the good rows land
 * (a "Partially Imported" batch) and the bad ones come back as a download.
 */
export const IMPORT_PARTIAL_NOTE =
  'Valid rows are imported and invalid ones skipped — download the failed rows from the import history, fix them and upload again. Re-imports update rows, never duplicate them.';

/** Excel's plain "CSV" export is not UTF-8; its "CSV UTF-8" option is. */
export const IMPORT_ENCODING_NOTE =
  'In Excel, save as "CSV UTF-8 (Comma delimited)" — plain CSV is rejected.';
