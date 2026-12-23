import { keepPreviousData, useQueries } from '@tanstack/react-query';
import dayjs from '../../../lib/dayjs';
import { isForbidden } from '../../../api/error-message';
import { useDebouncedValue } from '../../../hooks/use-debounced-value';
import {
  getBillingInvoicesRetrieveQueryOptions,
  useBillingInvoicesCancelCreate,
  useBillingInvoicesCreate,
  useBillingInvoicesList,
  useBillingInvoicesPartialUpdate,
  useBillingInvoicesRetrieve,
  useBillingInvoicesInsuranceCreate,
  useBillingInvoicesVisitCreate,
  useBillingInvoicesVisitRetrieve,
  useBillingInvoicesVisitsList,
  useBillingInvoicesVisitDraftRetrieve,
  useBillingInvoicesSendCreate,
  useBillingInvoicesApplyBalanceCreate,
  useBillingInvoicesWriteOffCreate,
} from '../../../sdk/billing-invoices';
import { usePatientsList } from '../../../sdk/patients';
import { csvParam, oneParam, type BillingFilters } from '../components/billing-format';
import { useBillingRefresh } from './use-payments';
import { useServerPaging } from './use-server-paging';

/**
 * The Invoice table: status chip, search, funnel (type, provider, payer,
 * invoice date) and the page. No `ordering` — the API's newest first stands.
 */
export function useInvoicesTable(chip: string, search: string, filters: BillingFilters) {
  const term = useDebouncedValue(search.trim());
  const days = oneParam(filters.period);
  const query = {
    status: chip === 'all' ? undefined : chip,
    invoice_type: csvParam(filters.invoiceType),
    provider: csvParam(filters.provider),
    payer: csvParam(filters.payer),
    date_from: days ? dayjs().subtract(Number(days), 'day').format('YYYY-MM-DD') : undefined,
    search: term || undefined,
  };
  const { params, paging } = useServerPaging(query);
  const list = useBillingInvoicesList({ ...query, ...params }, { query: { placeholderData: keepPreviousData } });
  return {
    rows: list.data?.data.results ?? [],
    paging: paging(list.data?.data.count ?? 0),
    isLoading: list.isLoading,
    isError: list.isError,
  };
}

/** Consolidated Invoice: one patient's open invoices (unpaid, partially paid); nothing is fetched until one is picked. */
export function usePatientInvoices(patient: string) {
  // ponytail: one page of 100 — page it if a patient ever carries more.
  const list = useBillingInvoicesList(
    { patient, status: 'pending,partially_paid', page_size: 100 },
    { query: { enabled: !!patient } },
  );
  return { rows: list.data?.data.results ?? [], isLoading: list.isLoading && !!patient, isError: list.isError };
}

/** Several invoices in full, for one consolidated PDF. */
export function useInvoiceDetails(uuids: string[]) {
  const queries = useQueries({ queries: uuids.map((uuid) => getBillingInvoicesRetrieveQueryOptions(uuid)) });
  return {
    invoices: queries.every((q) => q.data) ? queries.map((q) => q.data!.data) : null,
    isError: queries.some((q) => q.isError),
  };
}

/** One invoice (dialog, print, receipt lookup); nothing is fetched while `uuid` is null. */
export function useInvoiceDetail(uuid: string | null) {
  const query = useBillingInvoicesRetrieve(uuid ?? '', { query: { enabled: !!uuid } });
  return { invoice: query.data?.data, isLoading: query.isLoading, isError: query.isError };
}

/** Generate Invoice's review: what the visit would bill, before anything is billed (409 once it has an invoice). */
export function useVisitInvoiceDraft(appointment: string) {
  const query = useBillingInvoicesVisitDraftRetrieve({ appointment }, { query: { gcTime: 0, staleTime: 0 } });
  return { draft: query.data?.data, isLoading: query.isLoading, error: query.error };
}

/** Every invoice write. Each moves money or what is owed, so every billing read refreshes. */
export function useInvoiceActions() {
  const mutation = { mutation: { onSuccess: useBillingRefresh() } };
  return {
    create: useBillingInvoicesCreate(mutation),
    update: useBillingInvoicesPartialUpdate(mutation),
    cancel: useBillingInvoicesCancelCreate(mutation),
    writeOff: useBillingInvoicesWriteOffCreate(mutation),
    /** Pay the invoice from the patient's balance (money already paid and not yet used). */
    applyBalance: useBillingInvoicesApplyBalanceCreate(mutation),
    send: useBillingInvoicesSendCreate(mutation),
    toInsurance: useBillingInvoicesInsuranceCreate(mutation),
    saveVisit: useBillingInvoicesVisitCreate(mutation),
  };
}

/** Patients searched as typed (name or MRN), with the email the invoice goes to. */
export function usePatientPick(search: string) {
  const term = useDebouncedValue(search.trim());
  const query = usePatientsList({ search: term || undefined, page_size: 10 }, { query: { placeholderData: keepPreviousData } });
  const patients = query.data?.data.results ?? [];
  return {
    options: patients.map((p) => ({ key: p.uuid, value: `${p.first_name} ${p.last_name} — MRN ${p.mrn}` })),
    emailOf: (uuid: string) => patients.find((p) => p.uuid === uuid)?.email,
    loading: query.isFetching,
    denied: isForbidden(query.error),
  };
}

/** Add Invoice's Encounter list: the patient's claimed or finished visits. */
export function useBillableVisits(patientUuid: string, providerUuid: string) {
  const query = useBillingInvoicesVisitsList({ patient: patientUuid }, { query: { enabled: !!patientUuid } });
  return {
    /** Only the picked provider's encounters; none until a provider is picked. */
    options: (query.data?.data ?? []).filter((v) => v.provider === providerUuid).map((v) => ({
      value: v.appointment,
      label: [dayjs(v.service_date).format('MM-DD-YYYY'), v.appointment_type || 'Visit',
        v.claim_number && `Claim ${v.claim_number}`, v.invoice_number && `Invoice ${v.invoice_number}`].filter(Boolean).join(' · '),
    })),
    /** The picked encounter's date of service — the invoice's own. The API sends the start instant; the form takes a date (KAN-2566). */
    serviceDateOf: (appointment: string) => {
      const visit = query.data?.data.find((v) => v.appointment === appointment);
      return visit && dayjs(visit.service_date).format('YYYY-MM-DD');
    },
    loading: query.isLoading,
    denied: isForbidden(query.error),
  };
}

/** An encounter in Add Invoice: its claim's codes (read only) and the patient's own (editable unless settled). */
export function useVisitBilling(appointment: string) {
  const query = useBillingInvoicesVisitRetrieve({ appointment }, { query: { enabled: !!appointment, gcTime: 0, staleTime: 0 } });
  return { billing: query.data?.data, isLoading: query.isFetching, error: query.error };
}
