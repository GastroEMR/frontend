import { lazy } from 'react';
import { Route } from 'react-router-dom';

// Each page is its own chunk, loaded on first visit — see `Suspense` in the shell.
const BillingMainPage = lazy(() => import('./pages/billing-main-page'));
const ClaimEditorPage = lazy(() => import('./pages/claim-editor-page'));
const RemitDetailsPage = lazy(() => import('./pages/remit-details-page'));
const PostEraPage = lazy(() => import('./pages/post-era-page'));
const InvoiceNewPage = lazy(() => import('./pages/invoice-new-page'));
const InvoiceDetailPage = lazy(() => import('./pages/invoice-detail-page'));

/** `/billing` must exist here — `nav-items.test.ts` asserts every nav path has a route. */
export const billingRoutes = [
  <Route key="billing" path="/billing" element={<BillingMainPage />} />,
  <Route key="billing-invoice-new" path="/billing/invoices/new" element={<InvoiceNewPage />} />,
  <Route key="billing-invoice" path="/billing/invoices/:uuid" element={<InvoiceDetailPage />} />,
  <Route key="billing-invoice-edit" path="/billing/invoices/:uuid/edit" element={<InvoiceDetailPage edit />} />,
  <Route key="billing-claim" path="/billing/claims/:uuid" element={<ClaimEditorPage />} />,
  <Route key="billing-remit" path="/billing/remits/:uuid" element={<RemitDetailsPage />} />,
  <Route key="billing-post-era" path="/billing/remits/:uuid/claims/:claimUuid/post" element={<PostEraPage />} />,
];
