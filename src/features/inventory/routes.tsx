import { lazy } from 'react';
import { Route } from 'react-router-dom';

// Each page is its own chunk, loaded on first visit — see `Suspense` in the shell.
const InventoryCountSheetPage = lazy(() => import('./pages/inventory-count-sheet-page'));
const InventoryHistoryPage = lazy(() => import('./pages/inventory-history-page'));
const InventoryListPage = lazy(() => import('./pages/inventory-list-page'));
const InventoryMedicationLogPage = lazy(() => import('./pages/inventory-medication-log-page'));

/**
 * Inventory's routes. `/inventory` itself must exist here — `nav-items.test.ts`
 * asserts every nav path appears in `FEATURE_ROUTES`.
 *
 * The nav lands on the count sheet, because that is what the section is: the
 * sheet carries the drug list, and a drug is added, corrected and removed from
 * the row it appears on. The catalogue view below is the same rows read as a
 * stock list — on hand against reorder point — for the reorder question.
 * Specific paths before the parameterised one.
 */
export const inventoryRoutes = [
  <Route key="inventory" path="/inventory" element={<InventoryCountSheetPage />} />,
  <Route key="inventory-stock" path="/inventory/medications" element={<InventoryListPage />} />,
  <Route
    key="inventory-history"
    path="/inventory/medications/:uuid"
    element={<InventoryHistoryPage />}
  />,
  <Route
    key="inventory-medication-log"
    path="/inventory/medications/:uuid/log"
    element={<InventoryMedicationLogPage />}
  />,
];
