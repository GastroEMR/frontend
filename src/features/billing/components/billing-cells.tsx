import type { ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import dayjs from '../../../lib/dayjs';
import { MaterialSymbol, UserAvatar, type MaterialSymbolName } from '../../../components/common';
import { ActionMenu, type ActionMenuItem } from '../../../components/common/action-menu';
import { formatDate } from '../../../lib/formatters';
import { palette } from '../../../theme/palette';
import { CARE_TYPES } from '../../schedule';
import SettingsToneChip, { type ChipTone } from '../../settings/components/settings-tone-chip';
import { linkTextSx, secondaryTextSx, usableItems } from './billing-format';

export interface BillingPatient {
  name: string;
  /** ISO date; null when the chart has none. */
  dob: string | null;
  /** One letter: M / F / I / U. */
  sex: string;
  mrn: string;
}

export interface BillingProvider {
  name: string;
  specialty: string;
}

export interface BillingAppointmentType {
  name: string;
  color: string;
}

/* Cells every billing tab shares, so a patient, a provider or a status reads
   the same on all six worklists. */

const primaryTextSx = { fontSize: 14, color: palette.text.primary, lineHeight: 1.35 };
// Phones show the whole value (the table scrolls sideways); wider screens cut it with an ellipsis.
const clipSx = {
  overflow: { xs: 'visible', sm: 'hidden' },
  textOverflow: { xs: 'clip', sm: 'ellipsis' },
  whiteSpace: 'nowrap',
} as const;

/** A drawer's opening card: a heading row (number, chips) over label / value facts, three across. */
export function SummaryCard({ heading, facts }: { heading: ReactNode; facts: [string, string][] }) {
  return (
    <Box sx={{ mb: 2, p: 1.5, borderRadius: '8px', backgroundColor: palette.secondary['10'] }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>{heading}</Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' }, gap: 1 }}>
        {facts.map(([label, value]) => (
          <Box key={label}>
            <Typography sx={{ ...secondaryTextSx, fontSize: 12 }}>{label}</Typography>
            <Typography sx={{ fontSize: 14 }}>{value}</Typography>
          </Box>
        ))}
      </Box>
    </Box>
  );
}

/** Two lines: a main value over a quiet one. */
export function StackCell({ main, sub }: { main: ReactNode; sub?: ReactNode }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography sx={{ ...primaryTextSx, ...clipSx }}>{main}</Typography>
      {sub && <Typography sx={{ ...secondaryTextSx, ...clipSx }}>{sub}</Typography>}
    </Box>
  );
}

export function DateCell({ date, time }: { date: string; time?: string }) {
  return <StackCell main={formatDate(date)} sub={time} />;
}

/** Text that opens the record it names. */
export function LinkText({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <Box component="button" type="button" onClick={onClick} sx={{ ...linkTextSx, ...clipSx, maxWidth: '100%' }}>
      {children}
    </Box>
  );
}

/**
 * Avatar, name, and a quiet line under it — DOB · age · sex by default, or the
 * MRN where the row is an account. `onOpen` makes the name a link.
 */
export function PatientCell({ patient, sub = 'demographics', onOpen }: {
  patient: BillingPatient;
  sub?: 'demographics' | 'mrn';
  onOpen?: () => void;
}) {
  const [first, ...rest] = patient.name.split(' ');
  const subLine = sub === 'mrn'
    ? `MRN ${patient.mrn}`
    : [patient.dob && formatDate(patient.dob), patient.dob && `${dayjs().diff(patient.dob, 'year')} yrs`, patient.sex]
      .filter(Boolean).join(' · ');
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
      <UserAvatar firstName={first} lastName={rest.join(' ')} size={28} variant="soft" />
      <Box sx={{ minWidth: 0 }}>
        {onOpen
          ? <LinkText onClick={onOpen}>{patient.name}</LinkText>
          : <Typography sx={{ ...primaryTextSx, fontWeight: 500, ...clipSx }}>{patient.name}</Typography>}
        <Typography sx={{ ...secondaryTextSx, ...clipSx }}>{subLine}</Typography>
      </Box>
    </Box>
  );
}

export function ProviderCell({ provider }: { provider: BillingProvider }) {
  return <StackCell main={provider.name} sub={provider.specialty} />;
}

/** A coloured dot and a name — the dot carries the colour, the status keeps the pill. */
export function DotLabel({ label, color }: { label: string; color: string }) {
  return (
    <Box title={label} sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
      <Box component="span" sx={{ width: 8, height: 8, borderRadius: '50%', flexShrink: 0, backgroundColor: color }} />
      <Typography sx={{ ...primaryTextSx, ...clipSx }}>{label}</Typography>
    </Box>
  );
}

export function AppointmentTypeCell({ type }: { type: BillingAppointmentType }) {
  return <DotLabel label={type.name} color={type.color} />;
}

/** Text clipped to the column, the full value on hover. */
export function ClippedText({ text }: { text: string }) {
  return (
    <Box component="span" title={text} sx={{ display: 'block', ...clipSx }}>
      {text}
    </Box>
  );
}

/** A status pill: the label plus the tone it reads in. */
export function StatusChip({ label, tones }: { label: string; tones: Record<string, ChipTone> }) {
  // Filled in its tone with a dot of the same colour, so a status reads at a glance down a column.
  const content = (
    <Box component="span" title={label} sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, fontWeight: 600, minWidth: 0 }}>
      <Box component="span" aria-hidden sx={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: 'currentColor', flexShrink: 0 }} />
      {label}
    </Box>
  );
  return <SettingsToneChip label={content} tone={tones[label] ?? 'neutral'} />;
}

/** The visit's care type (Clinical, Procedure, Infusion) as a pill in its schedule colour. */
export function CareTypeCell({ careType }: { careType: keyof typeof CARE_TYPES }) {
  // Read at render, not module load: schedule ↔ billing import each other, so CARE_TYPES may not exist yet at load.
  const { label, tone } = CARE_TYPES[careType];
  return <StatusChip label={label} tones={{ [label]: tone }} />;
}

/** A menu item's icon, at the menu's size. */
export function MenuIcon({ name }: { name: MaterialSymbolName }) {
  return <MaterialSymbol name={name} size={16} />;
}

/** A billing row's kebab: only what can be used; no kebab at all when nothing can. */
export function BillingActionMenu({ items, ariaLabel = 'Actions' }: { items: readonly ActionMenuItem[]; ariaLabel?: string }) {
  const usable = usableItems(items);
  if (!usable.length) return null;
  return <ActionMenu items={usable} ariaLabel={ariaLabel} />;
}

/** A row's actions behind one kebab: its main verb first, unless the menu already carries it by that label. */
export function RowActions({ label, icon, onClick, menu, loading }: {
  label: string;
  icon: MaterialSymbolName;
  onClick: () => void;
  menu: ActionMenuItem[];
  /** The verb's request is in flight — its item refuses a second click. */
  loading?: boolean;
}) {
  const items = menu.some((item) => item.label === label)
    ? menu
    : [{ label, icon: <MenuIcon name={icon} />, onClick, disabled: loading }, ...menu];
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
      <BillingActionMenu items={items} ariaLabel={`Actions — ${label}`} />
    </Box>
  );
}

/** "PRIMARY" → "Primary". */
const policyOrderLabel = (order: string) => order.charAt(0) + order.slice(1).toLowerCase();
const POLICY_ORDER_TONE: Record<string, ChipTone> = { Primary: 'info', Secondary: 'neutral', Tertiary: 'neutral' };

/** Policies in force on the DOS: a Primary / Secondary chip and the payer, one per line. */
export function PolicyChips({ policies }: { policies: readonly { order: string; payer_name: string }[] }) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, minWidth: 0 }}>
      {policies.map((policy) => (
        <Box key={`${policy.order}-${policy.payer_name}`} sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0, fontSize: 14 }}>
          <StatusChip label={policyOrderLabel(policy.order)} tones={POLICY_ORDER_TONE} />
          <Box component="span" title={policy.payer_name} sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {policy.payer_name}
          </Box>
        </Box>
      ))}
    </Box>
  );
}
