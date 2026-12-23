import { Box } from '@mui/material';
import type { SxProps, Theme } from '@mui/material';

/**
 * Symbol names the app has actually subsetted.
 *
 * Typed as a union rather than `string` on purpose: the font loaded in
 * `index.html` contains only the glyphs named in its `icon_names` list, and a
 * name outside it renders as *nothing at all* — no tofu, no fallback, just an
 * empty box. A compile error is a much better way to find that out.
 *
 * To add one: append it to `icon_names` in `index.html` **and** to this union.
 */
export type MaterialSymbolName =
  | 'add'
  | 'arrow_back'
  | 'assignment'
  | 'attach_file'
  | 'attach_money'
  | 'auto_awesome'
  | 'bar_chart'
  | 'calendar_month'
  | 'chat_bubble'
  | 'check_circle'
  | 'chevron_left'
  | 'chevron_right'
  | 'delete'
  | 'description'
  | 'done'
  | 'done_all'
  | 'download'
  | 'edit'
  | 'filter_alt'
  | 'group'
  | 'home'
  | 'how_to_reg'
  | 'image'
  | 'info'
  | 'keyboard_arrow_down'
  | 'layers'
  | 'link'
  | 'location_on'
  | 'lock'
  | 'logout'
  | 'mail'
  | 'medication'
  | 'menu'
  | 'mic'
  | 'monitor_heart'
  | 'more_horiz'
  | 'north_east'
  | 'notifications'
  | 'payments'
  | 'person'
  | 'person_add'
  | 'print'
  | 'remove'
  | 'rotate_right'
  | 'schedule'
  | 'science'
  | 'sell'
  | 'syringe'
  | 'send'
  | 'stethoscope'
  | 'upload'
  | 'visibility'
  | 'visibility_off'
  | 'videocam'
  | 'warning'
  | 'close'
  | 'settings'
  | 'snooze'
  | 'star'
  | 'play_arrow'
  | 'cancel'
  | 'swap_horiz'
  | 'sync'
  | 'comment'
  | 'event'
  | 'back_hand'
  | 'restart_alt'
  | 'category'
  | 'trending_up'
  | 'inbox'
  | 'search_off'
  | 'filter_alt_off'
  | 'error'
  | 'stop_circle';

export interface MaterialSymbolProps {
  name: MaterialSymbolName;
  /** Rendered size in px. Matches the `fontSize` you would give an MUI icon. */
  size?: number;
  /** Any CSS colour or palette token. Defaults to inheriting from the parent. */
  color?: string;
  sx?: SxProps<Theme>;
}

/**
 * One Material Symbols glyph.
 *
 * A webfont icon rather than an SVG one, which is a real trade: it renders only
 * once `fonts.gstatic.com` answers, where `@mui/icons-material` ships the path
 * data in the bundle and draws immediately and offline. The app already depends
 * on that host for Inter, so this adds no new point of failure — but it is worth
 * knowing that these icons are the part of the UI that can arrive late.
 *
 * The glyph is selected by ligature: the element's text content is the symbol
 * name, which the font substitutes. That is why the name has to be in the
 * subset, and why `display=block` matters — see `index.html`.
 */
export default function MaterialSymbol({ name, size = 20, color, sx }: MaterialSymbolProps) {
  return (
    <Box
      component="span"
      // Decorative: every one of these sits inside a control that already
      // carries its own accessible name, so announcing "delete" again would
      // just be the label read twice.
      aria-hidden="true"
      sx={[
        {
          fontFamily: '"Material Symbols Outlined"',
          fontWeight: 'normal',
          fontStyle: 'normal',
          fontSize: size,
          lineHeight: 1,
          letterSpacing: 'normal',
          textTransform: 'none',
          display: 'inline-block',
          whiteSpace: 'nowrap',
          wordWrap: 'normal',
          direction: 'ltr',
          // The ligature substitution itself. Without it the element renders the
          // literal word rather than the glyph.
          fontFeatureSettings: '"liga"',
          WebkitFontSmoothing: 'antialiased',
          // Matches the axis values pinned in the font URL, so the glyph is the
          // weight and optical size it was subsetted at.
          fontVariationSettings: '"FILL" 0, "wght" 400, "GRAD" 0, "opsz" 24',
          // Icons sit beside text in buttons and menu rows; without this they
          // ride the text baseline and sit a couple of pixels low.
          verticalAlign: 'middle',
          userSelect: 'none',
          ...(color ? { color } : {}),
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {name}
    </Box>
  );
}
