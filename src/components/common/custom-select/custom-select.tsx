import {
  Grid,
  ListSubheader,
  MenuItem,
  Select,
  type SelectChangeEvent,
  TextField,
  Typography,
} from "@mui/material";
import { useMemo, useRef, useState, useEffect } from "react";
import { errorStyle } from "../custom-input/custom-input-styles";
import {
  customSelectStyles,
  selectInputStyle,
} from "./widgets/custom-select-widgets";
import { palette } from '../../../theme/palette';
import { PLACEHOLDER_FONT_SIZE } from '../../../theme';

interface CustomSelectProps {
  placeholder: string;
  name: string;
  value: string | undefined;
  items: {
    value: string;
    label: string;
    disabled?: boolean;
    child?: React.ReactElement;
  }[];
  onChange: (e: SelectChangeEvent<string>) => void;
  /** Accessible name, for a select whose label lives in a column header. */
  ariaLabel?: string;
  onOpen?: () => void;
  hasError?: boolean;
  errorMessage?: string;
  isDisabled?: boolean;
  bgWhite?: boolean;
  /**
   * A "None" row at the top that clears the value. ON by default: every
   * dropdown in the product can be un-picked, and a required one is caught by
   * its schema ("Select a …") on save rather than by having no way back. Off
   * for a filter whose list already carries an "All …" row, and for the
   * status pill.
   */
  enableDeselect?: boolean;
  statusPillMode?: boolean;
  /** Show the selected item's `child` (e.g. a status chip) in the closed field, not just its label. */
  showSelectedChild?: boolean;
  /** Search box at the top of the menu, filtering options by label. On by default (off for `statusPillMode`); pass `false` to drop it. */
  searchable?: boolean;
  /** Placeholder for the search box (searchable only). */
  searchPlaceholder?: string;
  /** What an empty search says (searchable only), e.g. "No providers found". */
  noResultsText?: string;
  /** Hears what is typed in the search box, so the caller can search the server too. */
  onSearchChange?: (term: string) => void;
  height?: string | number;
  fontSize?: string;
  menuProps?: {
    PaperProps?: {
      style?: {
        maxHeight: number;
        width: number | string;
        zIndex?: number;
      };
    };
  };
}

function CustomSelect(props: CustomSelectProps) {
  const { items, bgWhite, height, fontSize: customFontSize } = props;
  const enableDeselect = props.enableDeselect ?? !props.statusPillMode;
  const resolvedFontSize = customFontSize || "16px";
  // Every dropdown gets a search box (KAN-2611); `searchable={false}` opts out, and the status pill has no use for one.
  const searchable = props.searchable ?? !props.statusPillMode;

  // Client-side search (only active when `searchable`). Cleared on close.
  const [search, setSearch] = useState("");
  const searchTerm = search.trim().toLowerCase();
  const visibleItems = useMemo(
    () =>
      searchable && searchTerm
        ? items.filter((item) => item.label.toLowerCase().includes(searchTerm))
        : items,
    [items, searchable, searchTerm],
  );

  const handleValue = (e: SelectChangeEvent<string>) => {
    const selectedLabel = e.target.value;
    const selectedKey =
      props.items.find((item) => item.label === selectedLabel)?.value || "";
    e.target.value = selectedKey;

    props.onChange(e);
  };

  const getLabel = (value: string) => {
    const item = items?.find((item) => item.value === value);
    return item ? item.label : "";
  };

  // Detect if this select is inside a drawer by walking up the DOM tree from the actual element
  const selectRef = useRef<HTMLDivElement>(null);
  const [isInsideDrawer, setIsInsideDrawer] = useState(false);

  useEffect(() => {
    if (selectRef.current) {
      // Dialogs too: CustomDialog raises itself to drawer+300 (1500), so a
      // menu left at the default 1300 opens behind the dialog that holds it.
      setIsInsideDrawer(
        selectRef.current.closest('.MuiDrawer-root, .MuiDialog-root') !== null,
      );
    }
  }, []);

  // Default MenuProps with proper z-index and positioning
  // Always use portal (disablePortal: false) so dropdown isn't clipped by overflow containers.
  // Set z-index above drawer (1400) when inside one.
  const defaultMenuProps = useMemo(() => ({
    PaperProps: {
      style: {
        maxHeight: props.menuProps?.PaperProps?.style?.maxHeight ?? 300,
        maxWidth: props.menuProps?.PaperProps?.style?.width ?? 250,
        backgroundColor: 'white',
        boxShadow: '0px 4px 20px rgba(0, 0, 0, 0.15)',
        ...(props.menuProps?.PaperProps?.style?.zIndex && { zIndex: props.menuProps.PaperProps.style.zIndex }),
      },
      sx: {
        scrollbarWidth: "none",
        msOverflowStyle: "none",
        "&::-webkit-scrollbar": { display: "none" },
        "& .MuiList-root": {
          scrollbarWidth: "none",
          msOverflowStyle: "none",
          "&::-webkit-scrollbar": { display: "none" },
        },
      },
    },
    BackdropProps: {
      style: {
        backgroundColor: 'transparent',
      },
    },
    // Keep focus on the search box (don't let the menu steal it) when searchable.
    ...(searchable && { autoFocus: false }),
    ...(isInsideDrawer && { sx: { zIndex: 1600 } }),
  }), [isInsideDrawer, props.menuProps, searchable]);

  const STATUS_STYLES: Record<string, { bg: string; color: string }> = {
    UNDER_REVIEW: { bg: palette.informative['05'], color: palette.informative['50'] },
    COMPLETED: { bg: palette.positive['05'], color: palette.positive['50'] },
    REJECTED: { bg: palette.negative['05'], color: palette.negative['50'] },
    DRAFT: { bg: palette.neutral['05'], color: palette.neutral['50'] },
    DOCS_PENDING: { bg: palette.warning['05'], color: palette.warning['50'] },
    ONBOARDING_IN_PROGRESS: { bg: palette.informative['05'], color: palette.informative['50'] },
    REQUESTED: { bg: palette.informative['05'], color: palette.informative['40'] },
  };

  return (
    <>
      <Select
        ref={selectRef}
        disabled={props.isDisabled && props.isDisabled}
        MenuProps={defaultMenuProps}
        onOpen={props.onOpen}
        onClose={() => setSearch("")}
        sx={{
          ...selectInputStyle,
          backgroundColor: bgWhite ? "white" : "inherit",
          ...(height && { height }), // Apply custom height when provided
        }}
        displayEmpty
        // The closed field truncates a long label: hovering it reads the whole one.
        title={getLabel(props.value ?? "") || undefined}
        inputProps={{ 'aria-label': props.ariaLabel }}
        name={props?.name}
        value={getLabel(props.value ?? "")}
        onChange={handleValue}
        error={props.hasError}
        renderValue={(selected) => {
          const selectedChild = props.showSelectedChild
            ? items.find((item) => item.label === selected)?.child
            : undefined;
          if (selectedChild) return selectedChild;
          return (
          <Typography
            className={`${customSelectStyles.headerLabel}`}
            sx={{
              // Neutral/60, not /40: at /40 an unfilled select read as a
              // disabled one, and most of a fresh form is unfilled selects.
              color: selected
                ? palette.text.primary
                : palette.neutral['60'],
              fontWeight: 400,
              // Same split as the colour above: nothing chosen yet is a
              // placeholder, and placeholders read a step smaller everywhere.
              fontSize: `${selected ? resolvedFontSize : PLACEHOLDER_FONT_SIZE} !important`,
              lineHeight: "1.5 !important",
              letterSpacing: "normal",
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              display: 'block',
              maxWidth: '100%',
              mr: 3,
            }}
          >
            {selected || props?.placeholder}
          </Typography>
          );
        }}
      >
        {searchable && (
          // Sticky search box. Stop non-navigation keys so typing (incl. space)
          // doesn't trigger the Select's type-ahead or close the menu.
          <ListSubheader
            sx={{ px: 1, py: 0.5, bgcolor: 'white', lineHeight: 'unset' }}
            onKeyDown={(e) => {
              if (!['Escape', 'ArrowDown', 'ArrowUp'].includes(e.key)) {
                e.stopPropagation();
              }
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <TextField
              autoFocus
              fullWidth
              size="small"
              placeholder={props.searchPlaceholder ?? 'Search...'}
              value={search}
              onChange={(e) => { setSearch(e.target.value); props.onSearchChange?.(e.target.value); }}
              slotProps={{ htmlInput: { style: { fontSize: '14px' } } }}
            />
          </ListSubheader>
        )}
        {enableDeselect && !searchTerm && (
          <MenuItem value="">
            <Typography
              className={`${customSelectStyles.headerLabel}`}
              sx={{
                fontWeight: 400,
                fontSize: `${resolvedFontSize} !important`,
                lineHeight: "1.5 !important",
                letterSpacing: "normal",
                color: palette.neutral['40'],
                fontStyle: 'italic',
              }}
            >
              None
            </Typography>
          </MenuItem>
        )}
        {searchable && visibleItems.length === 0 && (
          <MenuItem disabled>
            <Typography
              className={`${customSelectStyles.headerLabel}`}
              sx={{
                fontWeight: 400,
                fontSize: `${resolvedFontSize} !important`,
                lineHeight: "1.5 !important",
                color: palette.neutral['40'],
              }}
            >
              {props.noResultsText ?? 'No results found'}
            </Typography>
          </MenuItem>
        )}
        {visibleItems.length > 0 &&
          visibleItems.map((option) => (
            <MenuItem
              key={option.value}
              value={option.label}
              disabled={option.disabled}
              title={option.label}
            >
              {option.child && <Grid width={"100%"}>{option.child}</Grid>}
              {!option.child && (
                props.statusPillMode && STATUS_STYLES[option.value] ? (
                  <Typography
                    sx={{
                      px: 1.25,
                      py: 0.5,
                      borderRadius: "999px",
                      fontSize: "12px !important",
                      lineHeight: "1.4 !important",
                      fontWeight: 500,
                      width: "fit-content",
                      backgroundColor: STATUS_STYLES[option.value].bg,
                      color: STATUS_STYLES[option.value].color,
                    }}
                  >
                    {option.label}
                  </Typography>
                ) : (
                  <Typography
                    className={`${customSelectStyles.headerLabel}`}
                    sx={{
                      fontWeight: 400,
                      fontSize: `${resolvedFontSize} !important`,
                      lineHeight: "1.5 !important",
                      letterSpacing: "normal",
                      color: palette.text.primary,
                      cursor: "pointer",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                      display: "block",
                      maxWidth: "100%",
                    }}
                  >
                    {option.label}
                  </Typography>
                )
              )}

            </MenuItem>
          ))}
      </Select>
      {props.hasError && (
        <Typography
          sx={{
            ...errorStyle,
            fontSize: "12px", // Match CustomInput error font size
            lineHeight: "1.2", // Match CustomInput error line height
            letterSpacing: "normal",
            fontWeight: 400,
          }}
        >
          {props.hasError ? props.errorMessage : ""}
        </Typography>
      )}
    </>
  );
}

export default CustomSelect;
