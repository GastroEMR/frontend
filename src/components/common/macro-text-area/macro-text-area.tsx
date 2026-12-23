import { useRef, useState, type ChangeEvent, type KeyboardEvent, type UIEvent } from 'react';
import { Box, Paper, Popper, Skeleton, Typography } from '@mui/material';
import { isForbidden } from '../../../api/error-message';
import { ACCESS_DENIED_TOOLTIP, useCan } from '../../../features/auth/hooks/use-permissions';
import { useDebouncedValue } from '../../../hooks/use-debounced-value';
import { usePagedList } from '../../../hooks/use-paged-list';
import { getSettingsDocumentsMacrosListQueryKey, settingsDocumentsMacrosList } from '../../../sdk/settings-documents-macros';
import { palette } from '../../../theme/palette';
import CustomTextArea, { type CustomTextAreaProps } from '../custom-text-area/custom-textarea';
import MaterialSymbol from '../material-symbol/material-symbol';
import { insertMacro, macroQuery, matchParts } from './macro-query';
import {
  emptySx, footerSx, headerSx, kbdSx, listSx, paperSx, rowIconSx, rowSx,
} from './macro-text-area-styles';

export const MACRO_PLACEHOLDER = 'Type @ to insert a macro';

const PAGE_SIZE = 10;
/** Start the next page this far (px) before the list's end, so it is there by the time it is reached. */
const PREFETCH_EDGE = 48;

type MacroTextAreaProps = Omit<CustomTextAreaProps, 'onChange' | 'onKeyDown' | 'placeholder'> & {
  /** Blank falls back to the "Type @" hint. */
  placeholder?: string;
  onChange: (value: string) => void;
};

/**
 * A note text area that inserts Settings → Documents → Macros: typing `@` opens
 * the macro list, the letters after it search it by name, and picking one
 * (click, or ↑/↓ + Enter) swaps the `@search` for the macro's text. Esc closes.
 * The list shows names only, ten at a time; the next ten load as it scrolls.
 */
export default function MacroTextArea({ placeholder, onChange, onBlur, ...props }: MacroTextAreaProps) {
  const [anchor, setAnchor] = useState<HTMLDivElement | null>(null);
  const box = useRef<HTMLTextAreaElement | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);
  const [at, setAt] = useState<{ start: number; query: string; caret: number } | null>(null);
  const [active, setActive] = useState(0);
  const search = useDebouncedValue(at?.query.trim() ?? '', 200);
  const open = at !== null && !props.isDisabled;
  // KAN-2456: the list is Use note templates / macros; Settings' view-only roles can read macros but not type them in.
  const canUse = useCan('encounters.use_templates');
  const params = { page_size: PAGE_SIZE, ...(search ? { search } : {}) };
  const macros = usePagedList(getSettingsDocumentsMacrosListQueryKey(params), settingsDocumentsMacrosList, params, open && canUse);
  const rows = macros.rows;
  const denied = !canUse || isForbidden(macros.error);

  const change = (e: ChangeEvent<HTMLTextAreaElement>) => {
    box.current = e.target;
    const caret = e.target.selectionStart;
    const found = macroQuery(e.target.value, caret);
    setAt(found && { ...found, caret });
    setActive(0);
    listRef.current?.scrollTo({ top: 0 });
    onChange(e.target.value);
  };

  const pick = (body: string) => {
    if (!at) return;
    const next = insertMacro(String(props.value ?? ''), at.start, at.caret, body);
    setAt(null);
    onChange(next.text);
    requestAnimationFrame(() => box.current?.setSelectionRange(next.caret, next.caret));
  };

  const move = (to: number) => {
    setActive(to);
    // Keep the highlighted row in view, and reaching the last row asks for the next page.
    listRef.current?.children[to]?.scrollIntoView({ block: 'nearest' });
    if (to === rows.length - 1) macros.loadMore();
  };

  const keyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (!open) return;
    if (e.key === 'Escape') {
      // Close the list, not the drawer or dialog the note sits in.
      e.preventDefault();
      e.stopPropagation();
      setAt(null);
    } else if (rows.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      move((active + (e.key === 'ArrowDown' ? 1 : rows.length - 1)) % rows.length);
    } else if (rows.length && (e.key === 'Enter' || e.key === 'Tab')) {
      e.preventDefault();
      const macro = rows[Math.min(active, rows.length - 1)];
      pick(macro.description || macro.name);
    }
  };

  const scroll = (e: UIEvent<HTMLUListElement>) => {
    const el = e.currentTarget;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < PREFETCH_EDGE) macros.loadMore();
  };

  return (
    <Box ref={setAnchor}>
      <CustomTextArea
        {...props}
        placeholder={placeholder || MACRO_PLACEHOLDER}
        onChange={change}
        onKeyDown={keyDown}
        onBlur={(e) => { setAt(null); onBlur?.(e); }}
      />
      <Popper
        open={open}
        anchorEl={anchor}
        placement="bottom-start"
        sx={{ zIndex: (theme) => theme.zIndex.modal + 1, width: Math.min(anchor?.offsetWidth ?? 360, 420) }}
      >
        {/* Mouse-down anywhere in the list keeps focus in the text area, so its blur does not close the list first. */}
        <Paper sx={paperSx} onMouseDown={(e) => e.preventDefault()}>
          <Box sx={headerSx}>
            <MaterialSymbol name="auto_awesome" size={16} color={palette.primary.main} />
            <Typography component="span" sx={{ fontSize: 12, fontWeight: 600, color: palette.text.primary }}>
              {search ? <>Macros matching <Box component="span" sx={{ color: palette.primary.main }}>@{search}</Box></> : 'Insert a macro'}
            </Typography>
          </Box>

          {macros.isLoading && canUse ? (
            <Box sx={{ p: 1 }}>{[70, 55, 80].map((w) => <Skeleton key={w} variant="rounded" height={28} width={`${w}%`} sx={{ mb: 0.5 }} />)}</Box>
          ) : rows.length === 0 ? (
            <Box sx={emptySx}>
              <MaterialSymbol name={denied ? 'lock' : 'search_off'} size={24} color={palette.text.disabled} />
              <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>
                {/* KAN-2456: a role without Use note templates / macros is refused, not shown an empty list. */}
                {denied ? ACCESS_DENIED_TOOLTIP
                  : search ? `No macro named "${search}".` : 'No macros yet. Add them in Settings → Documents → Macros.'}
              </Typography>
            </Box>
          ) : (
            <Box component="ul" role="listbox" aria-label="Macros" ref={listRef} onScroll={scroll} sx={listSx}>
              {rows.map((macro, i) => (
                <Box
                  component="li"
                  role="option"
                  aria-selected={i === active}
                  key={macro.uuid}
                  title={macro.description}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => pick(macro.description || macro.name)}
                  sx={rowSx(i === active)}
                >
                  <MaterialSymbol name="description" size={16} sx={rowIconSx(i === active)} />
                  <Typography noWrap sx={{ fontSize: 13, color: palette.text.primary, minWidth: 0 }}>
                    {matchParts(macro.name, search).map((part, j) => (
                      <Box key={j} component="span" sx={part.match ? { fontWeight: 700, color: palette.primary.dark } : undefined}>{part.text}</Box>
                    ))}
                  </Typography>
                </Box>
              ))}
              {macros.isLoadingMore && (
                <Box component="li" sx={{ px: 1, py: 0.5, listStyle: 'none' }}><Skeleton variant="rounded" height={28} /></Box>
              )}
            </Box>
          )}

          <Box sx={footerSx}>
            <Box component="span" sx={kbdSx}>↑↓</Box> navigate
            <Box component="span" sx={kbdSx}>Enter</Box> insert
            <Box component="span" sx={kbdSx}>Esc</Box> close
          </Box>
        </Paper>
      </Popper>
    </Box>
  );
}
