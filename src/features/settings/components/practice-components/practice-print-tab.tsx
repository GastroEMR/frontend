import { useState } from 'react';
import { Box } from '@mui/material';
import {
  ConfirmationPopUp,
  CustomSelect,
} from '../../../../components/common';
import { useSnackbar } from '../../../../hooks/use-snackbar';
import { describeApiError } from '../../../../lib/api-error';
import {
  PRINT_FILTER_OPTIONS,
  PRINT_SORT_OPTIONS,
} from '../../constants/practice-constants/print-constants';
import {
  EMPTY_PRINT_FILTERS,
  usePrintConfigurations,
  type PrintFilters,
} from '../../hooks/practice-hooks/practice-use-print-configs';
import type {
  FooterFieldKey,
  PaperMargin,
  PaperOrientation,
  PaperSize,
  PracticeFieldKey,
  PrintAlignment,
  PrintConfiguration,
  PrintLayout,
} from '../../types';
import PracticePrintTable from './practice-print-table';
import PrintConfigDrawer from './print-config-drawer';
import { parseInches } from './print-config-schema';
import PrintPreviewDialog from './print-preview-dialog';

export interface PracticePrintTabProps {
  /** Search text, owned by the page so one search box can serve every tab. */
  query: string;
  /** Whether the page's Add button has opened the drawer. */
  isCreateOpen: boolean;
  onCloseCreate: () => void;
}

/**
 * The Print Configuration tab: every letterhead the practice prints under.
 *
 * The two selects sit here rather than in the page toolbar because they are
 * specific to this list — a layout filter means nothing on the other four tabs.
 */
export default function PracticePrintTab({
  query,
  isCreateOpen,
  onCloseCreate,
}: PracticePrintTabProps) {
  const [filters, setFilters] = useState<PrintFilters>(EMPTY_PRINT_FILTERS);
  const [editing, setEditing] = useState<PrintConfiguration | null>(null);
  const [previewing, setPreviewing] = useState<PrintConfiguration | null>(null);
  const [deleting, setDeleting] = useState<PrintConfiguration | null>(null);
  const { showSuccess, showError, snackbar } = useSnackbar();

  const {
    visibleRows,
    matchedRows,
    page,
    totalPages,
    rowsPerPage,
    isLoading,
    handlePageChange,
    handleRowsPerPageChange,
    handleDelete,
    handleDuplicate,
    handleSetDefault,
    handleSave,
    isBusy,
  } = usePrintConfigurations(query, filters);

  const isDrawerOpen = isCreateOpen || editing !== null;

  const closeDrawer = () => {
    setEditing(null);
    onCloseCreate();
  };

  /** Runs a write, and says what went wrong instead of failing silently. */
  const run = async (action: Promise<unknown>, success: string, fallback: string) => {
    try {
      await action;
      showSuccess(success);
    } catch (error) {
      showError(describeApiError(error, fallback));
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      {/* This list's own controls — a layout filter is meaningless elsewhere. */}
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 1.5,
          mb: 1.5,
          flexShrink: 0,
        }}
      >
        {/* The two selects sit at the right edge, and share one row on a phone
            rather than stacking — they are one decision read together. */}
        <Box sx={{ width: { xs: 'calc(50% - 6px)', sm: 150 }, ml: { xs: 0, sm: 'auto' } }}>
          <CustomSelect
            name="print-layout-filter"
            enableDeselect={false}
            placeholder="Select"
            value={filters.layout}
            items={PRINT_FILTER_OPTIONS}
            onChange={(event) =>
              setFilters((current) => ({ ...current, layout: event.target.value }))
            }
            bgWhite
            fontSize="14px"
          />
        </Box>

        <Box sx={{ width: { xs: 'calc(50% - 6px)', sm: 150 } }}>
          <CustomSelect
            name="print-sort"
            enableDeselect={false}
            placeholder="Select"
            value={filters.sort}
            items={PRINT_SORT_OPTIONS}
            onChange={(event) =>
              setFilters((current) => ({ ...current, sort: event.target.value }))
            }
            bgWhite
            fontSize="14px"
          />
        </Box>
      </Box>

      <Box sx={{ flex: 1, minHeight: 0 }}>
        <PracticePrintTable
          filtered={filters.layout !== 'all'}
          rows={visibleRows}
          page={page}
          totalPages={totalPages}
          matchedRows={matchedRows}
          rowsPerPage={rowsPerPage}
          query={query}
          onPageChange={handlePageChange}
          onRowsPerPageChange={handleRowsPerPageChange}
          onPreview={setPreviewing}
          onEdit={setEditing}
          loading={isLoading}
          onDuplicate={(config) =>
            run(
              handleDuplicate(config),
              `${config.name} duplicated.`,
              `${config.name} could not be duplicated.`,
            )
          }
          onSetDefault={(config) =>
            run(
              handleSetDefault(config.id),
              `${config.name} is now the default header.`,
              `${config.name} could not be made the default.`,
            )
          }
          onDelete={setDeleting}
          isBusy={isBusy}
        />
      </Box>

      {/*
        Keyed by the record so opening a different configuration remounts the
        form with fresh defaults; keyed by `isCreateOpen` too, so a second
        "Add" after the first one saved is its own fresh mount rather than the
        same "new" key as the still-mounted, now-submitted form from before.
        `CustomDrawer` keeps its children mounted, so without either half of
        this the previous values would still be in the fields.
      */}
      <PrintConfigDrawer
        key={editing?.id ?? String(isCreateOpen)}
        open={isDrawerOpen}
        onClose={closeDrawer}
        editing={editing}
        onPreview={setPreviewing}
        onSave={async (values) => {
          /* Awaited and rethrowing: the drawer stays open on a rejection and
             puts the server's message under the field that caused it. Closing
             on a save the server refused is how an edit is silently lost. */
          await handleSave(
            {
              name: values.name.trim(),
              description: values.description.trim(),
              headerText: values.headerText,
              textStyle: {
                isBold: values.isBold,
                isItalic: values.isItalic,
                isUnderlined: values.isUnderlined,
                size: values.textSize,
              },
              layout: values.layout as PrintLayout,
              logoAlignment: values.logoAlignment as PrintAlignment,
              textAlignment: values.textAlignment as PrintAlignment,
              logoUrl: values.logoUrl,
              practiceFields: values.practiceFields as PracticeFieldKey[],
              footerFields: values.footerFields as FooterFieldKey[],
              paperSize: values.paperSize as PaperSize,
              orientation: values.orientation as PaperOrientation,
              margin: values.margin as PaperMargin,
              // The schema has already rejected anything unparseable, so these
              // are measurements by the time they get here.
              headerHeight: parseInches(values.headerHeight),
              footerHeight: parseInches(values.footerHeight),
              isDefault: values.isDefault,
            },
            editing?.id ?? null,
          );

          showSuccess(editing ? `${values.name} updated.` : `${values.name} created.`);
        }}
      />

      <PrintPreviewDialog config={previewing} onClose={() => setPreviewing(null)} />

      <ConfirmationPopUp
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        loading={isBusy}
        onConfirm={() => {
          if (deleting) {
            run(
              handleDelete(deleting.id),
              `${deleting.name} deleted.`,
              // The one the server refuses outright: a document naming no
              // configuration would have nothing to print under.
              `${deleting.name} could not be deleted.`,
            );
          }
          setDeleting(null);
        }}
        confirmLabel="Delete"
        destructive
        title="Delete Print Configuration?"
        message="Are you sure you want to delete this print configuration? Documents already printed under it are unaffected."
      />

      {snackbar}
    </Box>
  );
}
