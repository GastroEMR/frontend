import { useEffect, useState } from 'react';
import { Box, IconButton } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import ArrowBackIosNewIcon from '@mui/icons-material/ArrowBackIosNew';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ConfirmationPopUp,
  CustomButton,
  CustomSearchFilter,
  EdgeScroller,
  PillTabs,
} from '../../../components/common';
import { useSnackbar } from '../../../hooks/use-snackbar';
import { palette } from '../../../theme/palette';
import PermissionGate from '../../auth/components/permission-gate';
import MacroDrawer from '../components/documents-components/macro-drawer';
import MacrosTable from '../components/documents-components/macros-table';
import NoteTemplatesTable from '../components/documents-components/note-templates-table';
import { describeApiError } from '../../../lib/api-error';
import {
  NOTE_TEMPLATE_KIND_LABELS,
  NOTE_TEMPLATE_KIND_PATHS,
} from '../constants/documents-constants/note-template-constants';
import { useMacros } from '../hooks/documents-hooks/documents-use-macros';
import {
  useNoteTemplateMutations,
  useNoteTemplates,
} from '../hooks/documents-hooks/documents-use-note-templates';
import type { Macro, NoteTemplate, NoteTemplateKind } from '../types';

const TABS: { value: NoteTemplateKind; label: string }[] = [
  { value: 'visit-note', label: NOTE_TEMPLATE_KIND_LABELS['visit-note'] },
  { value: 'macro', label: NOTE_TEMPLATE_KIND_LABELS.macro },
];

/** What the delete confirmation is holding, whichever list it came from. */
type Deleting = { id: string; label: string; kind: NoteTemplateKind } | null;
/** A template about to be switched off — confirmed first, since "New Visit Note" stops offering it. */
type Deactivating = NoteTemplate | null;

/**
 * Documents → Note Templates, and its Macros tab.
 *
 * One page for two lists that share a toolbar and differ in everything else: a
 * template is a structure built in its own screen, a macro is a paragraph
 * written in a drawer. The tab is the route, so a bookmarked Macros tab opens on
 * Macros.
 */
export default function NoteTemplatesPage() {
  const navigate = useNavigate();
  const { pathname, state } = useLocation();
  const { showSuccess, showError, snackbar } = useSnackbar();

  // The builder saves and comes back here; its toast shows on arrival.
  const flash = (state as { flash?: string } | null)?.flash;
  useEffect(() => {
    if (flash) {
      showSuccess(flash);
      navigate(pathname, { replace: true, state: null });
    }
  }, [flash, navigate, pathname, showSuccess]);

  const kind: NoteTemplateKind = pathname.startsWith(NOTE_TEMPLATE_KIND_PATHS.macro)
    ? 'macro'
    : 'visit-note';
  const isMacros = kind === 'macro';

  const [query, setQuery] = useState('');
  const [deleting, setDeleting] = useState<Deleting>(null);
  const [deactivating, setDeactivating] = useState<Deactivating>(null);
  const [openMacro, setOpenMacro] = useState<{ macro: Macro; mode: 'view' | 'edit' } | null>(null);
  const [isCreatingMacro, setIsCreatingMacro] = useState(false);
  // Bumped on every opening, so it remounts blank (KAN-2088): the drawer stays mounted while closed.
  const [macroDrawerRun, setMacroDrawerRun] = useState(0);

  // Both lists are hooked unconditionally — one is rendered. Each is a server
  // query that debounces its own search; the unused one is a cached page.
  const templates = useNoteTemplates(query);
  const templateMutations = useNoteTemplateMutations();
  const macros = useMacros(query);

  const setActive = async (row: NoteTemplate, isActive: boolean) => {
    try {
      await templateMutations.setActive(row.id, isActive);
      showSuccess(`"${row.name}" marked ${isActive ? 'active' : 'inactive'}.`);
    } catch (error) {
      showError(describeApiError(error, 'Could not update the template.'));
    }
    setDeactivating(null);
  };

  const openTemplate = (templateId: string, mode?: 'view') =>
    navigate(`${NOTE_TEMPLATE_KIND_PATHS['visit-note']}/${templateId}${mode ? `?mode=${mode}` : ''}`);

  const isMacroDrawerOpen = isCreatingMacro || openMacro !== null;

  const closeMacroDrawer = () => {
    setOpenMacro(null);
    setIsCreatingMacro(false);
  };
  const openMacroDrawer = (next: { macro: Macro; mode: 'view' | 'edit' } | null) => {
    setMacroDrawerRun((run) => run + 1);
    if (next) setOpenMacro(next);
    else setIsCreatingMacro(true);
  };

  /* Every *other* macro's title on this page, so editing one does not trip the
   * duplicate check over its own. The API's `Macro Name already exists.` is the
   * real guard — this only catches the common case before a round trip. */
  const otherMacroTitles = macros.visibleRows
    .filter((row) => row.id !== openMacro?.macro.id)
    .map((row) => row.title);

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
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1.5,
          flexShrink: 0,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
          <IconButton
            aria-label="Back to settings"
            onClick={() => navigate('/settings')}
            sx={{ color: palette.text.primary, p: 0.75, flexShrink: 0 }}
          >
            <ArrowBackIosNewIcon sx={{ fontSize: 14 }} />
          </IconButton>

          {/* The tab strip scrolls rather than clips once the toolbar runs out
              of room — the house pattern, as on every other settings page. */}
          <EdgeScroller
            sx={{ flex: '1 1 auto', minWidth: 0 }}
            contentSx={{ display: 'flex' }}
            fadeColor={palette.neutral['05']}
            aria-label="Template kind"
          >
            <PillTabs
              value={kind}
              options={TABS}
              onChange={(next: NoteTemplateKind) => navigate(NOTE_TEMPLATE_KIND_PATHS[next])}
              ariaLabel="Template kind"
              variant="segmented"
            />
          </EdgeScroller>
        </Box>

        {/* A full row on a phone, where the button wraps under the search — kept right there. */}
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: 1,
            minWidth: 0,
            flex: { xs: '1 1 100%', sm: '0 1 auto' },
          }}
        >
          {/* Keyed by the tab: `CustomSearchFilter` holds its own text, so
              switching lists would otherwise leave a stale word in the box. */}
          <CustomSearchFilter
            key={kind}
            textData={{ placeholder: isMacros ? 'Search by macro name...' : 'Search by template name...' }}
            hasStartSearchIcon
            onSearch={setQuery}
            // Its own row on a phone; the default 13rem from sm up.
            width={{ xs: '100%', sm: '13rem' }}
          />

          <PermissionGate permission={isMacros ? 'settings.manage_macros' : 'settings.edit_note_template'}>
            <CustomButton
              icon={<AddIcon sx={{ fontSize: 18 }} />}
              onClick={() => (isMacros ? openMacroDrawer(null) : openTemplate('new'))}
            >
              {isMacros ? 'Create New Macro' : 'Create New Template'}
            </CustomButton>
          </PermissionGate>
        </Box>
      </Box>

      <Box sx={{ flex: 1, minHeight: 0, mt: 1.5 }}>
        {isMacros ? (
          <MacrosTable
            rows={macros.visibleRows}
            loading={macros.isLoading}
            page={macros.page}
            totalPages={macros.totalPages}
            totalRows={macros.totalRows}
            rowsPerPage={macros.rowsPerPage}
            query={query}
            directionFor={macros.directionFor}
            onToggleSort={macros.handleToggleSort}
            onPageChange={macros.handlePageChange}
            onRowsPerPageChange={macros.handleRowsPerPageChange}
            onOpen={(row) => openMacroDrawer({ macro: row, mode: 'view' })}
            onEdit={(row) => openMacroDrawer({ macro: row, mode: 'edit' })}
            onDelete={(row) => setDeleting({ id: row.id, label: row.title, kind: 'macro' })}
          />
        ) : (
          <NoteTemplatesTable
            rows={templates.visibleRows}
            loading={templates.isLoading}
            page={templates.page}
            totalPages={templates.totalPages}
            totalRows={templates.totalRows}
            rowsPerPage={templates.rowsPerPage}
            query={query}
            directionFor={templates.directionFor}
            onToggleSort={templates.handleToggleSort}
            onPageChange={templates.handlePageChange}
            onRowsPerPageChange={templates.handleRowsPerPageChange}
            onOpen={(row: NoteTemplate) => openTemplate(row.id)}
            onView={(row: NoteTemplate) => openTemplate(row.id, 'view')}
            onDuplicate={async (row: NoteTemplate) => {
              try {
                await templateMutations.duplicate(row);
                showSuccess(`Copied "${row.name}".`);
              } catch (error) {
                showError(describeApiError(error, 'Could not copy the template.'));
              }
            }}
            onToggleActive={(row: NoteTemplate) => {
              if (row.isActive) setDeactivating(row);
              else void setActive(row, true);
            }}
            onDelete={(row: NoteTemplate) =>
              setDeleting({ id: row.id, label: row.name, kind: 'visit-note' })
            }
          />
        )}
      </Box>

      {/* Keyed by the record, the side it opens on and the opening, so every opening —
          a new macro after Cancel included — starts from fresh defaults. */}
      <MacroDrawer
        key={`${openMacro ? `${openMacro.macro.id}-${openMacro.mode}` : 'new'}-${macroDrawerRun}`}
        open={isMacroDrawerOpen}
        onClose={closeMacroDrawer}
        editing={openMacro?.macro ?? null}
        mode={openMacro?.mode ?? 'edit'}
        existingTitles={otherMacroTitles}
        saving={macros.isSaving}
        onSubmit={async (draft) => {
          showSuccess(await macros.handleSubmit(draft, openMacro?.macro.id ?? null));
        }}
      />

      <ConfirmationPopUp
        open={deactivating !== null}
        onClose={() => setDeactivating(null)}
        onConfirm={() => deactivating && setActive(deactivating, false)}
        loading={templateMutations.isPending}
        confirmLabel="Mark Inactive"
        title="Mark Template Inactive?"
        message={`"${deactivating?.name ?? ''}" will no longer be offered for new visit notes. Notes already written from it are not affected.`}
      />

      <ConfirmationPopUp
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (deleting) {
            try {
              if (deleting.kind === 'macro') showSuccess(await macros.handleDelete(deleting.id));
              else {
                await templateMutations.remove(deleting.id);
                showSuccess(`Deleted "${deleting.label}".`);
              }
            } catch (error) {
              showError(describeApiError(error, `Could not delete the ${deleting.kind === 'macro' ? 'macro' : 'template'}.`));
            }
          }
          setDeleting(null);
        }}
        loading={templateMutations.isPending || macros.isSaving}
        destructive
        confirmLabel="Delete"
        title={`Delete ${deleting?.kind === 'macro' ? 'Macro' : 'Template'}?`}
        message={`Are you sure you want to delete this ${deleting?.kind === 'macro' ? 'macro' : 'template'}? Notes already written from it are not affected.`}
      />

      {snackbar}
    </Box>
  );
}
