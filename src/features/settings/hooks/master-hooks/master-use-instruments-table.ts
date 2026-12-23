import dayjs from '../../../../lib/dayjs';
import { useSettingsMasterInstrumentsList } from '../../../../sdk/settings-master-instruments';
import type {
  Instrument as ApiInstrument,
  InstrumentRepair as ApiInstrumentRepair,
} from '../../../../sdk/schemas';
import { favoriteParams, statusParams, useMasterServerTable, type EntityStatusFilter } from './master-use-table';
import type { Instrument, InstrumentRepair, InstrumentSortKey } from '../../types';

/** Frontend sort keys -> the API's `ordering` field names. */
const API_ORDERING: Record<InstrumentSortKey, string> = {
  name: 'name',
  dateInService: 'date_in_service',
  serialNumber: 'serial_number',
  manufacturer: 'manufacturer',
  repairs: 'repair_count',
  status: 'status',
};

const fromApiRepair = (repair: ApiInstrumentRepair): InstrumentRepair => ({
  id: repair.uuid,
  repairDate: repair.repair_date,
  sentDate: repair.sent_date ?? undefined,
  returnedDate: repair.returned_date ?? undefined,
  details: repair.details,
});

/** API row -> the feature's own shape; `id` carries the API's `uuid`. */
export const fromApiInstrument = (row: ApiInstrument): Instrument => ({
  id: row.uuid,
  name: row.name,
  dateInService: row.date_in_service ?? undefined,
  serialNumber: row.serial_number,
  manufacturer: row.manufacturer || undefined,
  model: row.model || undefined,
  status: row.is_active ? 'active' : 'inactive',
  isFavorite: row.is_favorite ?? false,
  repairs: (row.repairs ?? []).map(fromApiRepair),
});

/**
 * The date pickers hand back a full ISO timestamp (local midnight in UTC);
 * the API's date fields take only `YYYY-MM-DD`, read in local time so the day
 * the user picked is the day that is stored.
 */
const toApiDate = (value: string | undefined) => (value ? dayjs(value).format('YYYY-MM-DD') : null);

/** Drawer values -> the API body. The drawers stay API-ignorant. */
export const toApiInstrument = (values: {
  name: string;
  dateInService?: string;
  serialNumber: string;
  manufacturer?: string;
  model?: string;
}) => ({
  name: values.name,
  date_in_service: toApiDate(values.dateInService),
  serial_number: values.serialNumber,
  manufacturer: values.manufacturer ?? '',
  model: values.model ?? '',
});

/** The feature's repair rows -> the API's nested list (replaced wholesale). */
export const toApiRepairs = (repairs: InstrumentRepair[]) =>
  repairs.map((repair) => ({
    repair_date: dayjs(repair.repairDate).format('YYYY-MM-DD'),
    sent_date: toApiDate(repair.sentDate),
    returned_date: toApiDate(repair.returnedDate),
    details: repair.details,
  }));

/**
 * Search, sort and paging for the Instrument list, served by
 * `/api/settings/master/instruments/`.
 */
export function useMasterInstrumentsTable(search: string, statusFilter: EntityStatusFilter, favoritesOnly = false) {
  return useMasterServerTable<ApiInstrument, Instrument, InstrumentSortKey>({
    search,
    extraParams: { ...statusParams(statusFilter), ...favoriteParams(favoritesOnly) },
    orderingFor: API_ORDERING,
    fromApi: fromApiInstrument,
    useList: useSettingsMasterInstrumentsList,
  });
}
