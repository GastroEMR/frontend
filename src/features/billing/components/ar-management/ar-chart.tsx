import { Box, Tooltip, Typography } from '@mui/material';
import { StatTiles, type StatTile } from '../../../../components/common';
import { formatMoney } from '../../../../lib/formatters';
import { palette } from '../../../../theme/palette';
import type { ArRow } from './ar-management-data';

/* Two series, validated as a pair (dataviz validator: CVD ΔE 25, normal 36).
   The light blue sits under 3:1 on white, which is why every bar carries its
   value and the Patient / Insurance tabs are the table view of the same data. */
const SERIES = [
  { key: 'patient', label: 'Patient', color: palette.informative['40'] },
  { key: 'insurance', label: 'Insurance', color: palette.categorical.crimson },
] as const;

const PLOT_HEIGHT = 420;

/** `$9.1K`, `$656` — the short form for a label riding a bar. */
const compact = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 }).format;

/** A clean top for the axis: the next 1 / 2 / 2.5 / 5 × 10ⁿ step above the max, five steps up. */
function niceScale(max: number) {
  const raw = Math.max(max, 1) / 5;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= raw)!;
  const top = Math.ceil((max * 1.1) / step) * step || step; // 10% headroom keeps the tallest bar's label inside
  return { top, ticks: Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step) };
}

/**
 * Due Payments — what patients and payers owe, per ageing bucket, then the
 * totals. Plain boxes rather than a chart library: twelve bars on one axis.
 */
export default function ArChart({ labels, width, patient, insurance }: {
  labels: string[];
  /** The ageing column width in days: the card adds up what is older than the first column (KAN-2643). */
  width: number;
  patient: ArRow;
  insurance: ArRow;
}) {
  const groups = [
    ...labels.map((label, i) => ({ label, values: [patient.buckets[i], insurance.buckets[i]], total: false })),
    { label: 'Total Dues', values: [patient.total, insurance.total], total: true },
  ];
  const { top, ticks } = niceScale(Math.max(...groups.flatMap((g) => g.values)));
  const pct = (value: number) => `${(value / top) * 100}%`;

  const total = patient.total + insurance.total;
  const share = (value: number) => (total > 0 ? Math.round((value / total) * 100) : 0);
  // Everything past the first ageing column: the money that is already late.
  const aged = [...patient.buckets.slice(1), ...insurance.buckets.slice(1)].reduce((sum, v) => sum + v, 0);
  const tiles: StatTile[] = [
    { label: 'Total Outstanding', value: formatMoney(total, { symbol: true }), icon: 'payments', tone: 'brand', meta: 'Patient and insurance combined' },
    { label: 'Patients Owe', value: formatMoney(patient.total, { symbol: true }), icon: 'person', tone: 'info', meta: `${share(patient.total)}% of the total` },
    { label: 'Insurance Owes', value: formatMoney(insurance.total, { symbol: true }), icon: 'description', tone: 'critical', meta: `${share(insurance.total)}% of the total` },
    // "Over N Days", not "Past 0-N Days": it is what is older than the first column, so a wider column holds less of it.
    { label: `Over ${width} Days`, value: formatMoney(aged, { symbol: true }), icon: 'schedule', tone: aged > 0 ? 'warning' : 'neutral', meta: `${share(aged)}% of the total` },
  ];

  return (
    <Box sx={{ px: { xs: 0, sm: 1 } }}>
      <StatTiles tiles={tiles} columns={4} dense slider />
      {total > 0 && (
        <Box sx={{ mt: 2, mb: 3 }}>
          <Box role="img" aria-label={`Patients owe ${share(patient.total)}%, insurance owes ${share(insurance.total)}%`} sx={{ display: 'flex', height: 10, borderRadius: '999px', overflow: 'hidden', backgroundColor: palette.neutral['10'] }}>
            <Box sx={{ width: `${(patient.total / total) * 100}%`, backgroundColor: SERIES[0].color }} />
            <Box sx={{ width: `${(insurance.total / total) * 100}%`, backgroundColor: SERIES[1].color }} />
          </Box>
        </Box>
      )}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 2 }}>
        <Box>
          <Typography sx={{ fontSize: 15, fontWeight: 600, color: palette.text.primary }}>Due Payments</Typography>
          <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>What is still owed, by how long it has been open</Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 2 }} aria-label="Legend">
          {SERIES.map((s) => (
            <Box key={s.key} sx={{ display: 'flex', alignItems: 'center', gap: 0.75, fontSize: 14, color: palette.text.primary }}>
              <Box sx={{ width: 14, height: 14, borderRadius: '3px', backgroundColor: s.color }} />
              {s.label}
            </Box>
          ))}
        </Box>
      </Box>

      <Box sx={{ overflowX: 'auto' }}>
        <Box sx={{ minWidth: 640, display: 'grid', gridTemplateColumns: '72px 1fr', gridTemplateRows: `${PLOT_HEIGHT}px auto`, columnGap: 1 }}>
          {/* Y axis */}
          <Box sx={{ position: 'relative' }}>
            {ticks.map((t) => (
              <Typography key={t} sx={{ position: 'absolute', right: 0, bottom: pct(t), transform: 'translateY(50%)', fontSize: 14, color: palette.text.secondary }}>
                {compact(t)}
              </Typography>
            ))}
          </Box>

          {/* Plot */}
          <Box sx={{ position: 'relative', borderBottom: `1px solid ${palette.neutral['20']}` }}>
            {ticks.slice(1).map((t) => (
              <Box key={t} sx={{ position: 'absolute', left: 0, right: 0, bottom: pct(t), borderTop: `1px dashed ${palette.neutral['20']}` }} />
            ))}
            <Box sx={{ position: 'absolute', inset: 0, display: 'flex' }}>
              {groups.map((g) => (
                <Box
                  key={g.label}
                  sx={{
                    flex: 1, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: '6px',
                    ...(g.total && { borderLeft: `1px solid ${palette.neutral['10']}`, backgroundColor: palette.secondary['10'], borderRadius: '8px 8px 0 0' }),
                    '&:hover > *': { opacity: 0.55 }, '& > *:hover': { opacity: 1 },
                  }}
                >
                  {g.values.map((value, i) => (
                    <Tooltip key={SERIES[i].key} title={`${SERIES[i].label} · ${g.label}: ${formatMoney(value, { symbol: true })}`} placement="top" arrow>
                      <Box sx={{ position: 'relative', width: 'clamp(22px, 4.4vw, 80px)', height: pct(value), minHeight: value > 0 ? 2 : 0, backgroundColor: SERIES[i].color, borderRadius: '6px 6px 0 0', cursor: 'default', transition: 'opacity 150ms' }}>
                        <Typography sx={{ position: 'absolute', bottom: '100%', left: '50%', transform: 'translateX(-50%)', mb: 0.5, fontSize: 15, fontWeight: 700, color: palette.text.primary, whiteSpace: 'nowrap' }}>
                          {compact(value)}
                        </Typography>
                      </Box>
                    </Tooltip>
                  ))}
                </Box>
              ))}
            </Box>
          </Box>

          {/* X axis */}
          <Box />
          <Box sx={{ display: 'flex', pt: 1 }}>
            {groups.map((g) => (
              <Typography key={g.label} sx={{ flex: 1, textAlign: 'center', fontSize: 15, fontWeight: g.total ? 700 : 500, color: g.total ? palette.text.primary : palette.text.secondary }}>
                {g.label}
              </Typography>
            ))}
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
