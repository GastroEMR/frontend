import { lazy } from 'react';
import { Route } from 'react-router-dom';

// Each page is its own chunk, loaded on first visit — see `Suspense` in the shell.
const TaskManagementPage = lazy(() => import('./pages/task-management-page'));

/** `/task-management` must exist here — `nav-items.test.ts` asserts every nav path has a route. */
export const tasksRoutes = [
  <Route key="tasks" path="/task-management" element={<TaskManagementPage />} />,
];
