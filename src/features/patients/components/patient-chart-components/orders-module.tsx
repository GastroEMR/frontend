import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Box, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import AssignmentOutlinedIcon from '@mui/icons-material/AssignmentOutlined';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import CancelOutlinedIcon from '@mui/icons-material/CancelOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import FileUploadOutlinedIcon from '@mui/icons-material/FileUploadOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import {
  ACTIONS_COLUMN_WIDTH,
  ConfirmationPopUp,
  CustomButton,
  CustomSearchFilter,
  CustomSelect,
  DataTable,
  DocumentPreviewDialog,
  documentSignedUrlQuery,
  Paginator,
  PillTabs,
  toDocumentRow,
  type DataTableColumn,
  type DocumentRow,
} from '../../../../components/common';
import { getPatientsDocumentsContentRetrieveUrl } from '../../../../sdk/patients';
import { ActionMenu } from '../../../../components/common/action-menu';
import { useDebouncedValue } from '../../../../hooks/use-debounced-value';
import { useSnackbar } from '../../../../hooks/use-snackbar';
import { describeApiError } from '../../../../lib/api-error';
import { formatDate } from '../../../../lib/formatters';
import { palette } from '../../../../theme/palette';
import { useItemGate } from '../../../auth/hooks/use-permissions';
import PermissionGate from '../../../auth/components/permission-gate';
import { BLANK } from '../../constants/patient-chart-constants';
import { useChartPage } from '../../hooks/use-chart-page';
import { useUploadPatientDocument } from '../../hooks/use-patient-documents';
import { usePatientLabResults, type LabResultRow } from '../../hooks/use-patient-lab-results';
import { usePatientImagingOrders, type ImagingOrder } from '../../hooks/use-patient-imaging-orders';
import { labOrderStatus, labReceivedOn, usePatientLabOrders } from '../../hooks/use-patient-lab-orders';
import { usePatientNonVisitOrders, type NonVisitOrder } from '../../hooks/use-patient-non-visit-orders';
import type { ChartPatient, LabOrder } from '../../types';
import PatientToneChip, { type PatientChipTone } from '../patient-add-components/patient-tone-chip';
import { ModuleFrame } from './chart-primitives';
import { imagingResultDocumentName, toImagingResultBody, type ImagingResultFormValues } from './imaging-result-form-schema';
import ImagingResultUploadDialog from './imaging-result-upload-dialog';
import LabOrderDetail, { type LabOrderView } from './lab-order-detail';
import LabOrderFormDialog from './lab-order-form-dialog';
import { toLabResultUpload, type LabResultFormValues } from './lab-result-form-schema';
import LabResultUploadDialog from './lab-result-upload-dialog';
import OrderDetail from './order-detail';
import { ImagingOrderDialog, NonVisitOrderDialog } from './order-form-dialogs';
import { toImagingOrderBody, toNonVisitOrderBody, type ImagingOrderFormValues, type NonVisitOrderFormValues } from './order-form-schemas';
import { toLabOrderBody, type LabOrderFormValues } from './lab-order-form-schema';
import { orderFilterSx, orderSearchSx, orderSubSx, orderTextCellSx, orderTitleSx } from './orders-module-styles';
import { chartTableSx, noWrapCellSx, wholeRowSx } from './patient-chart-styles';

type OrdersTab = 'lab' | 'imaging' | 'non-visit';
const ORDER_TABS = [
  { value: 'lab', label: 'Lab Orders' },
  { value: 'imaging', label: 'Imaging/X-Ray' },
  { value: 'non-visit', label: 'Non-Visit Orders' },
] as const;

const TONE: Record<string, PatientChipTone> = { Received: 'positive', Completed: 'positive', Cancelled: 'negative', Ordered: 'warning', STAT: 'negative', Routine: 'neutral' };
const chip = (label: string) => <PatientToneChip label={label} tone={TONE[label] ?? 'neutral'} />;
const LAB_STATUS_ITEMS = [
  { value: '', label: 'All Status' },
  { value: 'Ordered', label: 'Ordered' },
  { value: 'Received', label: 'Received' },
];

/** The first column: name as a link, one muted line under it. */
const TitleCell = ({ title, sub }: { title: string; sub: string }) => (
  <Box>
    <Typography sx={orderTitleSx}>{title}</Typography>
    <Typography sx={orderSubSx}>{sub}</Typography>
  </Box>
);

/** The ordered test, `+N more` for a set; the order name if it has no tests (KAN-2043). */
const labTitle = ({ tests, name }: LabOrder) =>
  !tests.length ? name : tests.length === 1 ? tests[0].name : `${tests[0].name} +${tests.length - 1} more`;

/** The order name and its lab(s) under the test. */
const labSub = (order: LabOrder) => {
  if (order.standalone) return `Uploaded without lab order · ${order.results[0]?.labName || BLANK}`;
  const labs = [...new Set(order.tests.map((t) => t.lab).filter(Boolean))].join(', ') || BLANK;
  return `${order.name} · ${labs}`;
};

/** A result uploaded without an order, as a row of the lab orders table. */
const standaloneRow = (result: LabResultRow): LabOrder => ({
  uuid: result.uuid,
  name: result.document.name,
  appointmentUuid: '',
  orderedBy: result.reviewer,
  instructions: result.note,
  recordedDate: result.recordedOn,
  recordedTime: result.recordedTime,
  tests: [],
  results: [result],
  standalone: true,
});

type Pending =
  | { kind: 'add' }
  | { kind: 'add-imaging' | 'add-non-visit' }
  | { kind: 'edit'; order: LabOrder }
  | { kind: 'edit-imaging'; order: ImagingOrder }
  | { kind: 'edit-non-visit'; order: NonVisitOrder }
  | { kind: 'upload-lab-result'; orderUuid?: string }
  | { kind: 'upload-non-visit-result'; uuid: string }
  | { kind: 'upload-imaging-result'; uuid: string }
  | { kind: 'view-result'; row: DocumentRow }
  | { kind: 'delete'; tab: OrdersTab; uuid: string } | null;

/**
 * Orders: Lab Orders (named orders from the API, opening onto each test's
 * report and requisition), Imaging/X-Ray and Non-Visit Orders (both from the API).
 */
export default function OrdersModule({ patient }: { patient: ChartPatient }) {
  const [tab, setTab] = useState<OrdersTab>('lab');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [openUuid, setOpenUuid] = useState<string | null>(null);
  const [openView, setOpenView] = useState<LabOrderView>('report');
  const openLab = (uuid: string, view: LabOrderView = 'report') => {
    setOpenView(view);
    setOpenUuid(uuid);
  };
  const [pending, setPending] = useState<Pending>(null);
  const { showSuccess, showError, snackbar } = useSnackbar();
  const gate = useItemGate();

  const term = useDebouncedValue(search.trim(), 300);
  const paging = useChartPage(term);
  // Print follows the screen: the open tab's current page, as filtered (KAN-1943).
  const lab = usePatientLabOrders(patient.uuid, term, paging.params);
  const labResults = usePatientLabResults(patient.uuid);
  // Results uploaded without an order list above the first page of orders, narrowed by the same search.
  const standalone = paging.page === 0
    ? labResults.standalone.map(standaloneRow).filter((row) => !term || row.name.toLowerCase().includes(term.toLowerCase()))
    : [];
  const labRows = [...standalone, ...lab.rows];
  // ponytail: status is derived on the client — filters the loaded page only.
  const visibleLab = status ? labRows.filter((order) => labOrderStatus(order) === status) : labRows;
  const open = labRows.find((order) => order.uuid === openUuid);
  // Lab names the chart already knows: the patient's preferred lab, then every lab on an order or a result.
  const labNames = [...new Set([patient.preferredLab, ...lab.rows.flatMap((o) => o.tests.map((t) => t.lab)), ...labResults.standalone.map((r) => r.labName)]
    .filter((name) => name && name !== BLANK))];
  const imagingPaging = useChartPage();
  const imaging = usePatientImagingOrders(patient.uuid, imagingPaging.params);
  const [openImagingUuid, setOpenImagingUuid] = useState<string | null>(null);
  const openImaging = imaging.rows.find((order) => order.uuid === openImagingUuid);
  const nonVisitPaging = useChartPage();
  const nonVisit = usePatientNonVisitOrders(patient.uuid, nonVisitPaging.params);
  const [openNonVisitUuid, setOpenNonVisitUuid] = useState<string | null>(null);
  const openNonVisit = nonVisit.rows.find((order) => order.uuid === openNonVisitUuid);
  const uploader = useUploadPatientDocument(patient.uuid);
  const queryClient = useQueryClient();
  const [downloading, setDownloading] = useState(false);
  // Every order's Upload Result / View goes through these, whichever tab it is on.
  const resultProps = (tab: OrdersTab, uuid: string) => ({
    uploadDisabled: patient.locked,
    onUpload: () => setPending(
      tab === 'lab' ? { kind: 'upload-lab-result', orderUuid: uuid }
        : tab === 'imaging' ? { kind: 'upload-imaging-result', uuid }
          : { kind: 'upload-non-visit-result', uuid },
    ),
    onViewResult: (row: DocumentRow) => setPending({ kind: 'view-result', row }),
  });
  const deleteItem = (tab: OrdersTab, uuid: string) => gate({
    label: 'Delete',
    icon: <DeleteOutlineIcon />,
    color: palette.negative.main,
    disabled: patient.locked,
    onClick: () => setPending({ kind: 'delete', tab, uuid }),
  }, 'chart.create_order');

  const labColumns: DataTableColumn<LabOrder>[] = [
    { id: 'test', label: 'Test', cellSx: orderTextCellSx, render: (row) => <TitleCell title={labTitle(row)} sub={labSub(row)} /> },
    { id: 'orderedOn', label: 'Ordered On', cellSx: noWrapCellSx, render: (row) => formatDate(row.recordedDate) },
    { id: 'orderedBy', label: 'Ordered By', render: (row) => row.orderedBy || BLANK },
    { id: 'receivedOn', label: 'Received On', cellSx: noWrapCellSx, render: (row) => formatDate(labReceivedOn(row)) },
    { id: 'status', label: 'Status', render: (row) => chip(labOrderStatus(row)) },
    {
      id: 'actions',
      label: '',
      width: ACTIONS_COLUMN_WIDTH,
      align: 'center',
      render: (row) => (
        <ActionMenu
          ariaLabel="Lab order actions"
          items={[
            // A result without an order has no report or requisition — it is only viewed here.
            ...(row.standalone ? [{ label: 'View', icon: <VisibilityOutlinedIcon />, onClick: () => openLab(row.uuid) }] : [
              { label: 'View Report', icon: <DescriptionOutlinedIcon />, onClick: () => openLab(row.uuid, 'report') },
              { label: 'View Requisition', icon: <AssignmentOutlinedIcon />, onClick: () => openLab(row.uuid, 'requisition') },
            ]),
          ]}
        />
      ),
    },
  ];

  const imagingColumns: DataTableColumn<ImagingOrder>[] = [
    { id: 'study', label: 'Study', cellSx: orderTextCellSx, render: (row) => <TitleCell title={row.modality} sub={row.bodyPart} /> },
    { id: 'priority', label: 'Priority', render: (row) => chip(row.priority) },
    { id: 'facility', label: 'Facility', render: (row) => row.facility || BLANK },
    { id: 'orderedOn', label: 'Ordered On', cellSx: noWrapCellSx, render: (row) => formatDate(row.orderedOn) },
    { id: 'orderedBy', label: 'Ordered By', render: (row) => row.orderedBy || BLANK },
    { id: 'status', label: 'Status', render: (row) => chip(row.status) },
    {
      id: 'actions',
      label: '',
      width: ACTIONS_COLUMN_WIDTH,
      align: 'center',
      render: (row) => (
        <ActionMenu
          ariaLabel="Imaging order actions"
          items={[
            // Completing or cancelling only applies to an open order; View is the row click.
            ...(row.status === 'Ordered'
              ? [gate({ label: 'Mark Completed', icon: <CheckCircleOutlineIcon />, disabled: patient.locked, onClick: () => setImagingStatus(row, 'Completed') }, 'chart.create_order')]
              : []),
            gate({ label: 'Edit', icon: <EditOutlinedIcon />, disabled: patient.locked, onClick: () => setPending({ kind: 'edit-imaging', order: row }) }, 'chart.create_order'),
            ...(row.status === 'Ordered'
              ? [gate({ label: 'Cancel Order', icon: <CancelOutlinedIcon />, color: palette.negative.main, disabled: patient.locked, onClick: () => setImagingStatus(row, 'Cancelled') }, 'chart.create_order')]
              : []),
            deleteItem('imaging', row.uuid),
          ]}
        />
      ),
    },
  ];

  const nonVisitColumns: DataTableColumn<NonVisitOrder>[] = [
    { id: 'order', label: 'Order', cellSx: orderTextCellSx, render: (row) => <TitleCell title={row.type} sub={row.note} /> },
    { id: 'orderedOn', label: 'Ordered On', cellSx: noWrapCellSx, render: (row) => formatDate(row.orderedOn) },
    { id: 'orderedBy', label: 'Ordered By', render: (row) => row.orderedBy || BLANK },
    { id: 'status', label: 'Status', render: (row) => chip(row.status) },
    {
      id: 'actions',
      label: '',
      width: ACTIONS_COLUMN_WIDTH,
      align: 'center',
      render: (row) => (
        <ActionMenu
          ariaLabel="Non-visit order actions"
          items={[
            // Edit and Delete only; the row itself opens the order.
            gate({ label: 'Edit', icon: <EditOutlinedIcon />, disabled: patient.locked, onClick: () => setPending({ kind: 'edit-non-visit', order: row }) }, 'chart.create_order'),
            deleteItem('non-visit', row.uuid),
          ]}
        />
      ),
    },
  ];

  const labActions = (
    <>
      {!open && (
        <>
          {/* Doubled class: the search and the main button keep a full row over fillRow's equal-share rule. */}
          <Box sx={[orderSearchSx, wholeRowSx]}>
            <CustomSearchFilter textData={{ placeholder: 'Search by order name or test' }} onSearch={setSearch} hasStartSearchIcon width="100%" />
          </Box>
          <Box sx={orderFilterSx}>
            <CustomSelect
              name="labOrderStatus"
              ariaLabel="Filter by status"
              placeholder="Select"
              value={status}
              items={LAB_STATUS_ITEMS}
              enableDeselect={false}
              onChange={(event) => setStatus(event.target.value)}
            />
          </Box>
        </>
      )}
      {!open && (
        <PermissionGate permission="chart.create_order">
          <CustomButton variant="outline" size="sm" icon={<FileUploadOutlinedIcon sx={{ fontSize: 16 }} />} disabled={patient.locked} onClick={() => setPending({ kind: 'upload-lab-result' })}>
            Upload Results
          </CustomButton>
        </PermissionGate>
      )}
      <Box sx={wholeRowSx}>
        <PermissionGate permission="chart.create_order">
          <CustomButton size="sm" icon={<AddIcon sx={{ fontSize: 16 }} />} disabled={patient.locked} onClick={() => setPending({ kind: 'add' })}>
            Add Lab Order
          </CustomButton>
        </PermissionGate>
      </Box>
    </>
  );

  const addButton = (label: string, kind: 'add-imaging' | 'add-non-visit') => (
    <PermissionGate permission="chart.create_order">
      <CustomButton size="sm" icon={<AddIcon sx={{ fontSize: 16 }} />} disabled={patient.locked} onClick={() => setPending({ kind })}>
        {label}
      </CustomButton>
    </PermissionGate>
  );
  const saveLab = (values: LabOrderFormValues) => {
    const editing = pending?.kind === 'edit' ? pending.order : null;
    const body = toLabOrderBody(values);
    return (editing ? lab.update(editing.uuid, body) : lab.create(body)).then(() => {
      showSuccess(editing ? 'Lab order updated successfully.' : 'Lab order placed successfully.');
      setPending(null);
    });
  };

  const saveImaging = (values: ImagingOrderFormValues) => {
    const editing = pending?.kind === 'edit-imaging' ? pending.order : null;
    const body = toImagingOrderBody(values);
    return (editing ? imaging.update(editing.uuid, body) : imaging.create(body)).then(() => {
      showSuccess(editing ? 'Imaging order updated successfully.' : 'Imaging order placed successfully.');
      setPending(null);
    });
  };

  const setImagingStatus = (order: ImagingOrder, status: 'Completed' | 'Cancelled') =>
    imaging
      .update(order.uuid, { status })
      .then(() => showSuccess(status === 'Completed' ? 'Imaging order marked as completed.' : 'Imaging order cancelled.'))
      .catch((error) => showError(describeApiError(error, 'Could not update the imaging order.')));

  const saveNonVisit = (values: NonVisitOrderFormValues) => {
    const editing = pending?.kind === 'edit-non-visit' ? pending.order : null;
    const body = toNonVisitOrderBody(values);
    return (editing ? nonVisit.update(editing.uuid, body) : nonVisit.create(body)).then(() => {
      showSuccess(editing ? 'Non-visit order updated successfully.' : 'Non-visit order added successfully.');
      setPending(null);
    });
  };

  const removeRow = () => {
    if (pending?.kind !== 'delete') return;
    const [rows, noun] = pending.tab === 'lab' ? [lab, 'Lab'] : pending.tab === 'imaging' ? [imaging, 'Imaging'] : [nonVisit, 'Non-visit'];
    rows
      .remove(pending.uuid)
      .then(() => {
        showSuccess(`${noun} order deleted successfully.`);
        setPending(null);
      })
      .catch((error) => showError(describeApiError(error, `Could not delete the ${noun.toLowerCase()} order.`)));
  };

  // One call files the document and the result; Print & close then opens the file to print.
  const saveLabResult = (values: LabResultFormValues, print: boolean) =>
    labResults.upload(toLabResultUpload(values)).then((result) => {
      showSuccess('Lab result saved successfully.');
      setPending(print ? { kind: 'view-result', row: result.document } : null);
    });

  // Filed as a chart document first, then set as the order's result — or as a new completed study's.
  const saveImagingResult = (values: ImagingResultFormValues, print: boolean) => {
    const order = pending?.kind === 'upload-imaging-result' ? imaging.rows.find((row) => row.uuid === pending.uuid) : undefined;
    return uploader
      .upload({ name: imagingResultDocumentName(values), documentType: 'Imaging Report', file: values.file!.file })
      .then((document) => {
        const body = toImagingResultBody(values, document.uuid, order);
        return (values.mode === 'order' && order ? imaging.update(order.uuid, body) : imaging.create(body)).then(() => document);
      })
      .then((document) => {
        showSuccess('Imaging result saved successfully.');
        setPending(print ? { kind: 'view-result', row: toDocumentRow(document) } : null);
      });
  };

  // Filed as a chart document, then set as the order's result (the note appended to its description).
  // ponytail: reviewer and recorded date/time are not stored — non-visit orders have no columns for
  // them yet; add them to PatientNonVisitOrder and send them here when they exist.
  const saveNonVisitResult = (values: LabResultFormValues, print: boolean) => {
    const order = pending?.kind === 'upload-non-visit-result' ? nonVisit.rows.find((row) => row.uuid === pending.uuid) : undefined;
    const linked = values.mode === 'order' ? order : undefined;
    const note = values.note.trim();
    return uploader
      // Document names are unique per chart: the order type plus when it was recorded.
      .upload({ name: `${linked?.type ?? 'Non-Visit'} Result ${values.recordedDate} ${values.recordedTime}`.slice(0, 255), documentType: 'Other', file: values.file!.file })
      .then((document) => linked
        ? nonVisit.update(linked.uuid, { result: document.uuid, ...(note && { description: [linked.note, `Result note: ${note}`].filter(Boolean).join('\n\n') }) }).then(() => document)
        : document)
      .then((document) => {
        showSuccess('Result saved successfully.');
        setPending(print ? { kind: 'view-result', row: toDocumentRow(document) } : null);
      });
  };

  // A signed bucket URL, then the browser's own download — as the Documents tab does.
  const downloadResult = (row: DocumentRow) => {
    setDownloading(true);
    queryClient.fetchQuery(documentSignedUrlQuery(getPatientsDocumentsContentRetrieveUrl(patient.uuid, row.uuid)))
      .then(({ url }) => window.location.assign(url))
      .catch((error) => showError(describeApiError(error, 'Could not download the result.')))
      .finally(() => setDownloading(false));
  };

  return (
    <ModuleFrame
      // The open tab, so the printout says which orders it lists.
      title={ORDER_TABS.find((t) => t.value === tab)?.label ?? 'Orders'}
      hideTitle
      fillRow
      tabs={<PillTabs value={tab} options={ORDER_TABS} onChange={setTab} ariaLabel="Order type" variant="track" />}
      actions={tab === 'lab' ? labActions : tab === 'imaging' ? !openImaging && addButton('Add Imaging Order', 'add-imaging') : !openNonVisit && addButton('Add Non-Visit Order', 'add-non-visit')}
    >
      {tab === 'lab' && open && <LabOrderDetail key={`${open.uuid}-${openView}`} order={open} patient={patient} initialView={openView} {...resultProps('lab', open.uuid)} onBack={() => setOpenUuid(null)} />}
      {tab === 'lab' && !open && (
        <Box sx={chartTableSx}>
          <DataTable<LabOrder>
            fillHeight
            columns={labColumns}
            rows={visibleLab}
            getRowKey={(row) => row.uuid}
            onRowClick={(row) => openLab(row.uuid)}
            loading={lab.isLoading || labResults.isLoading}
            searched={term !== ''}
            filtered={status !== ''}
            minWidth={900}
            footer={
              <Paginator
                page={paging.page}
                totalPages={Math.ceil(lab.count / paging.rowsPerPage)}
                totalRecord={lab.count}
                defaultSize={paging.rowsPerPage}
                onPageChange={paging.handlePageChange}
                onRecordsPerPageChange={paging.handleRowsPerPageChange}
              />
            }
          />
        </Box>
      )}
      {tab === 'imaging' && openImaging && (
        <OrderDetail
          backLabel="All Imaging Orders"
          title={openImaging.modality}
          statusChip={chip(openImaging.status)}
          summary={openImaging.bodyPart}
          columns={[
            [['Patient', patient.fullName], ['Ordering provider', openImaging.orderedBy], ['Ordered on', formatDate(openImaging.orderedOn)]],
            [['Priority', openImaging.priority], ['Facility', openImaging.facility], ['Indication', openImaging.indications.map((icd) => `${icd.code} — ${icd.description}`).join(', ')]],
          ]}
          notes={openImaging.notes}
          result={openImaging.result}
          {...resultProps('imaging', openImaging.uuid)}
          onBack={() => setOpenImagingUuid(null)}
        />
      )}
      {tab === 'imaging' && !openImaging && (
        <Box sx={chartTableSx}>
          <DataTable<ImagingOrder>
            fillHeight
            columns={imagingColumns}
            rows={imaging.rows}
            getRowKey={(row) => row.uuid}
            onRowClick={(row) => setOpenImagingUuid(row.uuid)}
            loading={imaging.isLoading}
            minWidth={900}
            footer={
              <Paginator
                page={imagingPaging.page}
                totalPages={Math.ceil(imaging.count / imagingPaging.rowsPerPage)}
                totalRecord={imaging.count}
                defaultSize={imagingPaging.rowsPerPage}
                onPageChange={imagingPaging.handlePageChange}
                onRecordsPerPageChange={imagingPaging.handleRowsPerPageChange}
              />
            }
          />
        </Box>
      )}
      {tab === 'non-visit' && openNonVisit && (
        <OrderDetail
          backLabel="All Non-Visit Orders"
          title={openNonVisit.type}
          statusChip={chip(openNonVisit.status)}
          summary={openNonVisit.note}
          columns={[
            [['Patient', patient.fullName], ['Ordered on', formatDate(openNonVisit.orderedOn)]],
            [['Ordering provider', openNonVisit.orderedBy], ['Order type', openNonVisit.type]],
          ]}
          result={openNonVisit.result}
          {...resultProps('non-visit', openNonVisit.uuid)}
          onBack={() => setOpenNonVisitUuid(null)}
        />
      )}
      {tab === 'non-visit' && !openNonVisit && (
        <Box sx={chartTableSx}>
          <DataTable<NonVisitOrder>
            fillHeight
            columns={nonVisitColumns}
            rows={nonVisit.rows}
            getRowKey={(row) => row.uuid}
            onRowClick={(row) => setOpenNonVisitUuid(row.uuid)}
            loading={nonVisit.isLoading}
            minWidth={800}
            footer={
              <Paginator
                page={nonVisitPaging.page}
                totalPages={Math.ceil(nonVisit.count / nonVisitPaging.rowsPerPage)}
                totalRecord={nonVisit.count}
                defaultSize={nonVisitPaging.rowsPerPage}
                onPageChange={nonVisitPaging.handlePageChange}
                onRecordsPerPageChange={nonVisitPaging.handleRowsPerPageChange}
              />
            }
          />
        </Box>
      )}

      {(pending?.kind === 'add-imaging' || pending?.kind === 'edit-imaging') && (
        <ImagingOrderDialog
          initial={pending.kind === 'edit-imaging' ? pending.order : undefined}
          saving={imaging.isSaving}
          onCancel={() => setPending(null)}
          onSave={saveImaging}
        />
      )}
      {(pending?.kind === 'add-non-visit' || pending?.kind === 'edit-non-visit') && (
        <NonVisitOrderDialog
          initial={pending.kind === 'edit-non-visit' ? pending.order : undefined}
          saving={nonVisit.isSaving}
          onCancel={() => setPending(null)}
          onSave={saveNonVisit}
        />
      )}
      {(pending?.kind === 'add' || pending?.kind === 'edit') && (
        <LabOrderFormDialog
          patientUuid={patient.uuid}
          initial={pending.kind === 'edit' ? pending.order : undefined}
          saving={lab.isSaving}
          onCancel={() => setPending(null)}
          onSave={saveLab}
        />
      )}

      {pending?.kind === 'upload-lab-result' && (
        <LabResultUploadDialog
          orders={lab.rows.map((order) => ({ value: order.uuid, label: order.name }))}
          labs={labNames}
          initialOrderUuid={pending.orderUuid}
          saving={labResults.isSaving}
          onCancel={() => setPending(null)}
          onSave={saveLabResult}
        />
      )}
      {pending?.kind === 'upload-imaging-result' && (
        <ImagingResultUploadDialog
          order={imaging.rows.find((row) => row.uuid === pending.uuid)}
          saving={uploader.isPending || imaging.isSaving}
          onCancel={() => setPending(null)}
          onSave={saveImagingResult}
        />
      )}
      {pending?.kind === 'upload-non-visit-result' && (
        <LabResultUploadDialog
          kind="order"
          orders={[]}
          labs={[]}
          initialOrderUuid={pending.uuid}
          saving={uploader.isPending || nonVisit.isSaving}
          onCancel={() => setPending(null)}
          onSave={saveNonVisitResult}
        />
      )}
      {pending?.kind === 'view-result' && (
        <DocumentPreviewDialog
          contentUrl={getPatientsDocumentsContentRetrieveUrl(patient.uuid, pending.row.uuid)}
          row={pending.row}
          onClose={() => setPending(null)}
          onDownload={() => downloadResult(pending.row)}
          downloading={downloading}
        />
      )}

      <ConfirmationPopUp
        open={pending?.kind === 'delete'}
        destructive
        title="Delete Order?"
        confirmLabel="Delete"
        message="Are you sure you want to delete this order? This action cannot be undone."
        onClose={() => setPending(null)}
        loading={lab.isSaving || imaging.isSaving || nonVisit.isSaving}
        onConfirm={removeRow}
      />
      {snackbar}
    </ModuleFrame>
  );
}
