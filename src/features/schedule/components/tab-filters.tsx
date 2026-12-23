import { useSettingsDocumentsNoteTemplatesList } from '../../../sdk/settings-documents-note-templates';
import { PRIORITY_OPTIONS } from '../constants/filter-options';
import { useAppointmentTypeOptions, useLocationOptions, useProviderOptions } from '../data/use-schedule-options';
import { useIsProvider } from '../hooks/use-is-provider';
import type { DateRange, EncounterFilters, WaitlistFilters } from '../types';
import FilterPanel, { type FilterField } from './filter-panel';

type ListKeys<F> = Exclude<keyof F, keyof DateRange>;

interface TabFiltersProps<F> {
  filters: F;
  onFilterChange: (next: F) => void;
  onClose: () => void;
}

/** The Wait List tab's filter rail: who and where the patient is waiting for, what for, and how urgently. */
export function WaitlistFiltersPanel({ filters, onFilterChange, onClose }: TabFiltersProps<WaitlistFilters>) {
  const providers = useProviderOptions();
  const locations = useLocationOptions();
  const appointmentTypes = useAppointmentTypeOptions();
  // A provider is only served their own entries (KAN-1846), so no Provider filter.
  const isProvider = useIsProvider();
  const fields: FilterField<ListKeys<WaitlistFilters>>[] = [
    ...(isProvider ? [] : [{ key: 'providers' as const, label: 'Provider', placeholder: 'All providers', options: providers.options }]),
    { key: 'locations', label: 'Location', placeholder: 'All locations', options: locations.options },
    { key: 'appointmentTypes', label: 'Activity', placeholder: 'All activities', options: appointmentTypes.options },
    { key: 'priorities', label: 'Priority', placeholder: 'All priorities', options: PRIORITY_OPTIONS },
  ];
  return <FilterPanel fields={fields} filters={filters} onFilterChange={onFilterChange} onClose={onClose} dateLabel="Available" />;
}

/** The Encounters tab's filter rail: whose notes, on which template, and when the visit was. */
export function EncounterFiltersPanel({ filters, onFilterChange, onClose }: TabFiltersProps<EncounterFilters>) {
  const providers = useProviderOptions();
  // Every template, retired ones too: a note keeps the name it was written on.
  const templates = useSettingsDocumentsNoteTemplatesList({ page_size: 100 });
  const noteTypes = [...new Set((templates.data?.data.results ?? []).map((t) => t.name))].map((name) => ({ value: name, label: name }));
  const isProvider = useIsProvider();
  const fields: FilterField<ListKeys<EncounterFilters>>[] = [
    ...(isProvider ? [] : [{ key: 'providers' as const, label: 'Provider', placeholder: 'All providers', options: providers.options }]),
    { key: 'noteTypes', label: 'Note Type', placeholder: 'All note types', options: noteTypes },
  ];
  return <FilterPanel fields={fields} filters={filters} onFilterChange={onFilterChange} onClose={onClose} dateLabel="Date of Service" />;
}
