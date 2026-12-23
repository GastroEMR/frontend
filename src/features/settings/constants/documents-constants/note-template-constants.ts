import type {
  NoteTemplateKind,
  TemplateSectionGroup,
  TemplateSectionProps,
  TemplateType,
} from '../../types';

/** Matches the design's "1-10 of 11 entries". */
export const NOTE_TEMPLATE_ROWS_PER_PAGE = 10;

export const NOTE_TEMPLATE_KIND_LABELS: Record<NoteTemplateKind, string> = {
  'visit-note': 'Visit Notes',
  macro: 'Macros',
};

/** Which list a path segment opens — the two tabs are two routes. */
export const NOTE_TEMPLATE_KIND_PATHS: Record<NoteTemplateKind, string> = {
  'visit-note': '/settings/documents/note-templates',
  macro: '/settings/documents/macros',
};

export const TEMPLATE_TYPE_LABELS: Record<TemplateType, string> = {
  visit: 'Visit',
  endoscopy: 'Endoscopy',
  manometry: 'Manometry',
  order: 'Order',
  injection: 'Injection',
  infusion: 'Infusion',
};

export const TEMPLATE_TYPE_OPTIONS = (Object.keys(TEMPLATE_TYPE_LABELS) as TemplateType[]).map(
  (value) => ({ value, label: TEMPLATE_TYPE_LABELS[value] }),
);

/** The palette's group headings, in the order the API lists them. */
export const TEMPLATE_GROUP_LABELS: Record<TemplateSectionGroup, string> = {
  header: 'Header',
  layout: 'Layout',
  clinical: 'Clinical',
  history: 'History',
  infusion: 'Infusion / Injection',
};

/** The two layout fields whose `value` is the number of following rows they wrap. */
export const LAYOUT_GROUP_KEYS = ['layout-group-in-2-columns', 'layout-group-in-1-column'] as const;

export const isLayoutGroup = (key: string) => (LAYOUT_GROUP_KEYS as readonly string[]).includes(key);

/** The choices behind each row property, and the value an unset one prints as. */
export const SECTION_PROP_OPTIONS: Record<
  keyof TemplateSectionProps,
  { fallback: string; items: { value: string; label: string }[] }
> = {
  title_position: {
    fallback: 'right',
    items: [
      { value: 'right', label: 'Text to the right of the display name' },
      { value: 'below', label: 'Text underneath the display name' },
    ],
  },
  text_style: {
    fallback: 'bold',
    items: [
      { value: 'bold', label: 'Bold' },
      { value: 'normal', label: 'Normal' },
    ],
  },
  text_size: {
    fallback: '9',
    items: ['9', '10', '11', '12', '14', '16', '18'].map((size) => ({ value: size, label: `${size} pt` })),
  },
  text_align: {
    fallback: 'left',
    items: [
      { value: 'left', label: 'Left' },
      { value: 'right', label: 'Right' },
      { value: 'center', label: 'Center' },
    ],
  },
  list_type: {
    fallback: 'bullets',
    items: [
      { value: 'bullets', label: 'Bullets' },
      { value: 'numbers', label: 'Numbers' },
    ],
  },
  /** How the visit note draws a drop-down row. */
  choice_style: {
    fallback: 'dropdown',
    items: [
      { value: 'dropdown', label: 'Dropdown' },
      { value: 'radio', label: 'Radio' },
      { value: 'multiselect', label: 'Multi-select' },
    ],
  },
};
