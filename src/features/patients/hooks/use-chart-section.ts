import { useParams } from 'react-router-dom';
import { CHART_NAV, DEFAULT_CHART_SECTION, type ChartSectionId } from '../constants/patient-chart-constants';

const IDS = new Set<string>(CHART_NAV.map((row) => row.id));

/** `'profile'` → 'profile'; anything unknown (or missing) → the default section. */
export function sectionFromParam(id = ''): ChartSectionId {
  return IDS.has(id) ? (id as ChartSectionId) : DEFAULT_CHART_SECTION;
}

/** `/patients/<uuid>/<section>[/<tab>]` — the section is the third segment, a module's tab the fourth. */
export function chartSectionPath(uuid: string, section: ChartSectionId, tab = '') {
  return `/patients/${uuid}/${section}${tab && `/${tab}`}`;
}

/** The chart section named by the URL — Back/forward and links just work. */
export function useChartSection(): ChartSectionId {
  return sectionFromParam(useParams<{ section: string }>().section);
}
