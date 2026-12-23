import { useMemo, useState } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import dayjs from '../../../lib/dayjs';
import AddIcon from '@mui/icons-material/Add';
import ArrowBackIosNewIcon from '@mui/icons-material/ArrowBackIosNew';
import FileDownloadOutlinedIcon from '@mui/icons-material/FileDownloadOutlined';
import FileUploadOutlinedIcon from '@mui/icons-material/FileUploadOutlined';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ConfirmationPopUp,
  CustomButton,
  CustomCheckbox,
  CustomSearchFilter,
  EdgeScroller,
  PillTabs,
  SectionPlaceholder,
} from '../../../components/common';
import { useQueryClient } from '@tanstack/react-query';
import {
  getSettingsMasterCodesListQueryKey,
  useSettingsMasterCodesCreate,
  useSettingsMasterCodesDestroy,
  useSettingsMasterCodesPartialUpdate,
  useSettingsMasterCodesStatusPartialUpdate,
} from '../../../sdk/settings-master-codes';
import {
  getSettingsMasterImportsListQueryKey,
  useSettingsMasterImportCreate,
} from '../../../sdk/settings-master-imports';
import {
  getSettingsMasterPayersListQueryKey,
  useSettingsMasterPayersCreate,
  useSettingsMasterPayersDestroy,
  useSettingsMasterPayersPartialUpdate,
} from '../../../sdk/settings-master-payers';
import {
  getSettingsMasterInstrumentsListQueryKey,
  settingsMasterInstrumentsRetrieve,
  useSettingsMasterInstrumentsCreate,
  useSettingsMasterInstrumentsDestroy,
  useSettingsMasterInstrumentsPartialUpdate,
} from '../../../sdk/settings-master-instruments';
import {
  getSettingsMasterCliniciansListQueryKey,
  useSettingsMasterCliniciansCreate,
  useSettingsMasterCliniciansDestroy,
  useSettingsMasterCliniciansPartialUpdate,
} from '../../../sdk/settings-master-clinicians';
import {
  getSettingsMasterPharmaciesListQueryKey,
  useSettingsMasterPharmaciesCreate,
  useSettingsMasterPharmaciesDestroy,
  useSettingsMasterPharmaciesPartialUpdate,
} from '../../../sdk/settings-master-pharmacies';
import {
  getSettingsMasterRecallTypesListQueryKey,
  useSettingsMasterRecallTypesCreate,
  useSettingsMasterRecallTypesDestroy,
  useSettingsMasterRecallTypesPartialUpdate,
} from '../../../sdk/settings-master-recall-types';
import { toApiPayer } from '../hooks/master-hooks/master-use-payers-table';
import { useExportEntity, type ExportFilters } from '../hooks/master-hooks/master-use-export-entity';
import { useToggleFavorite } from '../hooks/master-hooks/master-use-toggle-favorite';
import type { EntityStatusFilter } from '../hooks/master-hooks/master-use-table';
import {
  fromApiInstrument,
  toApiInstrument,
  toApiRepairs,
} from '../hooks/master-hooks/master-use-instruments-table';
import { toApiClinician } from '../hooks/master-hooks/master-use-clinicians-table';
import { toApiPharmacy } from '../hooks/master-hooks/master-use-pharmacies-table';
import { toApiRecall } from '../hooks/master-hooks/master-use-recalls-table';
import { ApiError } from '../../../api/client';
import type { EntityEnum, ImportBatch } from '../../../sdk/schemas';
import type { Code } from '../../../sdk/schemas';
import { CustomSelect } from '../../../components/common';
import { useSnackbar } from '../../../hooks/use-snackbar';
import { palette } from '../../../theme/palette';
import AddCptCodeDrawerMaster, {
  type AddCptCodeValues,
} from '../components/master-components/add-cpt-code-drawer-master';
import AddIcd10CodeDrawerMaster, {
  type AddIcdCodeValues,
} from '../components/master-components/add-icd10-code-drawer-master';
import MasterCptTable from '../components/master-components/master-cpt-table';
import MasterDataImportTable from '../components/master-components/master-data-import-table';
import MasterIcdTable from '../components/master-components/master-icd-table';
import MasterClinicianTable from '../components/master-components/master-clinician-table';
import MasterInstrumentTable from '../components/master-components/master-instrument-table';
import MasterPharmacyTable from '../components/master-components/master-pharmacy-table';
import MasterRecallTable from '../components/master-components/master-recall-table';
import AddRecallTypeDrawerMaster, {
  type AddRecallTypeValues,
} from '../components/master-components/add-recall-type-drawer-master';
import AddPharmacyDrawerMaster, {
  type AddPharmacyValues,
} from '../components/master-components/add-pharmacy-drawer-master';
import AddClinicianDrawerMaster, {
  type AddClinicianValues,
} from '../components/master-components/add-clinician-drawer-master';
import MasterPayerTable from '../components/master-components/master-payer-table';
import AddInstrumentDrawerMaster, {
  type AddInstrumentValues,
} from '../components/master-components/add-instrument-drawer-master';
import RepairHistoryDrawerMaster, {
  type AddRepairValues,
} from '../components/master-components/repair-history-drawer-master';
import AddPayerDrawerMaster, {
  type AddPayerValues,
} from '../components/master-components/add-payer-drawer-master';
import ViewCodeDrawerMaster from '../components/master-components/view-code-drawer-master';
import ViewPayerDrawerMaster from '../components/master-components/view-payer-drawer-master';
import ViewInstrumentDrawerMaster from '../components/master-components/view-instrument-drawer-master';
import ViewClinicianDrawerMaster from '../components/master-components/view-clinician-drawer-master';
import ViewPharmacyDrawerMaster from '../components/master-components/view-pharmacy-drawer-master';
import ViewRecallTypeDrawerMaster from '../components/master-components/view-recall-type-drawer-master';
import ViewImportDrawerMaster from '../components/master-components/view-import-drawer-master';
import UploadDataDrawerMaster, {
  type UploadDataValues,
} from '../components/master-components/upload-data-drawer-master';
import {
  DEFAULT_MASTER_TAB,
  ENTITY_STATUS_FILTER_OPTIONS,
  MASTER_TAB_IDS,
  MASTER_TABS,
} from '../constants/master-constants/master-constants';
import { describeApiError, fieldErrorsFrom } from '../../../lib/api-error';
import type { EntityFilter, ImportStatusFilter } from '../hooks/master-hooks/master-use-imports-table';
import { IMPORT_ENTITY_OPTIONS } from '../constants/master-constants/master-import-constants';
import { clinicianDisplayName } from '../types';
import type {
  Clinician,
  Instrument,
  InstrumentRepair,
  MasterTabId,
  Payer,
  Pharmacy,
  RecallType,
  RecallUnit,
} from '../types';
import PermissionGate from '../../auth/components/permission-gate';

/** Entity filter for the import history — the same two entities, plus "any". */
/**
 * The writable half of a code.
 *
 * Written out rather than taken from the SDK: orval keeps its `NonReadonly`
 * helper file-local, and the generated `Code` carries the annotated
 * `professional_fee` / `facility_fee` that the write path must never offer.
 */
type CodeBody = {
  code?: string;
  description?: string;
  category?: string;
  status?: number;
  modifier?: string;
  ndc_number?: string;
  quantity?: string | null;
  unit_of_measure?: string;
  base_units?: string | null;
  work_rvu?: string | null;
  fees?: {
    effective_date: string;
    professional_fee: string;
    facility_fee: string | null;
  }[];
};


/**
 * What each tab's search box actually matches, taken from that list's
 * `search_fields` on the backend. Named rather than left as "Search..." so
 * nobody has to guess whether a description or a serial number is in scope.
 */
const SEARCH_PLACEHOLDER: Record<MasterTabId, string> = {
  'data-import': 'Search By File Name, User Name',
  'icd-10-codes': 'Search By Code, Description',
  'cpt-codes': 'Search by Procedure Code, Modifier, Description, NDC',
  payer: 'Search By Payer Name, ID, Type',
  instrument: 'Search By Name, Serial Number',
  'clinician-directory': 'Search By Name, Clinic, City',
  pharmacy: 'Search By Pharmacy Name, Type, Phone, Fax, RCopia ID',
  'recall-type': 'Search By Recall Type, Activity',
};


const IMPORT_ENTITY_FILTER_OPTIONS = [
  { value: 'all', label: 'All entities' },
  ...IMPORT_ENTITY_OPTIONS,
];

/**
 * Import outcomes. `PROCESSING` is listed because the API can return it once the
 * import moves to a background queue, even though a live upload answers
 * PASS/FAIL directly today.
 */
/** Phones show the Add buttons as just "+ Add" so the status filter keeps room for its label. */
const PHONE_HIDDEN_SX = { display: { xs: 'none', sm: 'inline' } };

const IMPORT_STATUS_FILTER_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  { value: 'PASS', label: 'Pass' },
  { value: 'PARTIAL', label: 'Partially Imported' },
  { value: 'FAIL', label: 'Fail' },
  { value: 'PROCESSING', label: 'Processing' },
];

/** The five entity tabs: what their Export button downloads. */
const EXPORT_ENTITY_BY_TAB: Partial<Record<MasterTabId, EntityEnum>> = {
  payer: 'PAYERS',
  instrument: 'INSTRUMENTS',
  'clinician-directory': 'CLINICIANS',
  pharmacy: 'PHARMACIES',
  'recall-type': 'RECALL_TYPES',
};

const isMasterTabId = (value: string | undefined): value is MasterTabId =>
  value !== undefined && (MASTER_TAB_IDS as readonly string[]).includes(value);

/**
 * Master data page: a tab per master list, with the selected list rendered as a
 * searchable, sortable, paginated table.
 *
 * The tab lives in the URL (`/settings/master/<tab>`) rather than in component
 * state, so the Master settings card's rows link straight to their list and a
 * tab is shareable and survives a reload.
 *
 * This is a shell: each tab's columns and sort behaviour live in its own table
 * component under `components/master`, leaving the page to own what is shared —
 * the tab strip, the one search box, and the drawers that mutate the lists.
 *
 * Data Import, ICD-10 Codes and CPT Codes are built; the rest render the shared
 * placeholder until their columns are specified.
 */
export default function MasterPage() {
  const navigate = useNavigate();
  const { tab } = useParams<{ tab: string }>();

  const activeTab: MasterTabId = isMasterTabId(tab) ? tab : DEFAULT_MASTER_TAB;

  /*
   * ICD-10 and CPT rows come from `/api/settings/master/codes/`, fetched inside
   * each table component. Only the Data Import history is still local — it has
   * no endpoint yet.
   */
  /*
   * Every list is a server query owned by its table component; the page owns
   * only the drawer/dialog state and the mutations behind them.
   */
  const [isAddPayerOpen, setIsAddPayerOpen] = useState(false);
  const [viewingPayer, setViewingPayer] = useState<Payer | null>(null);
  const [editingPayer, setEditingPayer] = useState<Payer | null>(null);
  const [deletingPayer, setDeletingPayer] = useState<Payer | null>(null);

  /* Repairs are nested inside each instrument, so logging one is an update to
   * the instrument that owns it. */
  const [isAddInstrumentOpen, setIsAddInstrumentOpen] = useState(false);
  const [viewingInstrument, setViewingInstrument] = useState<Instrument | null>(null);
  const [editingInstrument, setEditingInstrument] = useState<Instrument | null>(null);
  const [deletingInstrument, setDeletingInstrument] = useState<Instrument | null>(null);
  /* Held as a value and refreshed from each save's response, so the open log
   * shows the row the server just wrote rather than a stale copy. */
  const [repairLogInstrument, setRepairLogInstrument] = useState<Instrument | null>(null);

  const [isAddClinicianOpen, setIsAddClinicianOpen] = useState(false);
  const [viewingClinician, setViewingClinician] = useState<Clinician | null>(null);
  const [editingClinician, setEditingClinician] = useState<Clinician | null>(null);
  const [deletingClinician, setDeletingClinician] = useState<Clinician | null>(null);

  const [isAddPharmacyOpen, setIsAddPharmacyOpen] = useState(false);
  const [viewingPharmacy, setViewingPharmacy] = useState<Pharmacy | null>(null);
  const [editingPharmacy, setEditingPharmacy] = useState<Pharmacy | null>(null);
  // Memoised: the drawer reloads its fields whenever this object changes, so a
  // fresh literal per render would wipe a server error (and the typed value)
  // the moment the failed save re-renders the page.
  const pharmacyInitialValues = useMemo(
    () =>
      editingPharmacy
        ? {
            name: editingPharmacy.name,
            contactPerson: editingPharmacy.contactPerson ?? '',
            email: editingPharmacy.email ?? '',
            open24Hours: editingPharmacy.open24Hours ?? '',
            addressLine1: editingPharmacy.addressLine1 ?? '',
            addressLine2: editingPharmacy.addressLine2 ?? '',
            city: editingPharmacy.city ?? '',
            state: editingPharmacy.state ?? '',
            zip: editingPharmacy.zip ?? '',
            phone: editingPharmacy.phone ?? '',
            fax: editingPharmacy.fax ?? '',
            rcopiaId: editingPharmacy.rcopiaId ?? '',
            type: editingPharmacy.type ?? '',
          }
        : null,
    [editingPharmacy],
  );
  const [deletingPharmacy, setDeletingPharmacy] = useState<Pharmacy | null>(null);

  const [isAddRecallOpen, setIsAddRecallOpen] = useState(false);
  const [viewingRecall, setViewingRecall] = useState<RecallType | null>(null);
  const [editingRecall, setEditingRecall] = useState<RecallType | null>(null);
  const [deletingRecall, setDeletingRecall] = useState<RecallType | null>(null);

  const [importEntityFilter, setImportEntityFilter] = useState<EntityFilter>('all');
  const [importStatusFilter, setImportStatusFilter] = useState<ImportStatusFilter>('all');
  /** Status dropdown shared by every record tab. */
  const [entityStatusFilter, setEntityStatusFilter] = useState<EntityStatusFilter>('all');
  /** The Favourites button — one switch shared by every tab but Data Import. */
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  const [isAddIcdOpen, setIsAddIcdOpen] = useState(false);
  const [isAddCptOpen, setIsAddCptOpen] = useState(false);
  const [isUploadDrawerOpen, setIsUploadDrawerOpen] = useState(false);
  const exportable = EXPORT_ENTITY_BY_TAB[activeTab];
  /** The import whose full record is open. Read-only — there is nothing to edit. */
  const [viewingImport, setViewingImport] = useState<ImportBatch | null>(null);

  /*
   * Row-level state lives here rather than in the tables: the detail dialog can
   * hand a row straight to the edit form, which is a different component again,
   * so one owner above both keeps that handoff from crossing sideways.
   */
  const [viewingCode, setViewingCode] = useState<Code | null>(null);
  const [editingCode, setEditingCode] = useState<Code | null>(null);
  /* Per-row rather than a single `isPending` flag from the mutation: that would
   * freeze every switch on the page while one row saved. */
  const [pendingStatusId, setPendingStatusId] = useState<string | null>(null);

  /* The row awaiting confirmation, plus whatever the API said if the delete was
   * refused — both cleared together when the prompt closes. */
  const [deletingCode, setDeletingCode] = useState<Code | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const { showSuccess, showError, snackbar } = useSnackbar();
  /** Every entity tab exports in one click, no drawer. */
  const { exportEntity: exportEntityCsv, isExporting } = useExportEntity(showError);
  /** The star in a master row, flipped in the cache before the PATCH answers. */
  const toggleFavorite = useToggleFavorite(showSuccess, showError);

  /*
   * One search box in the toolbar serves whichever tab is open, so the text
   * lives here and each tab's hook filters against it. Switching tabs clears it
   * — carrying a query across lists would silently hide rows on arrival.
   */
  const [query, setQuery] = useState('');

  /**
   * Export downloads what the table is showing, not the whole master — the
   * same three filters every record tab's list hook sends.
   */
  const exportFilters: ExportFilters = {
    ...(query.trim() ? { search: query.trim() } : {}),
    ...(favoritesOnly ? { is_favorite: true } : {}),
    ...(entityStatusFilter !== 'all' ? { status: entityStatusFilter } : {}),
  };

  const handleTabChange = (next: MasterTabId) => {
    setQuery('');
    setImportEntityFilter('all');
    setImportStatusFilter('all');
    setEntityStatusFilter('all');
    setFavoritesOnly(false);
    navigate(`/settings/master/${next}`);
  };

  const queryClient = useQueryClient();
  const createCode = useSettingsMasterCodesCreate();
  const updateCode = useSettingsMasterCodesPartialUpdate();
  const setCodeStatus = useSettingsMasterCodesStatusPartialUpdate();
  const destroyCode = useSettingsMasterCodesDestroy();

  /** Every page and filter combination of the list, since a change can land on any of them. */
  const refreshCodes = () =>
    queryClient.invalidateQueries({ queryKey: getSettingsMasterCodesListQueryKey() });

  const refreshImports = () =>
    queryClient.invalidateQueries({ queryKey: getSettingsMasterImportsListQueryKey() });

  const createPayer = useSettingsMasterPayersCreate();
  const updatePayer = useSettingsMasterPayersPartialUpdate();
  const destroyPayer = useSettingsMasterPayersDestroy();
  const refreshPayers = () =>
    queryClient.invalidateQueries({ queryKey: getSettingsMasterPayersListQueryKey() });

  const createInstrument = useSettingsMasterInstrumentsCreate();
  const updateInstrument = useSettingsMasterInstrumentsPartialUpdate();
  const destroyInstrument = useSettingsMasterInstrumentsDestroy();
  const refreshInstruments = () =>
    queryClient.invalidateQueries({ queryKey: getSettingsMasterInstrumentsListQueryKey() });

  const createClinician = useSettingsMasterCliniciansCreate();
  const updateClinician = useSettingsMasterCliniciansPartialUpdate();
  const destroyClinician = useSettingsMasterCliniciansDestroy();
  const refreshClinicians = () =>
    queryClient.invalidateQueries({ queryKey: getSettingsMasterCliniciansListQueryKey() });

  const createPharmacy = useSettingsMasterPharmaciesCreate();
  const updatePharmacy = useSettingsMasterPharmaciesPartialUpdate();
  const destroyPharmacy = useSettingsMasterPharmaciesDestroy();
  const refreshPharmacies = () =>
    queryClient.invalidateQueries({ queryKey: getSettingsMasterPharmaciesListQueryKey() });

  const createRecall = useSettingsMasterRecallTypesCreate();
  const updateRecall = useSettingsMasterRecallTypesPartialUpdate();
  const destroyRecall = useSettingsMasterRecallTypesDestroy();
  const refreshRecalls = () =>
    queryClient.invalidateQueries({ queryKey: getSettingsMasterRecallTypesListQueryKey() });

  /*
   * Both lists are the same endpoint, so one mutation serves both drawers.
   *
   * The created row is not pushed into local state: the table renders whatever
   * the current page of the query holds, so the honest way to show it is to
   * invalidate the list and let the API answer again — that also picks up the
   * server's id, timestamps and any normalisation it applied.
   */
  const handleCreateCode = async (body: CodeBody & { code_type: 'ICD' | 'CPT' }) => {
    try {
      const res = await createCode.mutateAsync({ data: body as never });
      await refreshCodes();
      // The drawer closes on submit, so without this the only sign anything
      // happened is a row appearing behind where the drawer used to be.
      showSuccess(body.code_type === 'CPT' ? 'Procedure code added successfully.' : res.data.message);
    } catch (error) {
      // The drawer has already closed by this point, so the failure has to
      // surface on the page rather than beside the field that caused it.
      showError(describeApiError(error, `${body.code} could not be saved. Please try again.`));
    }
  };

  /** Rethrows so the drawer can stay open and show the message against the form. */
  const handleUpdateCode = async (target: Code, body: CodeBody) => {
    const res = await updateCode.mutateAsync({ uuid: target.uuid, data: body as never });
    await refreshCodes();
    setEditingCode(null);
    showSuccess(target.code_type === 'CPT' ? 'Procedure code updated successfully.' : res.data.message);
  };

  /*
   * One submit handler per list, routed by whether a row is being edited. The
   * drawers do not know about the API — they hand back values and await the
   * result, so the same form serves create and update.
   */
  const handleSubmitIcd = async ({ code, description }: AddIcdCodeValues) => {
    if (editingCode) {
      await handleUpdateCode(editingCode, { code, description });
      return;
    }
    await handleCreateCode({ code_type: 'ICD', code, description });
  };

  /**
   * Drawer values -> the API body.
   *
   * The four modifier boxes join into the one comma-separated column the claim
   * carries, and the fee rows are sent as `fees`. A row with no effective date
   * is dropped rather than posted: the drawer opens with one blank row, and
   * `effective_date: ""` is a 400 that would name a field the user never
   * touched.
   *
   * No `status`: a new code starts active (the API's default), and the row's
   * status switch is the one place it changes afterwards, so an edit leaves it
   * alone.
   */
  const toCodeBody = (values: AddCptCodeValues) => ({
    code: values.code,
    description: values.description,
    category: values.category,
    modifier: values.modifier.filter(Boolean).join(','),
    ndc_number: values.ndcNumber,
    quantity: values.quantity || null,
    unit_of_measure: values.unitOfMeasure,
    base_units: values.baseUnits || null,
    work_rvu: values.workRvu || null,
    fees: values.feeSchedule
      .filter((row) => row.effectiveDate !== '')
      .map((row) => ({
        effective_date: row.effectiveDate,
        professional_fee: row.professionalFee,
        // Blank means no facility component, which is null — not free.
        facility_fee: row.facilityFee === '' ? null : row.facilityFee,
      })),
    // The whole list: a rate left out is removed. What is billed is the Professional Fee, set by the server.
    payer_rates: values.payerRates.map((rate) => ({
      ...(rate.id ? { uuid: rate.id } : {}),
      payer: rate.payerId,
      provider: rate.providerId,
      allowed_amount: rate.allowedAmount,
      facility_allowed_amount: rate.facilityAllowedAmount === '' ? null : rate.facilityAllowedAmount,
      from_date: dayjs(rate.fromDate).format('YYYY-MM-DD'),
      end_date: dayjs(rate.endDate).format('YYYY-MM-DD'),
    })),
  });

  const handleSubmitCpt = async (values: AddCptCodeValues) => {
    const body = toCodeBody(values);
    if (editingCode) {
      await handleUpdateCode(editingCode, body);
      return;
    }
    await handleCreateCode({ code_type: 'CPT', ...body });
  };

  const handleView = (code: Code) => setViewingCode(code);

  /** From the kebab, or from the detail dialog's Edit button. */
  const handleEdit = (code: Code) => {
    setViewingCode(null);
    setEditingCode(code);
    if (code.code_type === 'CPT') setIsAddCptOpen(true);
    else setIsAddIcdOpen(true);
  };

  /*
   * Status flips straight from the menu rather than through the edit form: it is
   * a one-field change, and routing it through a form would make an everyday
   * action feel like a revision.
   */
  const handleToggleStatus = async (code: Code) => {
    const nextActive = !code.is_active;
    setPendingStatusId(code.uuid);
    try {
      const res = await setCodeStatus.mutateAsync({
        uuid: code.uuid,
        data: { status: nextActive ? 1 : 0 },
      });
      await refreshCodes();
      showSuccess(res.data.message);
    } catch (error) {
      // No form is open to carry this one, so it surfaces on the page. The
      // switch springs back on its own: it renders from the row, which the
      // failed request never changed.
      showError(describeApiError(error, `${code.code} could not be updated.`));
    } finally {
      setPendingStatusId(null);
    }
  };

  /*
   * Delete is a two-step: the menu only nominates a row, and the request waits
   * for the prompt. Removing a code that charts or claims already reference is
   * not something to do on a single click.
   */
  const handleRequestDelete = (code: Code) => {
    setDeleteError(null);
    setDeletingCode(code);
  };

  const closeDeletePrompt = () => {
    setDeletingCode(null);
    setDeleteError(null);
  };

  const handleConfirmDelete = async () => {
    if (!deletingCode) return;

    setIsDeleting(true);
    try {
      const res = await destroyCode.mutateAsync({ uuid: deletingCode.uuid });
      await refreshCodes();
      showSuccess(res.data.message);
      closeDeletePrompt();
    } catch (error) {
      /*
       * Held open with the reason in place. A code in use is the likeliest
       * refusal, and that is exactly what the user needs to read — closing the
       * prompt would leave the row still there with no explanation.
       */
      setDeleteError(
        describeApiError(error, `${deletingCode.code} could not be deleted. Please try again.`),
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSubmitPayer = async (values: AddPayerValues) => {
    try {
      if (editingPayer) {
        const res = await updatePayer.mutateAsync({ uuid: editingPayer.id, data: toApiPayer(values) });
        setEditingPayer(null);
        await refreshPayers();
        showSuccess(res.data.message);
      } else {
        const res = await createPayer.mutateAsync({ data: toApiPayer(values) });
        await refreshPayers();
        showSuccess(res.data.message);
      }
    } catch (error) {
      showError(describeApiError(error, `${values.name} could not be saved.`));
    }
  };

  const handleEditPayer = (payer: Payer) => {
    // Closed on the way through, so Edit replaces the detail view rather than
    // stacking a form on top of it.
    setViewingPayer(null);
    setEditingPayer(payer);
    setIsAddPayerOpen(true);
  };

  const handleTogglePayerStatus = async (payer: Payer) => {
    setPendingStatusId(payer.id);
    const nextStatus = payer.status === 'active' ? 'inactive' : 'active';
    try {
      const res = await updatePayer.mutateAsync({
        uuid: payer.id,
        data: { status: nextStatus === 'active' ? 1 : 0 },
      });
      await refreshPayers();
      showSuccess(res.data.message);
    } catch (error) {
      showError(describeApiError(error, `${payer.name} could not be updated.`));
    }
    setPendingStatusId(null);
  };

  const handleConfirmDeletePayer = async () => {
    if (!deletingPayer) return;
    try {
      const res = await destroyPayer.mutateAsync({ uuid: deletingPayer.id });
      await refreshPayers();
      showSuccess(res.data.message);
    } catch (error) {
      showError(describeApiError(error, `${deletingPayer.name} could not be deleted.`));
    }
    setDeletingPayer(null);
  };

  const closePayerDrawer = () => {
    setIsAddPayerOpen(false);
    setEditingPayer(null);
  };

  const handleSubmitInstrument = async (values: AddInstrumentValues) => {
    try {
      if (editingInstrument) {
        const res = await updateInstrument.mutateAsync({
          uuid: editingInstrument.id,
          data: toApiInstrument(values),
        });
        setEditingInstrument(null);
        await refreshInstruments();
        showSuccess(res.data.message);
      } else {
        const res = await createInstrument.mutateAsync({ data: toApiInstrument(values) as never });
        await refreshInstruments();
        showSuccess(res.data.message);
      }
    } catch (error) {
      showError(describeApiError(error, `${values.name} could not be saved.`));
    }
  };

  const handleEditInstrument = (instrument: Instrument) => {
    setViewingInstrument(null);
    setEditingInstrument(instrument);
    setIsAddInstrumentOpen(true);
  };

  const handleToggleInstrumentStatus = async (instrument: Instrument) => {
    setPendingStatusId(instrument.id);
    const nextStatus = instrument.status === 'active' ? 'inactive' : 'active';
    try {
      const res = await updateInstrument.mutateAsync({
        uuid: instrument.id,
        data: { status: nextStatus === 'active' ? 1 : 0 },
      });
      await refreshInstruments();
      showSuccess(res.data.message);
    } catch (error) {
      showError(describeApiError(error, `${instrument.name} could not be updated.`));
    }
    setPendingStatusId(null);
  };

  const handleConfirmDeleteInstrument = async () => {
    if (!deletingInstrument) return;
    try {
      const res = await destroyInstrument.mutateAsync({ uuid: deletingInstrument.id });
      await refreshInstruments();
      showSuccess(res.data.message);
    } catch (error) {
      showError(describeApiError(error, `${deletingInstrument.name} could not be deleted.`));
    }
    setDeletingInstrument(null);
  };

  /** From the Repairs cell, the kebab, or the instrument's detail drawer. */
  const handleOpenRepairs = (instrument: Instrument) => {
    setViewingInstrument(null);
    setRepairLogInstrument(instrument);
  };

  /**
   * The API replaces an instrument's repair list wholesale, so both repair
   * actions send the full edited list. The update answers with a message, so
   * the open log is re-seated from one GET of the row the server now holds.
   */
  const saveRepairs = async (instrument: Instrument, repairs: InstrumentRepair[]) => {
    const response = await updateInstrument.mutateAsync({
      uuid: instrument.id,
      // `uuid` is read-only on repair rows; the generated Patched type keeps
      // it required inside the nested array, so the body is cast past it.
      data: { repairs: toApiRepairs(repairs) } as never,
    });
    const fresh = await settingsMasterInstrumentsRetrieve(instrument.id);
    await refreshInstruments();
    setRepairLogInstrument(fromApiInstrument(fresh.data));
    return response.data.message;
  };

  const handleAddRepair = async (instrumentId: string, values: AddRepairValues) => {
    const target = repairLogInstrument;
    if (!target || target.id !== instrumentId) return;
    try {
      // Prepended: the log reads newest first, and the repair just logged is
      // the one the user wants to see land.
      const message = await saveRepairs(target, [
        {
          id: 'pending',
          repairDate: values.repairDate,
          sentDate: values.sentDate || undefined,
          returnedDate: values.returnedDate || undefined,
          details: values.details.trim(),
        },
        ...target.repairs,
      ]);
      showSuccess(message);
    } catch (error) {
      showError(describeApiError(error, 'The repair could not be logged.'));
    }
  };

  const handleDeleteRepair = async (instrumentId: string, repairId: string) => {
    const target = repairLogInstrument;
    if (!target || target.id !== instrumentId) return;
    try {
      const message = await saveRepairs(
        target,
        target.repairs.filter((repair) => repair.id !== repairId),
      );
      showSuccess(message);
    } catch (error) {
      showError(describeApiError(error, 'The repair record could not be deleted.'));
    }
  };

  const closeInstrumentDrawer = () => {
    setIsAddInstrumentOpen(false);
    setEditingInstrument(null);
  };

  const handleSubmitClinician = async (values: AddClinicianValues) => {
    try {
      if (editingClinician) {
        const res = await updateClinician.mutateAsync({
          uuid: editingClinician.id,
          data: toApiClinician(values),
        });
        setEditingClinician(null);
        await refreshClinicians();
        showSuccess(res.data.message);
      } else {
        const res = await createClinician.mutateAsync({ data: toApiClinician(values) as never });
        await refreshClinicians();
        showSuccess(res.data.message);
      }
    } catch (error) {
      showError(
        describeApiError(error, `${values.lastName}, ${values.firstName} could not be saved.`),
      );
      // Rethrown so the drawer stays open with the values still in hand.
      throw error;
    }
  };

  const handleEditClinician = (clinician: Clinician) => {
    setViewingClinician(null);
    setEditingClinician(clinician);
    setIsAddClinicianOpen(true);
  };

  const handleToggleClinicianStatus = async (clinician: Clinician) => {
    setPendingStatusId(clinician.id);
    const nextStatus = clinician.status === 'active' ? 'inactive' : 'active';
    try {
      const res = await updateClinician.mutateAsync({
        uuid: clinician.id,
        data: { status: nextStatus === 'active' ? 1 : 0 },
      });
      await refreshClinicians();
      showSuccess(res.data.message);
    } catch (error) {
      showError(
        describeApiError(error, `${clinicianDisplayName(clinician)} could not be updated.`),
      );
    }
    setPendingStatusId(null);
  };

  const handleConfirmDeleteClinician = async () => {
    if (!deletingClinician) return;
    try {
      const res = await destroyClinician.mutateAsync({ uuid: deletingClinician.id });
      await refreshClinicians();
      showSuccess(res.data.message);
    } catch (error) {
      showError(
        describeApiError(
          error,
          `${clinicianDisplayName(deletingClinician)} could not be deleted.`,
        ),
      );
    }
    setDeletingClinician(null);
  };

  const closeClinicianDrawer = () => {
    setIsAddClinicianOpen(false);
    setEditingClinician(null);
  };

  const handleSubmitPharmacy = async (values: AddPharmacyValues) => {
    try {
      if (editingPharmacy) {
        const res = await updatePharmacy.mutateAsync({
          uuid: editingPharmacy.id,
          data: toApiPharmacy(values),
        });
        setEditingPharmacy(null);
        await refreshPharmacies();
        showSuccess(res.data.message);
      } else {
        const res = await createPharmacy.mutateAsync({ data: toApiPharmacy(values) as never });
        await refreshPharmacies();
        showSuccess(res.data.message);
      }
    } catch (error) {
      // A duplicate RCopia ID is already spelled out under its field; a toast
      // repeating it is noise. Anything else still gets one.
      const fields = Object.keys(fieldErrorsFrom(error));
      if (!(fields.length > 0 && fields.every((field) => field === 'rcopia_id'))) {
        showError(describeApiError(error, `${values.name} could not be saved.`));
      }
      // Rethrown so the drawer stays open with the values still in hand.
      throw error;
    }
  };

  const handleEditPharmacy = (pharmacy: Pharmacy) => {
    setViewingPharmacy(null);
    setEditingPharmacy(pharmacy);
    setIsAddPharmacyOpen(true);
  };

  const handleTogglePharmacyStatus = async (pharmacy: Pharmacy) => {
    setPendingStatusId(pharmacy.id);
    const nextStatus = pharmacy.status === 'active' ? 'inactive' : 'active';
    try {
      const res = await updatePharmacy.mutateAsync({
        uuid: pharmacy.id,
        data: { status: nextStatus === 'active' ? 1 : 0 },
      });
      await refreshPharmacies();
      showSuccess(res.data.message);
    } catch (error) {
      showError(describeApiError(error, `${pharmacy.name} could not be updated.`));
    }
    setPendingStatusId(null);
  };

  const handleConfirmDeletePharmacy = async () => {
    if (!deletingPharmacy) return;
    try {
      const res = await destroyPharmacy.mutateAsync({ uuid: deletingPharmacy.id });
      await refreshPharmacies();
      showSuccess(res.data.message);
    } catch (error) {
      showError(describeApiError(error, `${deletingPharmacy.name} could not be deleted.`));
    }
    setDeletingPharmacy(null);
  };

  const closePharmacyDrawer = () => {
    setIsAddPharmacyOpen(false);
    setEditingPharmacy(null);
  };

  const handleSubmitRecall = async (values: AddRecallTypeValues) => {
    // The form holds the interval as text because the field is a text input;
    // the API stores it as a number so the column can sort by duration.
    const body = toApiRecall({
      name: values.name,
      description: values.description,
      activity: values.activity,
      timeframe: Number(values.timeframe),
      unit: values.unit as RecallUnit,
    });

    try {
      if (editingRecall) {
        const res = await updateRecall.mutateAsync({ uuid: editingRecall.id, data: body });
        setEditingRecall(null);
        await refreshRecalls();
        showSuccess(res.data.message);
      } else {
        const res = await createRecall.mutateAsync({ data: body as never });
        await refreshRecalls();
        showSuccess(res.data.message);
      }
    } catch (error) {
      showError(describeApiError(error, `${values.name} could not be saved.`));
    }
  };

  const handleEditRecall = (recall: RecallType) => {
    setViewingRecall(null);
    setEditingRecall(recall);
    setIsAddRecallOpen(true);
  };

  const handleToggleRecallStatus = async (recall: RecallType) => {
    setPendingStatusId(recall.id);
    const nextStatus = recall.status === 'active' ? 'inactive' : 'active';
    try {
      const res = await updateRecall.mutateAsync({
        uuid: recall.id,
        data: { status: nextStatus === 'active' ? 1 : 0 },
      });
      await refreshRecalls();
      showSuccess(res.data.message);
    } catch (error) {
      showError(describeApiError(error, `${recall.name} could not be updated.`));
    }
    setPendingStatusId(null);
  };

  /*
   * Favourites are practice-wide (one flag on the row, not a per-user list),
   * so a toggle is the same one-field PATCH as a status flip — flipped in the
   * cache first so the star does not wait for a list refetch.
   */
  const handleToggleCodeFavorite = (code: Code) =>
    toggleFavorite({
      listKey: getSettingsMasterCodesListQueryKey(), uuid: code.uuid,
      isFavorite: Boolean(code.is_favorite), label: code.code,
      patch: (data) => updateCode.mutateAsync({ uuid: code.uuid, data: data as never }),
    });

  const handleTogglePayerFavorite = (payer: Payer) =>
    toggleFavorite({
      listKey: getSettingsMasterPayersListQueryKey(), uuid: payer.id,
      isFavorite: payer.isFavorite, label: payer.name,
      patch: (data) => updatePayer.mutateAsync({ uuid: payer.id, data }),
    });

  const handleToggleInstrumentFavorite = (instrument: Instrument) =>
    toggleFavorite({
      listKey: getSettingsMasterInstrumentsListQueryKey(), uuid: instrument.id,
      isFavorite: instrument.isFavorite, label: instrument.name,
      patch: (data) => updateInstrument.mutateAsync({ uuid: instrument.id, data }),
    });

  const handleToggleClinicianFavorite = (clinician: Clinician) =>
    toggleFavorite({
      listKey: getSettingsMasterCliniciansListQueryKey(), uuid: clinician.id,
      isFavorite: clinician.isFavorite, label: clinicianDisplayName(clinician),
      patch: (data) => updateClinician.mutateAsync({ uuid: clinician.id, data }),
    });

  const handleTogglePharmacyFavorite = (pharmacy: Pharmacy) =>
    toggleFavorite({
      listKey: getSettingsMasterPharmaciesListQueryKey(), uuid: pharmacy.id,
      isFavorite: pharmacy.isFavorite, label: pharmacy.name,
      patch: (data) => updatePharmacy.mutateAsync({ uuid: pharmacy.id, data }),
    });

  const handleToggleRecallFavorite = (recall: RecallType) =>
    toggleFavorite({
      listKey: getSettingsMasterRecallTypesListQueryKey(), uuid: recall.id,
      isFavorite: recall.isFavorite, label: recall.name,
      patch: (data) => updateRecall.mutateAsync({ uuid: recall.id, data }),
    });

  const handleConfirmDeleteRecall = async () => {
    if (!deletingRecall) return;
    try {
      const res = await destroyRecall.mutateAsync({ uuid: deletingRecall.id });
      await refreshRecalls();
      showSuccess(res.data.message);
    } catch (error) {
      showError(describeApiError(error, `${deletingRecall.name} could not be deleted.`));
    }
    setDeletingRecall(null);
  };

  const closeRecallDrawer = () => {
    setIsAddRecallOpen(false);
    setEditingRecall(null);
  };

  /** Editing has to be forgotten on close, or the next Add would open prefilled. */
  const closeIcdDrawer = () => {
    setIsAddIcdOpen(false);
    setEditingCode(null);
  };

  const closeCptDrawer = () => {
    setIsAddCptOpen(false);
    setEditingCode(null);
  };

  const importData = useSettingsMasterImportCreate();

  /** Field errors from a malformed request (shape B), shown against the fields. */
  const [uploadFieldErrors, setUploadFieldErrors] = useState<Partial<
    Record<'file' | 'entity', string>
  > | null>(null);
  /** A rejected import (shape A) — the API's own sentence, shown as a whole. */
  const [uploadFormError, setUploadFormError] = useState<string | null>(null);

  /**
   * Sends one CSV against one entity.
   *
   * The endpoint answers 400 in two different shapes, and the HTTP code cannot
   * tell them apart:
   *
   *   A. the import ran and was rejected — the body is the batch record, with
   *      `status: "FAIL"` and a `message` naming the offending row;
   *   B. the request itself was malformed — plain DRF field errors, no record.
   *
   * They are told apart by the presence of a `status` key, as the brief
   * specifies. Either way the history is refreshed: a failed attempt is still
   * recorded, and the user should see it land.
   */
  const handleUploadData = async ({ file, entity }: UploadDataValues) => {
    if (!file) return;

    setUploadFieldErrors(null);
    setUploadFormError(null);

    try {
      const response = await importData.mutateAsync({
        // The generated client builds the multipart body; `file` is typed as a
        // string in the schema because OpenAPI describes binary that way.
        data: { entity: entity as EntityEnum, file: file.file as unknown as string },
      });

      await refreshImports();
      // The rows landed in whichever list was imported — refetch them all.
      await queryClient.invalidateQueries();

      const batch = response.data as ImportBatch;
      // A partial import lands the good rows; the skipped ones download from its row in the history.
      const failed = batch.status === 'PARTIAL' ? `, ${batch.failed_count.toLocaleString()} failed` : '';
      showSuccess(
        `${batch.file_name}: ${batch.created_count.toLocaleString()} added, ` +
          `${batch.updated_count.toLocaleString()} updated${failed}.`,
      );
    } catch (error) {
      // Recorded even when refused, so the row appears in the history either way.
      await refreshImports();

      const body = error instanceof ApiError ? error.body : null;

      if (body && typeof body === 'object' && 'status' in body) {
        // Shape A. The message already names the row and already says nothing
        // was applied — it is shown exactly as sent.
        const batch = body as ImportBatch;
        setUploadFormError(batch.message || 'The import was rejected. Nothing was applied.');
      } else if (body && typeof body === 'object') {
        // Shape B. DRF returns `{ field: [message] }`.
        const fields = body as Record<string, unknown>;
        const first = (key: string) => {
          const value = fields[key];
          return Array.isArray(value) && typeof value[0] === 'string' ? value[0] : undefined;
        };
        const fieldErrors = { file: first('file'), entity: first('entity') };

        if (fieldErrors.file || fieldErrors.entity) setUploadFieldErrors(fieldErrors);
        else setUploadFormError(describeApiError(error, 'The upload was rejected.'));
      } else {
        setUploadFormError(describeApiError(error, 'The upload could not be sent. Please try again.'));
      }

      // Rethrown so the drawer stays open holding the file and the message.
      throw error;
    }
  };

  return (
    <Box
      sx={{
        px: { xs: 1, sm: 2 },
        py: { xs: 1, sm: 2 },
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        minHeight: 0,
      }}
    >
      {/* Title row — back to the settings landing grid */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0 }}>
        <IconButton
          aria-label="Back to settings"
          onClick={() => navigate('/settings')}
          sx={{ color: palette.text.primary, p: 0.75 }}
        >
          <ArrowBackIosNewIcon sx={{ fontSize: 14 }} />
        </IconButton>
        {/* One step down from the old 18/20: this is a section heading inside
            the app shell, not a page banner, and at the larger size it competed
            with the navbar directly above it. */}
        <Typography
          component="h1"
          sx={{ fontSize: { xs: 16, sm: 18 }, fontWeight: 600, color: palette.text.primary }}
        >
          Master
        </Typography>
      </Box>

      {/*
        Toolbar: tabs on the left, search and the tab's actions on the right.
        Wraps as one unit below `md` so the controls stack under the tabs rather
        than squeezing them.
      */}
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1.5,
          mt: 1.5,
          flexShrink: 0,
        }}
      >
        {/* Eight tabs overflow well before the viewport does — the edge
            chevrons make the hidden ones reachable and discoverable. */}
        <EdgeScroller
          sx={{ flex: '1 1 320px', minWidth: 0 }}
          contentSx={{ display: 'flex' }}
          fadeColor={palette.neutral['05']}
          aria-label="Master lists"
        >
          <PillTabs
            value={activeTab}
            options={MASTER_TABS.map((item) => ({ value: item.id, label: item.label }))}
            onChange={handleTabChange}
            ariaLabel="Master lists"
            variant="segmented"
          />
        </EdgeScroller>

        {/* Search and the tab's actions. This is the module's tightest bar —
            search plus up to two selects plus two buttons — so it wraps onto
            further rows on a phone rather than overflowing the page. */}
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: { xs: 1, sm: 1.5 },
            minWidth: 0,
            // A full row of its own below md, so the search's 100% spans the page.
            flex: { xs: '1 1 100%', md: '0 1 auto' },
            // A record tab's Add button is last: keep it right when it wraps onto
            // its own row. (A margin on CustomButton itself lands on the button
            // inside its wrapper div, not on the flex item, so it can't do this.)
            ...(activeTab !== 'data-import' && { '& > :last-child': { ml: 'auto' } }),
          }}
        >
          {/* One checkbox, every record tab: the starred rows only. */}
          {activeTab !== 'data-import' && (
            <CustomCheckbox
              label="Show Favourites"
              checked={favoritesOnly}
              onChange={setFavoritesOnly}
            />
          )}

          {/* Keyed by tab so the input clears with the query it produced —
              `CustomSearchFilter` holds its own text, so resetting our state
              alone would leave a stale word sitting in the box. */}
          <CustomSearchFilter
            key={activeTab}
            textData={{ placeholder: SEARCH_PLACEHOLDER[activeTab], btnTitle: 'Search' }}
            onSearch={setQuery}
            hasStartSearchIcon
            // Its own row on a phone; the fixed 280 from sm up. Data Import's
            // search + two selects + Upload don't fit one tablet row, so there the
            // search keeps its own row until md and the rest share the next.
            width={activeTab === 'data-import' ? { xs: '100%', md: '280px' } : { xs: '100%', sm: '280px' }}
          />

          {/* The history has two filters of its own. Both are server-side, and
              both send generated enum values — the endpoint answers 400, not an
              empty list, for a value it does not recognise. */}
          {activeTab === 'data-import' && (
            <>
              {/* From sm the selects share Upload's row: `ml: auto` here pushes
                  all three right. On a phone Upload wraps alone and carries it. */}
              <Box
                sx={{
                  width: { xs: 'calc(50% - 6px)', sm: 150 },
                  flexShrink: 0,
                  ml: { xs: 0, sm: 'auto' },
                }}
              >
                <CustomSelect
                  name="import-entity-filter"
                  enableDeselect={false}
                  placeholder="Select"
                  value={importEntityFilter}
                  items={IMPORT_ENTITY_FILTER_OPTIONS}
                  onChange={(event) => setImportEntityFilter(event.target.value as EntityFilter)}
                  bgWhite
                />
              </Box>
              <Box sx={{ width: { xs: 'calc(50% - 6px)', sm: 150 }, flexShrink: 0 }}>
                <CustomSelect
                  name="import-status-filter"
                  enableDeselect={false}
                  placeholder="Select"
                  value={importStatusFilter}
                  items={IMPORT_STATUS_FILTER_OPTIONS}
                  onChange={(event) =>
                    setImportStatusFilter(event.target.value as ImportStatusFilter)
                  }
                  bgWhite
                />
              </Box>
            </>
          )}

          {/* Every record tab filters by lifecycle server-side (`?status=`). */}
          {activeTab !== 'data-import' && (
            // Flexes on a phone so the filter, Export and Add share one row; fixed 150 from sm up.
            <Box sx={{ flex: { xs: '1 1 96px', sm: '0 0 150px' }, minWidth: 0 }}>
              <CustomSelect
                name="entity-status-filter"
                enableDeselect={false}
                placeholder="Select"
                value={entityStatusFilter}
                items={ENTITY_STATUS_FILTER_OPTIONS}
                onChange={(event) =>
                  setEntityStatusFilter(event.target.value as EntityStatusFilter)
                }
                bgWhite
              />
            </Box>
          )}

          {/* Each list owns its actions: Data Import uploads files, the record
              lists export and create rows. */}
          {activeTab === 'data-import' && (
            // On a phone it wraps alone, so `ml: auto` keeps it right; from sm the
            // entity select's margin does that for the whole group.
            <Box sx={{ ml: { xs: 'auto', sm: 0 } }}>
              <PermissionGate permission="settings.import_master_data">
                <CustomButton
                  icon={<FileUploadOutlinedIcon sx={{ fontSize: 16 }} />}
                  onClick={() => setIsUploadDrawerOpen(true)}
                >
                  Upload Data
                </CustomButton>
              </PermissionGate>
            </Box>
          )}

          {exportable && (
            <PermissionGate permission="settings.export_master_data">
              <CustomButton
                variant="outline"
                aria-label="Export"
                icon={<FileDownloadOutlinedIcon sx={{ fontSize: 16 }} />}
                onClick={() => exportEntityCsv(exportable, exportFilters)}
                loading={isExporting}
              >
                {/* Icon-only on a phone so the status filter keeps room. */}
                <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>Export</Box>
              </CustomButton>
            </PermissionGate>
          )}

          {(activeTab === 'icd-10-codes' || activeTab === 'cpt-codes') && (
            <>
              <PermissionGate permission="settings.export_master_data">
                <CustomButton
                  variant="outline"
                  aria-label="Export"
                  icon={<FileDownloadOutlinedIcon sx={{ fontSize: 16 }} />}
                  onClick={() =>
                    exportEntityCsv(activeTab === 'icd-10-codes' ? 'ICD_CODES' : 'CPT_CODES', exportFilters)
                  }
                  loading={isExporting}
                >
                  <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>Export</Box>
                </CustomButton>
              </PermissionGate>
              {/* ICD-10 codes are edited under their own permission, as on the API. */}
              <PermissionGate
                permission={activeTab === 'icd-10-codes' ? 'settings.edit_icd_codes' : 'settings.edit_clinical_masters'}
              >
                <CustomButton
                  icon={<AddIcon sx={{ fontSize: 16 }} />}
                  aria-label={activeTab === 'icd-10-codes' ? 'Add ICD-10 Code' : 'Add Procedure'}
                  onClick={() =>
                    activeTab === 'icd-10-codes' ? setIsAddIcdOpen(true) : setIsAddCptOpen(true)
                  }
                >
                  Add<Box component="span" sx={PHONE_HIDDEN_SX}>{activeTab === 'icd-10-codes' ? ' ICD-10 Code' : ' Procedure'}</Box>
                </CustomButton>
              </PermissionGate>
            </>
          )}

          {activeTab === 'payer' && (
            <PermissionGate permission="settings.edit_payer_master">
              <CustomButton
                icon={<AddIcon sx={{ fontSize: 16 }} />}
                onClick={() => setIsAddPayerOpen(true)}
                aria-label="Add Payer"
              >
                Add<Box component="span" sx={PHONE_HIDDEN_SX}> Payer</Box>
              </CustomButton>
            </PermissionGate>
          )}

          {activeTab === 'instrument' && (
            <PermissionGate permission="settings.edit_clinical_masters">
              <CustomButton
                icon={<AddIcon sx={{ fontSize: 16 }} />}
                onClick={() => setIsAddInstrumentOpen(true)}
                aria-label="Add Instrument"
              >
                Add<Box component="span" sx={PHONE_HIDDEN_SX}> Instrument</Box>
              </CustomButton>
            </PermissionGate>
          )}

          {activeTab === 'clinician-directory' && (
            <PermissionGate permission="settings.edit_clinical_masters">
              <CustomButton
                icon={<AddIcon sx={{ fontSize: 16 }} />}
                onClick={() => setIsAddClinicianOpen(true)}
                aria-label="Add Clinician"
              >
                Add<Box component="span" sx={PHONE_HIDDEN_SX}> Clinician</Box>
              </CustomButton>
            </PermissionGate>
          )}

          {activeTab === 'pharmacy' && (
            <PermissionGate permission="settings.edit_clinical_masters">
              <CustomButton
                icon={<AddIcon sx={{ fontSize: 16 }} />}
                onClick={() => setIsAddPharmacyOpen(true)}
                aria-label="Add Pharmacy"
              >
                Add<Box component="span" sx={PHONE_HIDDEN_SX}> Pharmacy</Box>
              </CustomButton>
            </PermissionGate>
          )}

          {activeTab === 'recall-type' && (
            <PermissionGate permission="settings.edit_clinical_masters">
              <CustomButton
                icon={<AddIcon sx={{ fontSize: 16 }} />}
                onClick={() => setIsAddRecallOpen(true)}
                aria-label="Add Recall Type"
              >
                Add<Box component="span" sx={PHONE_HIDDEN_SX}> Recall Type</Box>
              </CustomButton>
            </PermissionGate>
          )}
        </Box>
      </Box>

      {/* Content */}
      <Box sx={{ flex: 1, minHeight: 0, mt: 1.5 }}>
        {activeTab === 'data-import' ? (
          <MasterDataImportTable
            search={query}
            entityFilter={importEntityFilter}
            statusFilter={importStatusFilter}
            onView={setViewingImport}
          />
        ) : activeTab === 'icd-10-codes' ? (
          <MasterIcdTable
            search={query}
            statusFilter={entityStatusFilter}
            onView={handleView}
            onEdit={handleEdit}
            onToggleStatus={handleToggleStatus}
            onToggleFavorite={handleToggleCodeFavorite}
            favoritesOnly={favoritesOnly}
            onDelete={handleRequestDelete}
            pendingStatusId={pendingStatusId}
          />
        ) : activeTab === 'cpt-codes' ? (
          <MasterCptTable
            search={query}
            statusFilter={entityStatusFilter}
            onView={handleView}
            onEdit={handleEdit}
            onToggleStatus={handleToggleStatus}
            onToggleFavorite={handleToggleCodeFavorite}
            favoritesOnly={favoritesOnly}
            onDelete={handleRequestDelete}
            pendingStatusId={pendingStatusId}
          />
        ) : activeTab === 'payer' ? (
          <MasterPayerTable
            search={query}
            statusFilter={entityStatusFilter}
            onView={setViewingPayer}
            onEdit={handleEditPayer}
            onToggleStatus={handleTogglePayerStatus}
            onToggleFavorite={handleTogglePayerFavorite}
            favoritesOnly={favoritesOnly}
            pendingStatusId={pendingStatusId}
            onDelete={setDeletingPayer}
          />
        ) : activeTab === 'instrument' ? (
          <MasterInstrumentTable
            search={query}
            statusFilter={entityStatusFilter}
            onView={setViewingInstrument}
            onEdit={handleEditInstrument}
            onOpenRepairs={handleOpenRepairs}
            onToggleStatus={handleToggleInstrumentStatus}
            onToggleFavorite={handleToggleInstrumentFavorite}
            favoritesOnly={favoritesOnly}
            pendingStatusId={pendingStatusId}
            onDelete={setDeletingInstrument}
          />
        ) : activeTab === 'clinician-directory' ? (
          <MasterClinicianTable
            search={query}
            statusFilter={entityStatusFilter}
            onView={setViewingClinician}
            onEdit={handleEditClinician}
            onToggleStatus={handleToggleClinicianStatus}
            onToggleFavorite={handleToggleClinicianFavorite}
            favoritesOnly={favoritesOnly}
            pendingStatusId={pendingStatusId}
            onDelete={setDeletingClinician}
          />
        ) : activeTab === 'pharmacy' ? (
          <MasterPharmacyTable
            search={query}
            statusFilter={entityStatusFilter}
            onView={setViewingPharmacy}
            onEdit={handleEditPharmacy}
            onToggleStatus={handleTogglePharmacyStatus}
            onToggleFavorite={handleTogglePharmacyFavorite}
            favoritesOnly={favoritesOnly}
            pendingStatusId={pendingStatusId}
            onDelete={setDeletingPharmacy}
          />
        ) : activeTab === 'recall-type' ? (
          <MasterRecallTable
            search={query}
            statusFilter={entityStatusFilter}
            onView={setViewingRecall}
            onEdit={handleEditRecall}
            onToggleStatus={handleToggleRecallStatus}
            onToggleFavorite={handleToggleRecallFavorite}
            favoritesOnly={favoritesOnly}
            pendingStatusId={pendingStatusId}
            onDelete={setDeletingRecall}
          />
        ) : (
          <SectionPlaceholder
            title={MASTER_TABS.find((item) => item.id === activeTab)?.label ?? 'Master'}
            description="This master list is coming soon."
          />
        )}
      </Box>

      <AddIcd10CodeDrawerMaster
        open={isAddIcdOpen}
        onClose={closeIcdDrawer}
        onSubmit={handleSubmitIcd}
        initialValues={
          editingCode && editingCode.code_type === 'ICD'
            ? { code: editingCode.code, description: editingCode.description }
            : null
        }
      />

      <AddCptCodeDrawerMaster
        open={isAddCptOpen}
        onClose={closeCptDrawer}
        onSubmit={handleSubmitCpt}
        initialValues={
          editingCode && editingCode.code_type === 'CPT'
            ? {
                code: editingCode.code,
                description: editingCode.description,
                category: editingCode.category ?? '',
                // Back into four boxes, padded so the empty slots still render.
                modifier: [
                  ...(editingCode.modifier ? editingCode.modifier.split(',') : []),
                  '', '', '', '',
                ].slice(0, 4),
                ndcNumber: editingCode.ndc_number ?? '',
                quantity: editingCode.quantity ?? '',
                unitOfMeasure: editingCode.unit_of_measure ?? '',
                baseUnits: editingCode.base_units ?? '',
                workRvu: editingCode.work_rvu ?? '',
                feeSchedule: (editingCode.fees ?? []).map((fee) => ({
                  effectiveDate: fee.effective_date,
                  professionalFee: fee.professional_fee,
                  facilityFee: fee.facility_fee ?? '',
                })),
                payerRates: (editingCode.payer_rates ?? []).map((rate) => ({
                  id: rate.uuid ?? '',
                  payerType: rate.payer_type ?? '',
                  payerId: rate.payer,
                  payerName: rate.payer_name,
                  providerId: rate.provider,
                  allowedAmount: rate.allowed_amount,
                  facilityAllowedAmount: rate.facility_allowed_amount ?? '',
                  fromDate: rate.from_date,
                  endDate: rate.end_date,
                  payerRemoved: rate.payer_removed,
                })),
              }
            : null
        }
      />

      <ViewCodeDrawerMaster
        code={viewingCode}
        onClose={() => setViewingCode(null)}
      />

      <ConfirmationPopUp
        open={deletingCode !== null}
        onClose={closeDeletePrompt}
        onConfirm={handleConfirmDelete}
        confirmLabel="Delete"
        destructive
        confirmDisabled={isDeleting}
        errorMessage={deleteError}
        title="Delete Code?"
        message="Are you sure you want to delete this code? This cannot be undone."
      />

      <AddPayerDrawerMaster
        isSaving={createPayer.isPending || updatePayer.isPending}
        open={isAddPayerOpen}
        onClose={closePayerDrawer}
        onSubmit={handleSubmitPayer}
        /* Uniqueness is the API's check now — the list is paginated, so the
           client never holds it whole. */
        initialValues={
          editingPayer
            ? {
                name: editingPayer.name,
                payerId: editingPayer.payerId,
                type: editingPayer.type,
                addressLine1: editingPayer.addressLine1 ?? '',
                addressLine2: editingPayer.addressLine2 ?? '',
                city: editingPayer.city ?? '',
                state: editingPayer.state ?? '',
                zip: editingPayer.zip ?? '',
              }
            : null
        }
      />

      <ViewPayerDrawerMaster
        payer={viewingPayer}
        onClose={() => setViewingPayer(null)}
      />

      <ConfirmationPopUp
        open={deletingPayer !== null}
        onClose={() => setDeletingPayer(null)}
        onConfirm={handleConfirmDeletePayer}
        loading={destroyPayer.isPending}
        confirmLabel="Delete"
        destructive
        title="Delete Payer?"
        message="Are you sure you want to delete this payer? Claims already sent to this payer are unaffected."
      />

      <AddInstrumentDrawerMaster
        isSaving={createInstrument.isPending || updateInstrument.isPending}
        open={isAddInstrumentOpen}
        onClose={closeInstrumentDrawer}
        onSubmit={handleSubmitInstrument}
        existingSerials={[]}
        initialValues={
          editingInstrument
            ? {
                name: editingInstrument.name,
                dateInService: editingInstrument.dateInService ?? '',
                serialNumber: editingInstrument.serialNumber,
                manufacturer: editingInstrument.manufacturer ?? '',
                model: editingInstrument.model ?? '',
              }
            : null
        }
      />

      {/* Re-seated from each save's response, so adding or deleting a repair
          updates the open log rather than leaving it showing a stale copy. */}
      <RepairHistoryDrawerMaster
        isSaving={updateInstrument.isPending}
        instrument={repairLogInstrument}
        onClose={() => setRepairLogInstrument(null)}
        onAddRepair={handleAddRepair}
        onDeleteRepair={handleDeleteRepair}
      />

      <ViewInstrumentDrawerMaster
        instrument={viewingInstrument}
        onClose={() => setViewingInstrument(null)}
        onOpenRepairs={handleOpenRepairs}
      />

      <ConfirmationPopUp
        open={deletingInstrument !== null}
        onClose={() => setDeletingInstrument(null)}
        onConfirm={handleConfirmDeleteInstrument}
        loading={destroyInstrument.isPending}
        confirmLabel="Delete"
        destructive
        title="Delete Instrument?"
        message="Are you sure you want to delete this instrument? Its repair history will be removed with it."
      />

      <AddClinicianDrawerMaster
        isSaving={createClinician.isPending || updateClinician.isPending}
        open={isAddClinicianOpen}
        onClose={closeClinicianDrawer}
        onSubmit={handleSubmitClinician}
        initialValues={
          editingClinician
            ? {
                lastName: editingClinician.lastName,
                firstName: editingClinician.firstName,
                middleName: editingClinician.middleName ?? '',
                title: editingClinician.title ?? '',
                suffix: editingClinician.suffix ?? '',
                clinicName: editingClinician.clinicName ?? '',
                addressLine1: editingClinician.addressLine1 ?? '',
                addressLine2: editingClinician.addressLine2 ?? '',
                city: editingClinician.city ?? '',
                state: editingClinician.state ?? '',
                zip: editingClinician.zip ?? '',
                phone: editingClinician.phone ?? '',
                fax: editingClinician.fax ?? '',
              }
            : null
        }
      />

      <ViewClinicianDrawerMaster
        clinician={viewingClinician}
        onClose={() => setViewingClinician(null)}
      />

      <ConfirmationPopUp
        open={deletingClinician !== null}
        onClose={() => setDeletingClinician(null)}
        onConfirm={handleConfirmDeleteClinician}
        loading={destroyClinician.isPending}
        confirmLabel="Delete"
        destructive
        title="Delete Clinician?"
        message="Are you sure you want to delete this clinician? This action cannot be undone."
      />

      <AddPharmacyDrawerMaster
        isSaving={createPharmacy.isPending || updatePharmacy.isPending}
        open={isAddPharmacyOpen}
        onClose={closePharmacyDrawer}
        onSubmit={handleSubmitPharmacy}
        initialValues={pharmacyInitialValues}
      />

      <ViewPharmacyDrawerMaster
        pharmacy={viewingPharmacy}
        onClose={() => setViewingPharmacy(null)}
      />

      <ConfirmationPopUp
        open={deletingPharmacy !== null}
        onClose={() => setDeletingPharmacy(null)}
        onConfirm={handleConfirmDeletePharmacy}
        loading={destroyPharmacy.isPending}
        confirmLabel="Delete"
        destructive
        title="Delete Pharmacy?"
        message="Are you sure you want to delete this pharmacy? This action cannot be undone."
      />

      <AddRecallTypeDrawerMaster
        isSaving={createRecall.isPending || updateRecall.isPending}
        open={isAddRecallOpen}
        onClose={closeRecallDrawer}
        onSubmit={handleSubmitRecall}
        existingNames={[]}
        initialValues={
          editingRecall
            ? {
                name: editingRecall.name,
                description: editingRecall.description ?? '',
                activity: editingRecall.activity,
                timeframe: String(editingRecall.timeframe),
                unit: editingRecall.unit,
              }
            : null
        }
      />

      <ViewRecallTypeDrawerMaster
        recall={viewingRecall}
        onClose={() => setViewingRecall(null)}
      />

      <ConfirmationPopUp
        open={deletingRecall !== null}
        onClose={() => setDeletingRecall(null)}
        onConfirm={handleConfirmDeleteRecall}
        loading={destroyRecall.isPending}
        confirmLabel="Delete"
        destructive
        title="Delete Recall Type?"
        message="Are you sure you want to delete this recall type? Patients already recalled under it keep their due dates."
      />

      <ViewImportDrawerMaster batch={viewingImport} onClose={() => setViewingImport(null)} />

      <UploadDataDrawerMaster
        open={isUploadDrawerOpen}
        onClose={() => {
          setIsUploadDrawerOpen(false);
          setUploadFieldErrors(null);
          setUploadFormError(null);
        }}
        onSubmit={handleUploadData}
        fieldErrors={uploadFieldErrors}
        formError={uploadFormError}
      />

      {snackbar}
    </Box>
  );
}
