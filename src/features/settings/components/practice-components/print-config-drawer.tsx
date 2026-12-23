import dayjs from '../../../../lib/dayjs';
import { useState } from 'react';
import { Box, Divider, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import FormatAlignCenterIcon from '@mui/icons-material/FormatAlignCenter';
import FormatAlignLeftIcon from '@mui/icons-material/FormatAlignLeft';
import FormatAlignRightIcon from '@mui/icons-material/FormatAlignRight';
import FormatBoldIcon from '@mui/icons-material/FormatBold';
import FormatItalicIcon from '@mui/icons-material/FormatItalic';
import FormatUnderlinedIcon from '@mui/icons-material/FormatUnderlined';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch } from 'react-hook-form';
import {
  CustomButton,
  CustomCheckbox,
  CustomDrawer,
  CustomLabel,
  CustomRadio,
  CustomSelect,
  SignatureUpload,
} from '../../../../components/common';
import { RHFInput, RHFSelect, RHFTextArea } from '../../../../components/common/rhf-wrappers';
import { describeApiError } from '../../../../lib/api-error';
import { applyServerFieldErrors } from '../../../../lib/form-errors';
import { readPendingImage } from '../../../../lib/pending-image';
import { getSettingsPracticePrintConfigurationsLogoRetrieveUrl } from '../../../../sdk/settings-practice-print-configurations';
import { palette } from '../../../../theme/palette';
import {
  ALIGNMENT_OPTIONS,
  MARGIN_OPTIONS,
  MAX_HEADER_LINES,
  ORIENTATION_OPTIONS,
  PAPER_SIZE_OPTIONS,
  PRINT_LAYOUT_OPTIONS,
  PRINT_NAME_MAX_LENGTH,
  TEXT_SIZE_OPTIONS,
} from '../../constants/practice-constants/print-constants';
import { SAMPLE_DOCUMENTS } from '../../data/practice-data/practice-print-mock-data';
import PrintSheetPreview from './print-sheet-preview';
import {
  buildPrintConfigSchema,
  countHeaderLines,
  parseInches,
  type PrintConfigFormValues,
} from './print-config-schema';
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

export interface PrintConfigDrawerProps {
  open: boolean;
  onClose: () => void;
  /** The configuration being edited. Absent means creating a new one. */
  editing: PrintConfiguration | null;
  /** Rejects when the server refuses the save; the drawer stays open on one. */
  onSave: (values: PrintConfigFormValues) => Promise<void>;
  /** Opens the full-page preview on the values currently in the form. */
  onPreview: (config: PrintConfiguration) => void;
}

/** A row of radios, which is what the design uses for these three-way choices. */
function RadioRow({
  options,
  value,
  onChange,
  name,
}: {
  options: { value: string; label: string }[];
  value: string;
  onChange: (next: string) => void;
  name: string;
}) {
  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
      {options.map((option) => (
        <CustomRadio
          key={option.value}
          name={name}
          label={option.label}
          value={option.value}
          checked={value === option.value}
          onChange={() => onChange(option.value)}
        />
      ))}
    </Box>
  );
}

/**
 * The unit, inside the box rather than in the label.
 *
 * "1.4" on its own is ambiguous between inches and centimetres, and a label
 * reading "Header height (in)" puts the unit furthest from the number it
 * qualifies.
 */
const FieldUnit = () => (
  <Typography sx={{ fontSize: 13, pr: 0.5, color: palette.text.secondary }}>in</Typography>
);

/**
 * Create and edit form for one print configuration.
 *
 * Two columns: the settings on the left, a live preview on the right. A
 * letterhead is judged by looking at it, so every control here has to move
 * something visible immediately — the preview is not a nicety, it is the only
 * way to tell "Narrow" from "Normal" without printing a page.
 */
export default function PrintConfigDrawer({
  open,
  onClose,
  editing,
  onSave,
  onPreview,
}: PrintConfigDrawerProps) {
  const [sampleId, setSampleId] = useState(SAMPLE_DOCUMENTS[0].id);

  /* A rejection with nowhere to land — a rule about the record rather than
   * about one field, or a 500. Shown by the buttons, because silently dropping
   * it is how a refused save looks like it worked. */
  const [saveError, setSaveError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    setError,
    setValue,
    reset,
    trigger,
    clearErrors,
    formState: { isSubmitting, isSubmitted },
  } = useForm<PrintConfigFormValues>({
    /*
     * No names to check against. Uniqueness spans every page, so the client
     * could only ever compare the fifteen it holds — a check that passes for
     * the other several hundred reads as a guarantee and is not one. The server
     * owns it and its 400 lands under the name field, below.
     */
    resolver: zodResolver(buildPrintConfigSchema([])),
    defaultValues: {
      name: editing?.name ?? '',
      description: editing?.description ?? '',
      headerText: editing?.headerText ?? '',
      isBold: editing?.textStyle.isBold ?? false,
      isItalic: editing?.textStyle.isItalic ?? false,
      isUnderlined: editing?.textStyle.isUnderlined ?? false,
      textSize: editing?.textStyle.size ?? 'normal',
      layout: editing?.layout ?? 'logo_text',
      logoAlignment: editing?.logoAlignment ?? 'left',
      textAlignment: editing?.textAlignment ?? 'left',
      logoUrl: editing?.logoUrl ?? '',
      practiceFields: editing?.practiceFields ?? [],
      footerFields: editing?.footerFields ?? [],
      paperSize: editing?.paperSize ?? 'letter',
      orientation: editing?.orientation ?? 'portrait',
      margin: editing?.margin ?? 'normal',
      headerHeight: String(editing?.headerHeight ?? 1.4),
      footerHeight: String(editing?.footerHeight ?? 0.6),
      isDefault: editing?.isDefault ?? false,
    },
    mode: 'onTouched',
  });

  /* Everything the preview needs. Watched as a group so the sheet redraws on
   * any change rather than only on the fields that happen to be subscribed. */
  const values = useWatch({ control }) as PrintConfigFormValues;

  /** The form's current values, shaped as a configuration for the renderer. */
  const asConfig: PrintConfiguration = {
    id: editing?.id ?? 'draft',
    name: values.name ?? '',
    description: values.description ?? '',
    headerText: values.headerText ?? '',
    textStyle: {
      isBold: values.isBold ?? false,
      isItalic: values.isItalic ?? false,
      isUnderlined: values.isUnderlined ?? false,
      size: values.textSize ?? 'normal',
    },
    layout: (values.layout ?? 'logo_text') as PrintLayout,
    logoAlignment: (values.logoAlignment ?? 'left') as PrintAlignment,
    textAlignment: (values.textAlignment ?? 'left') as PrintAlignment,
    logoUrl: values.logoUrl ?? '',
    practiceFields: (values.practiceFields ?? []) as PracticeFieldKey[],
    footerFields: (values.footerFields ?? []) as FooterFieldKey[],
    paperSize: (values.paperSize ?? 'letter') as PaperSize,
    orientation: (values.orientation ?? 'portrait') as PaperOrientation,
    margin: (values.margin ?? 'normal') as PaperMargin,
    // Falls back while the field is mid-edit — an empty box should leave the
    // preview standing, not collapse the band to nothing on every keystroke.
    headerHeight: parseInches(values.headerHeight ?? '') || 1.4,
    footerHeight: parseInches(values.footerHeight ?? '') || 0.6,
    isDefault: values.isDefault ?? false,
    versions: editing?.versions ?? 1,
    createdBy: editing?.createdBy ?? 'Amara Mensah',
    updatedAt: editing?.updatedAt ?? dayjs().format('YYYY-MM-DD'),
  };

  const usedLines = countHeaderLines(values.headerText ?? '');
  const sample = SAMPLE_DOCUMENTS.find((entry) => entry.id === sampleId) ?? SAMPLE_DOCUMENTS[0];

  const showsLogo = asConfig.layout !== 'text_only';
  const showsText = asConfig.layout !== 'logo_only';

  /* Closes straight away. `CustomDrawer` still guards the stray click — its
   * `closeOnBackdropClick` is off by default — so Cancel and the X are the only
   * ways out, and both are deliberate.
   *
   * Back to the defaults on the way out: the drawer stays mounted between opens
   * under the same `key`, so a cancelled draft — or the last saved one — would
   * otherwise still be in the boxes next time. */
  const requestClose = () => {
    reset();
    setSaveError(null);
    onClose();
  };

  /**
   * The API's field names onto this form's.
   *
   * The two are not the same shape — the API is snake_case, and its
   * `header_text` carries the "this layout needs something to print" rule that
   * belongs under the textarea rather than at the foot of the drawer.
   */
  const formFieldFor = (apiField: string): keyof PrintConfigFormValues | null => {
    const map: Record<string, keyof PrintConfigFormValues> = {
      name: 'name',
      description: 'description',
      header_text: 'headerText',
      layout: 'layout',
      logo_alignment: 'logoAlignment',
      text_alignment: 'textAlignment',
      logo_url: 'logoUrl',
      practice_fields: 'practiceFields',
      footer_fields: 'footerFields',
      paper_size: 'paperSize',
      orientation: 'orientation',
      margin: 'margin',
      header_height: 'headerHeight',
      footer_height: 'footerHeight',
      is_default: 'isDefault',
    };

    return map[apiField] ?? null;
  };

  const submit = handleSubmit(async (entered) => {
    setSaveError(null);

    try {
      /* The logo rides inside the record, like every other picture in the app:
         a `data:` URL on the way out, which the serializer's `InlineImageField`
         stores and replaces with the bucket URL. One request for the
         configuration and its picture. */
      await onSave({ ...entered, logoUrl: await readPendingImage(entered.logoUrl, { maxEdge: 512 }) });
      requestClose();
    } catch (error) {
      /* Stays open. The server owns rules this form cannot check — the name is
         unique across every page, not just the one loaded — so its rejection
         goes under the box that caused it. */
      if (!applyServerFieldErrors(error, setError, formFieldFor)) {
        setSaveError(describeApiError(error, 'That configuration could not be saved.'));
      }
    }
  });

  return (
    <CustomDrawer
      open={open}
      title={editing ? 'Edit Print Configuration' : 'New Print Configuration'}
      onClose={requestClose}
      // Wide, because the preview is half the screen and a narrow one would
      // show a letterhead too small to judge.
      //
      // `md` is 900px, so a fixed 940px there was wider than the viewport it
      // was meant to fit — `CustomDrawer` caps at `100vw`, which clipped the
      // right edge rather than scrolling to it. Viewport units until `lg`,
      // which is where a real two-column layout finally has the room.
      drawerWidth={{ xs: '100vw', sm: '96vw', md: '96vw', lg: '1080px' }}
    >
      <Box
        component="form"
        onSubmit={submit}
        noValidate
        sx={{
          display: 'flex',
          flexDirection: 'column',
          height: '100%',
          minHeight: 0,
          overflow: 'hidden',
        }}
      >
        <Box
          sx={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            display: 'grid',
            // Two columns only from `lg`. At `md` the split gave each side
            // ~450px, which is too narrow for the settings and too small to
            // judge a letterhead in — one column and a preview underneath
            // beats two of nothing.
            gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) minmax(0, 1fr)' },
            gap: 3,
            // Room for the focus ring, which is drawn outside the control's
            // box and would otherwise be shaved off by this scroll container.
            px: 0.5,
            mx: -0.5,
          }}
        >
          {/* ------------------------------------------- the settings */}
          <Box>
            <Typography sx={{ mb: 2, fontSize: 15, fontWeight: 600, color: palette.text.primary }}>
              Basic information
            </Typography>

            <Box sx={{ mb: 2 }}>
              <CustomLabel label="Header Name" isRequired />
              <RHFInput<PrintConfigFormValues>
                name="name"
                control={control}
                placeholder="e.g. GastroEMR Practice Header"
                maxLength={PRINT_NAME_MAX_LENGTH}
                autoComplete="off"
                bgWhite
              />
            </Box>

            <Box sx={{ mb: 3 }}>
              <CustomLabel label="Description" />
              <RHFInput<PrintConfigFormValues>
                name="description"
                control={control}
                placeholder="What this header is for (optional)"
                bgWhite
              />
            </Box>

            <Typography sx={{ mb: 2, fontSize: 15, fontWeight: 600, color: palette.text.primary }}>
              Header content
            </Typography>

            <Box sx={{ mb: 2 }}>
              {/* Mirrors the schema: text is what prints unless the layout is
                  logo-only or the ticked practice details supply it. */}
              <CustomLabel
                label="Header text"
                isRequired={asConfig.layout !== 'logo_only' && asConfig.practiceFields.length === 0}
              />

              {/*
                A formatting bar over the whole block rather than a rich-text
                editor. A letterhead is four lines of the practice's own name
                and address — per-word styling would be a feature nobody uses
                and a data model nobody can print reliably.
              */}
              <Box
                sx={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  columnGap: 1,
                  // The bar is ~320px of controls and wraps on a phone; without
                  // a row gap the two rows sit flush and read as one smudge.
                  rowGap: 0.75,
                  px: 1,
                  py: 0.75,
                  borderRadius: '8px 8px 0 0',
                  border: `1px solid ${palette.neutral['10']}`,
                  borderBottom: 'none',
                  backgroundColor: palette.neutral['05'],
                }}
              >
                <ToggleButtonGroup size="small" sx={{ height: 28 }}>
                  {(
                    [
                      ['isBold', <FormatBoldIcon key="b" sx={{ fontSize: 16 }} />, 'Bold'],
                      ['isItalic', <FormatItalicIcon key="i" sx={{ fontSize: 16 }} />, 'Italic'],
                      [
                        'isUnderlined',
                        <FormatUnderlinedIcon key="u" sx={{ fontSize: 16 }} />,
                        'Underline',
                      ],
                    ] as const
                  ).map(([field, icon, label]) => (
                    <ToggleButton
                      key={field}
                      value={field}
                      selected={Boolean(values[field])}
                      onChange={() => setValue(field, !values[field], { shouldDirty: true })}
                      aria-label={label}
                      sx={{ px: 1, border: `1px solid ${palette.neutral['10']}` }}
                    >
                      {icon}
                    </ToggleButton>
                  ))}
                </ToggleButtonGroup>

                {/*
                  The same setting as the "Text alignment" radios below, shown
                  twice because the design puts it in both places. Bound to one
                  field so the two can never disagree.
                */}
                <ToggleButtonGroup size="small" sx={{ height: 28 }}>
                  {(
                    [
                      ['left', <FormatAlignLeftIcon key="l" sx={{ fontSize: 16 }} />],
                      ['center', <FormatAlignCenterIcon key="c" sx={{ fontSize: 16 }} />],
                      ['right', <FormatAlignRightIcon key="r" sx={{ fontSize: 16 }} />],
                    ] as const
                  ).map(([align, icon]) => (
                    <ToggleButton
                      key={align}
                      value={align}
                      selected={values.textAlignment === align}
                      onChange={() => setValue('textAlignment', align, { shouldDirty: true })}
                      aria-label={`Align ${align}`}
                      sx={{ px: 1, border: `1px solid ${palette.neutral['10']}` }}
                    >
                      {icon}
                    </ToggleButton>
                  ))}
                </ToggleButtonGroup>

                <Box sx={{ width: { xs: '100%', sm: 110 } }}>
                  <CustomSelect
                    name="text-size"
                    placeholder="Select"
                    value={values.textSize ?? 'normal'}
                    items={TEXT_SIZE_OPTIONS}
                    onChange={(event) =>
                      setValue('textSize', event.target.value, { shouldDirty: true })
                    }
                    bgWhite
                    fontSize="13px"
                    height={28}
                  />
                </Box>
              </Box>

              <RHFTextArea<PrintConfigFormValues>
                name="headerText"
                control={control}
                placeholder="Type the header as you want it to print"
                minRow={4}
                maxRow={8}
                disableResize
              />

              {/* Counted rather than capped: a hard stop mid-paste loses the
                  rest of what somebody was pasting. */}
              <Typography
                sx={{
                  mt: 0.5,
                  fontSize: 12,
                  color:
                    usedLines > MAX_HEADER_LINES ? palette.negative.main : palette.text.secondary,
                }}
              >
                {usedLines} of {MAX_HEADER_LINES} lines used.
              </Typography>
            </Box>

            <Box sx={{ mb: 2 }}>
              <CustomLabel label="Layout" />
              <Controller
                name="layout"
                control={control}
                render={({ field }) => (
                  <RadioRow
                    name="layout"
                    options={PRINT_LAYOUT_OPTIONS}
                    value={field.value}
                    onChange={(value) => {
                      field.onChange(value);
                      // Layout decides whether text/logo are required — drop
                      // the stale verdict, re-judge once a save was tried.
                      clearErrors(['headerText', 'logoUrl']);
                      if (isSubmitted) void trigger(['headerText', 'logoUrl']);
                    }}
                  />
                )}
              />
            </Box>

            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
                gap: 2,
                mb: 2,
              }}
            >
              {/* Each alignment control disappears when its layout has nothing
                  to align — a greyed row nobody can use is still a row to read. */}
              {showsLogo && (
                <Box>
                  <CustomLabel label="Logo alignment" />
                  <Controller
                    name="logoAlignment"
                    control={control}
                    render={({ field }) => (
                      <RadioRow
                        name="logoAlignment"
                        options={ALIGNMENT_OPTIONS}
                        value={field.value}
                        onChange={field.onChange}
                      />
                    )}
                  />
                </Box>
              )}

              {showsText && (
                <Box>
                  <CustomLabel label="Text alignment" />
                  <Controller
                    name="textAlignment"
                    control={control}
                    render={({ field }) => (
                      <RadioRow
                        name="textAlignment"
                        options={ALIGNMENT_OPTIONS}
                        value={field.value}
                        onChange={field.onChange}
                      />
                    )}
                  />
                </Box>
              )}
            </Box>

            {showsLogo && (
              <Box sx={{ mb: 2 }}>
                <CustomLabel label="Practice logo" isRequired />
                <Controller
                  name="logoUrl"
                  control={control}
                  render={({ field, fieldState }) => (
                    <>
                      <SignatureUpload
                        value={field.value}
                        onChange={field.onChange}
                        path={editing ? getSettingsPracticePrintConfigurationsLogoRetrieveUrl(editing.id) : undefined}
                        emptyLabel="Upload the practice logo"
                        imageAlt="Practice logo"
                        canDraw={false}
                      />
                      {fieldState.error && (
                        <Typography sx={{ mt: 0.5, fontSize: 12, color: palette.negative.main }}>
                          {fieldState.error.message}
                        </Typography>
                      )}
                    </>
                  )}
                />
              </Box>
            )}

            <Divider sx={{ my: 2 }} />

            <Typography sx={{ mb: 2, fontSize: 15, fontWeight: 600, color: palette.text.primary }}>
              Print settings
            </Typography>

            {/* Two across, not three: "Letter (8.5 × 11 in)" and "Normal
                (0.75 in)" are the whole value of those labels, and a third
                column here truncated both to an ellipsis. */}
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
                gap: 2,
                mb: 2,
              }}
            >
              <Box>
                <CustomLabel label="Paper size" isRequired />
                <RHFSelect<PrintConfigFormValues> enableDeselect={false}
                  name="paperSize"
                  control={control}
                  placeholder="Select"
                  items={PAPER_SIZE_OPTIONS}
                  bgWhite
                  fontSize="14px"
                />
              </Box>
              <Box>
                <CustomLabel label="Orientation" isRequired />
                <RHFSelect<PrintConfigFormValues> enableDeselect={false}
                  name="orientation"
                  control={control}
                  placeholder="Select"
                  items={ORIENTATION_OPTIONS}
                  bgWhite
                  fontSize="14px"
                />
              </Box>
              <Box>
                <CustomLabel label="Margins" isRequired />
                <RHFSelect<PrintConfigFormValues> enableDeselect={false}
                  name="margin"
                  control={control}
                  placeholder="Select"
                  items={MARGIN_OPTIONS}
                  bgWhite
                  fontSize="14px"
                />
              </Box>
              <Box>
                <CustomLabel label="Header height" isRequired />
                <RHFInput<PrintConfigFormValues>
                  name="headerHeight"
                  control={control}
                  placeholder="1.4"
                  isDecimal
                  autoComplete="off"
                  bgWhite
                  InputProps={{ endAdornment: <FieldUnit /> }}
                />
              </Box>
              <Box>
                <CustomLabel label="Footer height" isRequired />
                <RHFInput<PrintConfigFormValues>
                  name="footerHeight"
                  control={control}
                  placeholder="0.6"
                  isDecimal
                  autoComplete="off"
                  bgWhite
                  InputProps={{ endAdornment: <FieldUnit /> }}
                />
              </Box>
            </Box>

            <Controller
              name="isDefault"
              control={control}
              render={({ field }) => (
                <CustomCheckbox
                  checked={field.value}
                  onChange={field.onChange}
                  label="Use as the default header"
                  supportingText="Applied to any document that does not name a configuration."
                />
              )}
            />
          </Box>

          {/* ------------------------------------------- the preview */}
          <Box
            sx={{
              p: 2,
              borderRadius: '10px',
              backgroundColor: palette.neutral['05'],
              alignSelf: 'start',
              // Sticky only where it sits beside the form; stacked underneath
              // it has nothing to stay level with.
              position: { lg: 'sticky' },
              top: 0,
            }}
          >
            <Box
              sx={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 1.5,
                mb: 2,
              }}
            >
              <Typography sx={{ fontSize: 15, fontWeight: 600, color: palette.text.primary }}>
                Live preview
              </Typography>
              {/* Which document the header sits over. A letterhead that works
                  on a note can crowd a statement. */}
              <Box sx={{ width: 180 }}>
                <CustomSelect
                  name="sample-document"
                  enableDeselect={false}
                  placeholder="Select"
                  value={sampleId}
                  items={SAMPLE_DOCUMENTS.map((entry) => ({
                    value: entry.id,
                    label: entry.label,
                  }))}
                  onChange={(event) => setSampleId(event.target.value)}
                  bgWhite
                  fontSize="14px"
                />
              </Box>
            </Box>

            <PrintSheetPreview config={asConfig} document={sample} />
          </Box>
        </Box>

        <Box
          sx={{
            flexShrink: 0,
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'flex-end',
            gap: 1.5,
            pt: 2,
            pb: 2,
            backgroundColor: palette.background.default,
            borderTop: `1px solid ${palette.divider}`,
            // Same as the other drawers: grouped on the right at their natural size, at every width.
            '& > div': { flex: '0 0 auto', display: 'flex' },
          }}
        >
          {saveError && (
            <Typography
              sx={{
                flex: '1 1 100%',
                mr: 'auto',
                fontSize: 13,
                color: palette.negative.main,
              }}
            >
              {saveError}
            </Typography>
          )}

          <CustomButton variant="outline" onClick={requestClose}>
            Cancel
          </CustomButton>
          {/* Previews what is on screen, not what was last saved — otherwise
              it would show the old header while you are editing the new one. */}
          <CustomButton variant="outline" onClick={() => onPreview(asConfig)}>
            Preview
          </CustomButton>
          <CustomButton type="submit" loading={isSubmitting} disabled={isSubmitting}>
            Save
          </CustomButton>
        </Box>
      </Box>
    </CustomDrawer>
  );
}
