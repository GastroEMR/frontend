/**
 * Design-token palette consumed across `components/common`.
 * Navy primary, neutral grey scale, error red, success green.
 *
 * This is a plain token object (not the MUI theme). The MUI theme in
 * `./index.ts` is built from these tokens.
 */
export const palette = {
  // GastroEMR navy — drives every primary button, link and accent in the portal.
  //
  // Scale runs 00 (lightest tint) -> 100 (near-black navy), in steps of 10,
  // except 80: that step is the link-text role, a brighter blue than its
  // neighbours so a link never reads as body text.
  // `main`/`dark` are aliases onto steps 50/70 so existing consumers and the
  // MUI theme keep working; prefer the numeric steps for new code.
  primary: {
    '00': '#E8EEF8', // lightest tint (checkbox light, hover backgrounds)
    '10': '#D6E0F1',
    '20': '#C9D6EC',
    '30': '#9FBDF0',
    '40': '#3461AD', // the navbar's active pill, the logo's blue
    '50': '#1E3A6E', // === main
    '60': '#1B3565',
    '70': '#182F5A', // === dark
    '80': '#3A55B8', // link text
    '90': '#1B2A47', // the navbar's ground
    '100': '#142038',
    main: '#1E3A6E',
    dark: '#182F5A',
    contrastText: '#FFFFFF',
  },

  // Secondary — warm neutral grey, anchored on #F3F2F1 at step 10. Same
  // 00 -> 100 shape as `primary`. Note `main` is a mid-dark step, NOT #F3F2F1:
  // it is consumed as a foreground (text, icons, borders) and as a button fill
  // behind white text, so it has to carry contrast. Reach for '10'/'20' when
  // you want the pale surface tint itself.
  secondary: {
    '00': '#FBFAFA',
    '10': '#F3F2F1', // pale surface tint (page/section backgrounds, hover fills)
    '20': '#E7E5E3',
    '30': '#D5D2CF',
    '40': '#BDB9B4',
    '50': '#A19C96',
    '60': '#857F79',
    '70': '#6B655F', // === main (~5.7:1 on white — passes AA for normal text)
    '80': '#4F4A45', // === dark
    '90': '#383430',
    '100': '#211E1B',
    main: '#6B655F',
    dark: '#4F4A45',
    contrastText: '#FFFFFF',
  },

  // Neutral scale: 00 (white) -> 80 (near-black text)
  neutral: {
    '00': '#FFFFFF',
    '05': '#F6F7F9',
    '10': '#E5E7EB', // default borders
    '20': '#D2D6DC',
    '30': '#B5BBC4',
    '40': '#98A2B3', // placeholders
    '50': '#6B7280',
    '60': '#4B5563',
    '70': '#374151',
    '80': '#1F2937', // primary text
  },

  // Error red
  negative: {
    '01': '#FEF3F2',
    '05': '#FEE4E2',
    '30': '#F2A49D', // soft border for critical badges (Referrals EHR spec)
    '50': '#F04438',
    // Pressed/hover step for filled destructive buttons. Darker than `main`,
    // not lighter: a filled red that lightens on hover drops its white label
    // below AA exactly when the pointer is on it.
    '70': '#B42318',
    main: '#D92D20',
  },

  // Success green
  positive: {
    '01': '#ECFDF3',
    '05': '#D1FADF',
    '50': '#32D583',
    '70': '#2F7F4D', // success text/border on a tinted surface (badge tone)
    main: '#12B76A',
  },

  // Informative blue
  informative: {
    '01': '#EEF1FC', // indigo info tint — Referrals badge surface
    '05': '#EFF8FF',
    '30': '#B3C1F4', // indigo info border — Referrals badge ring
    '40': '#53B1FD',
    '50': '#2E90FA',
    '70': '#3A55B8', // indigo info text / links / unread mark (5.6:1 on white)
  },

  // Pink accent (female-occupied bed on the Bed board)
  pink: {
    '01': '#FCE7F3',
    '05': '#FBCFE8',
    '50': '#C3229B',
    main: '#C3229B',
  },

  // Drawn anatomy (the sigmoidoscopy diagram): mucosa fill and its outline.
  anatomy: {
    tissue: '#F5E0D8',
    outline: '#A07060',
  },

  // Purple accent (Female Room label + cleaning status)
  purple: {
    '01': '#F9E9FA', // light tint
    '50': '#9333EA', // Female Room label / cleaning glyph
    main: '#9333EA',
  },

  // Yellow accent (Draft lead status — a chart half taken, not yet a warning)
  yellow: {
    '01': '#FEF9C3', // chip fill
    '05': '#FDE047', // chip border
    '70': '#854D0E', // chip text
  },

  // Warning amber
  warning: {
    '01': '#FFF9EF', // lightest tint (banner fill)
    '02': '#FCE1BE', // banner border
    '05': '#FFFAEB',
    '50': '#F79009',
    '70': '#B54708', // deep amber-brown (Pending status text)
    bannerBackground: '#FEF4E5',
    bannerText: '#C8641B',
  },

  text: {
    primary: '#1F2937',
    secondary: '#667085',
    disabled: '#98A2B3',
  },

  background: {
    default: '#FFFFFF',
    page: '#F7F8F7', // main page background behind section cards
  },

  // Neutral input fill for the crisis forms.
  input: {
    fill: '#F6F7F9',
  },

  solid: {
    white: '#FFFFFF',
  },

  /*
   * Patient portal chrome — the three surfaces its shell paints that the EHR
   * has no equivalent of: a tinted sidebar, a warm-stone top bar, and the fill
   * on the nav row you are standing on.
   *
   * DELIBERATELY NOT A SECOND BRAND RAMP. The portal design ships its own brand
   * colour and its own greys; adopting them wholesale
   * would put two brand colours in one bundle, which is the exact drift
   * this file exists to prevent. So the portal reads `primary`, `neutral`,
   * `text` and the semantic ramps like everything else, and only the surfaces
   * below are new — each one a value the existing ramps genuinely do not carry.
   *
   * `selected` is `primary['10']` and `topBar` is `secondary['10']`, restated
   * here rather than aliased: the sidebar's selected fill and a checkbox tint
   * are the same colour by coincidence, not by rule, and one changing should
   * not silently move the other.
   */
  portal: {
    sidebar: '#F4F7FC', // pale blue ground behind the nav column
    sidebarSelected: '#D6E0F1', // the row you are on
    topBar: '#F3F2F1', // warm stone, distinct from the white content well
    topBarLine: '#E2E0D8', // its lower edge
  },

  /*
   * The sign-in carousel (`AuthLayout`), taken from the portal design's login
   * screen: slides in near-black navies, each a lit corner over a dark
   * diagonal — darker than any interface navy so the panel reads as a
   * picture's place, not a very large button. Whole backgrounds rather than
   * stops because nothing else paints with them.
   */
  authPromo: {
    base: '#0E1830',
    slides: [
      'radial-gradient(120% 90% at 15% 12%, rgb(103 130 234 / 52%) 0%, transparent 62%), linear-gradient(148deg, #1e3a6e 0%, #182f5a 48%, #142038 100%)',
      'radial-gradient(110% 85% at 82% 18%, rgb(159 189 240 / 48%) 0%, transparent 60%), linear-gradient(160deg, #1b3565 0%, #182f5a 52%, #122447 100%)',
    ],
    /** Darkens the foot of the panel so the caption reads whatever is behind it. */
    scrim: 'linear-gradient(to top, rgb(8 14 12 / 84%) 0%, rgb(8 14 12 / 54%) 45%, transparent 100%)',
  },

  common: {
    white: '#FFFFFF',
  },

  divider: '#E5E7EB',

  /** Elevation. `sm` under a sticky head or a card; `md` for a floating menu; `up` over a bar pinned to the bottom. */
  shadow: {
    sm: '0 1px 2px rgba(16, 24, 40, 0.05)',
    md: '0px 4px 16px rgba(0, 0, 0, 0.08)',
    up: '0 -4px 12px rgba(16, 24, 40, 0.06)',
  },

  outline: {
    decorative: '#E5E7EB',
  },

  // Figma table stroke/surface tokens (Prospects List spec).
  stroke: {
    '02': '#F2F2F7', // row dividers + table header fill
    '03': '#DFDFE4', // header underline + footer border
    '04': '#D1D1D6', // control borders (toggle tabs, filter panel)
  },

  // MUI-style numeric grey scale (consumed by button/pagination styles)
  grey: {
    50: '#FAFAFA',
    100: '#F4F5F7',
    200: '#E5E7EB',
    400: '#98A2B3',
    500: '#6B7280',
    600: '#4B5563',
    800: '#1F2937',
    900: '#111827',
  },

  /*
   * Category swatches — colours a *user* picks to tell their own records apart
   * (appointment types today), not colours the system assigns to carry meaning.
   *
   * Kept apart from the semantic ramps above on purpose: `positive` means "this
   * went well" everywhere it appears, whereas `categorical.moss` means only
   * "whatever the practice decided it means". Mixing the two would let a user's
   * arbitrary choice read as a status.
   *
   * Chosen to stay distinguishable from each other at the 12px swatch these are
   * shown at, and to carry white text at 14px if a chip ever needs it. Brand
   * navy is deliberately absent — it reads as an action, not a label.
   */
  categorical: {
    violet: '#8B5CF6',
    orange: '#F97316',
    teal: '#0D9488',
    slate: '#6B7280',
    indigo: '#4338CA',
    cyan: '#0E7490',
    navy: '#1E3A5F',
    olive: '#A3A821',
    crimson: '#BE185D',
    brown: '#7C4A1E',
    amber: '#D97706',
    moss: '#4D7C0F',
    sky: '#38BDF8',
    plum: '#A21CAF',
  },

  /*
   * The basic-colours grid offered by the shared colour picker.
   *
   * Eight hues across, six lightness steps down, then a row of neutrals — a
   * systematic grid rather than a bag of colours, so a user scanning for "a
   * darker version of that green" finds it directly below the one they started
   * from.
   *
   * A grid rather than a flat list because the layout *is* the meaning here:
   * column = hue, row = lightness.
   */
  swatchGrid: [
    ['#F8B4A0', '#FBD38D', '#B7E4A0', '#7ACB92', '#8EDCCB', '#A3C4F3', '#F5A3C7', '#D9B8F0'],
    ['#F97362', '#F6C244', '#C2D94A', '#4FAE63', '#2FA795', '#42A5F5', '#EC4899', '#C026D3'],
    ['#A9756A', '#F97316', '#84A82F', '#2E9160', '#0D8A87', '#1D7FD4', '#BE185D', '#9333EA'],
    ['#6D4034', '#EA580C', '#6B7F22', '#217A48', '#0B6E6B', '#1A5FA8', '#9D174D', '#7E22CE'],
    ['#4A2A22', '#C2410C', '#3F6021', '#166534', '#0A4F4D', '#153E7A', '#701A38', '#5B21B6'],
    ['#2E1A15', '#7C2D12', '#274D18', '#0F4023', '#06322F', '#0E2A54', '#4A1128', '#3B1785'],
    ['#000000', '#3F3F46', '#6B7280', '#9CA3AF', '#0E7490', '#94A3B8', '#4C1D95', '#FFFFFF'],
  ],
} as const;

export type Palette = typeof palette;
