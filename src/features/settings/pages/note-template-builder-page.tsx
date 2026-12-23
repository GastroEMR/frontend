import { useEffect, useState } from 'react';
import { Box, IconButton, Skeleton, Typography } from '@mui/material';
import ArrowBackIosNewIcon from '@mui/icons-material/ArrowBackIosNew';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ConfirmationPopUp, CustomButton, CustomInput, CustomSelect } from '../../../components/common';
import { useSnackbar } from '../../../hooks/use-snackbar';
import { describeApiError, fieldErrorsFrom } from '../../../lib/api-error';
import { msg } from '../../../lib/field-schemas';
import { palette } from '../../../theme/palette';
import PermissionGate from '../../auth/components/permission-gate';
import TemplatePreviewDialog from '../components/documents-components/template-preview-dialog';
import TemplateRowList, {
  ROW_DRAG_TYPE,
  type DropSpot,
} from '../components/documents-components/template-row-list';
import {
  allRows,
  edit as editRow,
  expand,
  flatten,
  insertAt,
  move as moveRow,
  place,
  remove as removeRow,
  rowDomId,
  rowErrors,
  type ListTarget,
  type PlacedRow,
} from '../components/documents-components/template-rows';
import TemplateSectionCatalog, {
  SECTION_DRAG_TYPE,
} from '../components/documents-components/template-section-catalog';
import {
  NOTE_TEMPLATE_KIND_PATHS,
  TEMPLATE_TYPE_OPTIONS,
} from '../constants/documents-constants/note-template-constants';
import { useNoteTemplate } from '../hooks/documents-hooks/documents-use-note-template';
import { useNoteTemplateMutations } from '../hooks/documents-hooks/documents-use-note-templates';
import { useTemplateFields } from '../hooks/documents-hooks/documents-use-template-fields';
import type { NoteTemplate, TemplateField, TemplateType } from '../types';

const ROOT: ListTarget = { kind: 'root' };

/**
 * The template builder: the field catalog on the left, the template being
 * assembled on the right.
 *
 * Order is the whole record — a note prints its sections top to bottom — so
 * every way of changing it is offered: drag from the catalog, drag a row (into
 * a group or a column too), or the arrows. The arrows are not redundant with
 * drag; they are the only path that works from a keyboard. The "+" on a row
 * opens its properties, as gGastro's does.
 */
export default function NoteTemplateBuilderPage() {
  const { templateId } = useParams<{ templateId: string }>();
  const catalog = useTemplateFields();
  const { template, isLoading } = useNoteTemplate(templateId);

  if (isLoading || catalog.isLoading) {
    return (
      <Box sx={{ px: { xs: 1, sm: 2 }, py: { xs: 1, sm: 2 } }}>
        <Skeleton variant="rounded" height={40} sx={{ mb: 1.5, maxWidth: 480 }} />
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '320px 1fr' }, gap: 1.5 }}>
          <Skeleton variant="rounded" height={480} />
          <Skeleton variant="rounded" height={480} />
        </Box>
      </Box>
    );
  }

  // Keyed by the record so a different template remounts with fresh state.
  return <Builder key={template?.id ?? 'new'} template={template} catalog={catalog} />;
}

function Builder({
  template,
  catalog,
}: {
  template: NoteTemplate | null;
  catalog: ReturnType<typeof useTemplateFields>;
}) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { showError, snackbar } = useSnackbar();
  const mutations = useNoteTemplateMutations();
  const readOnly = searchParams.get('mode') === 'view';

  const [name, setName] = useState(template?.name ?? '');
  const [type, setType] = useState<TemplateType>(template?.type ?? 'visit');
  const [nameError, setNameError] = useState<string | null>(null);
  const [rows, setRows] = useState<PlacedRow[]>(() => expand(template?.sections ?? [], catalog.fieldByKey));
  // What was opened, in the shape a save sends: anything else is an unsaved change.
  const snapshot = () => JSON.stringify({ name: name.trim(), type, sections: flatten(rows) });
  const [opened] = useState(snapshot);
  const [isLeaving, setIsLeaving] = useState(false);
  const backToList = () => navigate(NOTE_TEMPLATE_KIND_PATHS['visit-note']);
  const leave = () => (!readOnly && snapshot() !== opened ? setIsLeaving(true) : backToList());
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  /** Where a drag is currently over, so the drop target is visible. */
  const [dropSpot, setDropSpot] = useState<DropSpot | null>(null);
  /** The last save's error per row; a row's mark clears as soon as it is edited. */
  const [errors, setErrors] = useState<Record<string, string>>({});
  /** The row a failed save points at — an object, so the same row twice still scrolls. */
  const [scrollTo, setScrollTo] = useState<{ id: string } | null>(null);
  // After paint: the row has just been opened, so its properties are part of what scrolls into view.
  useEffect(() => {
    if (scrollTo) document.getElementById(rowDomId(scrollTo.id))?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [scrollTo]);

  const every = allRows(rows);

  /** Mark the rows in `found`, open them and scroll to the first; false when there is nothing to mark. */
  const flag = (found: Record<string, string>) => {
    setErrors(found);
    const first = every.find((row) => found[row.instanceId]);
    if (!first) return false;
    setExpanded((current) => new Set([...current, ...Object.keys(found)]));
    setScrollTo({ id: first.instanceId });
    return true;
  };
  const usedKeys = new Set(every.map((row) => row.field.key));

  const insert = (field: TemplateField, target: ListTarget, index: number) => {
    setRows((current) => insertAt(current, target, index, place(field)));
  };

  const handlers = {
    readOnly,
    expanded,
    dropSpot,
    errors,
    onToggle: (id: string) =>
      setExpanded((current) => {
        const next = new Set(current);
        if (!next.delete(id)) next.add(id);
        return next;
      }),
    onEdit: (id: string, patch: Partial<Pick<PlacedRow, 'title' | 'value' | 'props'>>) => {
      setRows((current) => editRow(current, id, patch));
      if (errors[id]) {
        setErrors((current) => {
          const next = { ...current };
          delete next[id];
          return next;
        });
      }
    },
    onRemove: (id: string) => setRows((current) => removeRow(current, id)),
    onMove: (id: string, target: ListTarget, index: number) => setRows((current) => moveRow(current, id, target, index)),
    onDragOver: (event: React.DragEvent, spot: DropSpot) => {
      event.preventDefault();
      event.stopPropagation();
      setDropSpot(spot);
    },
    onDragLeave: () => setDropSpot(null),
    /**
     * One drop handler for both sources: a catalog row carries a field key and
     * is inserted, a template row carries its id and is moved.
     */
    onDrop: (event: React.DragEvent, spot: DropSpot) => {
      event.preventDefault();
      event.stopPropagation();
      setDropSpot(null);
      const key = event.dataTransfer.getData(SECTION_DRAG_TYPE);
      if (key) {
        const field = catalog.fieldByKey.get(key);
        if (field) insert(field, spot.target, spot.index);
        return;
      }
      const id = event.dataTransfer.getData(ROW_DRAG_TYPE);
      if (id) handlers.onMove(id, spot.target, spot.index);
    },
  };

  /** The name's error, with the caret in the box — focus scrolls it into view too. */
  const flagName = (message: string) => {
    setNameError(message);
    document.querySelector<HTMLInputElement>('input[name="template-name"]')?.focus();
  };

  const save = async () => {
    if (!name.trim()) {
      flagName(msg.required('Template Name'));
      return;
    }
    const sections = flatten(rows);
    // Same rule as the API: layout rows and Text/List headings alone hold nothing to fill in.
    const framing = ['layout', 'static'];
    if (!sections.some((row) => !framing.includes(catalog.fieldByKey.get(row.field)?.inputKind ?? 'layout'))) {
      showError('Add at least one field to the template.');
      return;
    }
    // Same rule as the API: a drop-down with no catalog list (Custom Drop-down) needs its options.
    if (flag(rowErrors(rows))) {
      showError('Enter at least one option for each Custom Drop-down.');
      return;
    }
    const draft = {
      name: name.trim(),
      type,
      isActive: template?.isActive ?? true,
      sections,
    };
    try {
      if (template) await mutations.update(template.id, draft);
      else await mutations.create(draft);
      navigate(NOTE_TEMPLATE_KIND_PATHS['visit-note'], {
        state: { flash: template ? 'Template updated.' : 'Template saved.' },
      });
    } catch (error) {
      const fieldErrors = fieldErrorsFrom(error);
      if (fieldErrors.name) flagName(fieldErrors.name);
      else if (flag(rowErrors(rows, (error as { body?: unknown } | null)?.body))) showError('Fix the highlighted section before saving.');
      else showError(describeApiError(error, 'Could not save the template.'));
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
      {/* Top-aligned, so the name's error line grows the box downward without
          dragging the type select and the buttons out of line. */}
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 1.5,
          flexShrink: 0,
        }}
      >
        {/* `contents` on a phone: back, name and type join the outer row so the
            type select can share its line with Preview / Edit instead of
            leaving the buttons a row of their own. */}
        <Box
          sx={{
            display: { xs: 'contents', sm: 'flex' },
            flexWrap: 'wrap',
            alignItems: 'flex-start',
            gap: 1,
            minWidth: 0,
          }}
        >
          <IconButton
            aria-label="Back to templates"
            onClick={leave}
            sx={{ color: palette.text.primary, p: 0.75, mt: 0.5, flexShrink: 0 }}
          >
            <ArrowBackIosNewIcon sx={{ fontSize: 14 }} />
          </IconButton>

          {/* The name is the page's title *and* its field — a template is named
              as it is built, not in a dialog before it exists. */}
          <Box sx={{ width: { xs: '100%', sm: 300 } }}>
            <CustomInput
              name="template-name"
              placeholder="Untitled template"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setNameError(null);
              }}
              hasError={nameError !== null}
              errorMessage={nameError ?? undefined}
              disableField={readOnly}
              bgWhite
            />
          </Box>

          {/* On a phone it takes whatever the buttons leave, so a long "Save
              template" still fits beside it. */}
          <Box sx={{ width: { xs: 'auto', sm: 160 }, flex: { xs: '1 1 100px', sm: 'none' }, minWidth: 0 }}>
            <CustomSelect
              name="template-type"
              placeholder="Select"
              ariaLabel="Type"
              value={type}
              items={TEMPLATE_TYPE_OPTIONS}
              onChange={(event) => setType(event.target.value as TemplateType)}
              enableDeselect={false}
              isDisabled={readOnly}
              bgWhite
            />
          </Box>
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0 }}>
          <CustomButton
            variant="outline"
            icon={<VisibilityOutlinedIcon sx={{ fontSize: 16 }} />}
            onClick={() => setIsPreviewOpen(true)}
          >
            Preview
          </CustomButton>
          <PermissionGate permission="settings.edit_note_template">
            {readOnly ? (
              <CustomButton onClick={() => navigate(`${NOTE_TEMPLATE_KIND_PATHS['visit-note']}/${template?.id}`)}>
                Edit
              </CustomButton>
            ) : (
              <CustomButton onClick={save} loading={mutations.isPending}>
                Save template
              </CustomButton>
            )}
          </PermissionGate>
        </Box>
      </Box>

      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          mt: 1.5,
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: readOnly ? '1fr' : '320px minmax(0, 1fr)' },
          gap: 1.5,
        }}
      >
        {!readOnly && (
          <TemplateSectionCatalog
            groups={catalog.groups}
            isLoading={catalog.isLoading}
            usedKeys={usedKeys}
            onAdd={(field) => insert(field, ROOT, rows.length)}
          />
        )}

        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            minHeight: 0,
            p: 1.5,
            borderRadius: '12px',
            border: `1px solid ${palette.neutral['10']}`,
            backgroundColor: palette.background.default,
          }}
        >
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexShrink: 0,
              pb: 1,
            }}
          >
            <Typography sx={{ fontSize: 15, fontWeight: 600, color: palette.text.primary }}>
              Template
            </Typography>
            <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>
              {every.length === 0 ? 'Empty' : `${every.length} section${every.length === 1 ? '' : 's'}`}
            </Typography>
          </Box>

          <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', pr: 0.5 }}>
            <TemplateRowList rows={rows} target={ROOT} handlers={handlers} />
          </Box>
        </Box>
      </Box>

      <TemplatePreviewDialog
        open={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        templateName={name}
        rows={flatten(rows)}
        fieldByKey={catalog.fieldByKey}
      />

      <ConfirmationPopUp
        open={isLeaving}
        title="Discard unsaved changes?"
        message="You have unsaved changes to this template. If you leave now, they will be lost."
        confirmLabel="Discard"
        cancelLabel="Stay"
        destructive
        onClose={() => setIsLeaving(false)}
        onConfirm={backToList}
      />
      {snackbar}
    </Box>
  );
}
