import { useSettingsMasterRecallTypesList } from '../../../../sdk/settings-master-recall-types';
import type { RecallType as ApiRecallType } from '../../../../sdk/schemas';
import { UnitEnum } from '../../../../sdk/schemas';
import { favoriteParams, statusParams, useMasterServerTable, type EntityStatusFilter } from './master-use-table';
import type { RecallSortKey, RecallType, RecallUnit } from '../../types';

/** Frontend sort keys -> the API's `ordering` field names. */
const API_ORDERING: Record<RecallSortKey, string> = {
  name: 'name',
  activity: 'activity',
  timeframe: 'timeframe',
  status: 'status',
};

/** The API stores units as `WEEK`/`MONTH`/`YEAR`; the feature speaks singular lowercase. */
const FROM_API_UNIT: Record<UnitEnum, RecallUnit> = {
  [UnitEnum.WEEK]: 'week',
  [UnitEnum.MONTH]: 'month',
  [UnitEnum.YEAR]: 'year',
};

const TO_API_UNIT: Record<RecallUnit, UnitEnum> = {
  week: UnitEnum.WEEK,
  month: UnitEnum.MONTH,
  year: UnitEnum.YEAR,
};

/** API row -> the feature's own shape; `id` carries the API's `uuid`. */
export const fromApiRecall = (row: ApiRecallType): RecallType => ({
  id: row.uuid,
  name: row.name,
  description: row.description || undefined,
  activity: row.activity,
  timeframe: row.timeframe,
  unit: FROM_API_UNIT[row.unit],
  status: row.is_active ? 'active' : 'inactive',
  isFavorite: row.is_favorite ?? false,
});

/** Drawer values -> the API body. The drawers stay API-ignorant. */
export const toApiRecall = (values: {
  name: string;
  description?: string;
  activity: string;
  timeframe: number;
  unit: RecallUnit;
}) => ({
  name: values.name,
  description: values.description ?? '',
  activity: values.activity,
  timeframe: values.timeframe,
  unit: TO_API_UNIT[values.unit],
});

/**
 * Search, sort and paging for the Recall Type list, served by
 * `/api/settings/master/recall-types/`.
 */
export function useMasterRecallsTable(search: string, statusFilter: EntityStatusFilter, favoritesOnly = false) {
  return useMasterServerTable<ApiRecallType, RecallType, RecallSortKey>({
    search,
    extraParams: { ...statusParams(statusFilter), ...favoriteParams(favoritesOnly) },
    orderingFor: API_ORDERING,
    fromApi: fromApiRecall,
    useList: useSettingsMasterRecallTypesList,
  });
}
