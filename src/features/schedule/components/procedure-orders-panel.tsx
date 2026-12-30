import { useEffect, useEffectEvent, useState } from 'react';
import { Box, Typography } from '@mui/material';
import { useSearchParams } from 'react-router-dom';
import { DataTable, PillTabs, type DataTableColumn } from '../../../components/common';
import dayjs from '../../../lib/dayjs';
import { DATE_FORMAT, formatDateTime } from '../../../lib/formatters';
import { AgentPill, TonePill } from '../../referrals/components/referral-badges';
import { headingSx, quietSx } from '../../referrals/components/referral-fax-agent-styles';
import type { ProcedureOrder } from '../data/procedure-orders-data';
import { isCleared, LIST, ORDER_BADGE, ORDERS, useProcedureOrders, type OrderStatus } from '../hooks/use-procedure-orders';
import { visitHeadSx } from './coverage-run-styles';
import AgentModeNote from '../../settings/components/agent-mode-note';
import ProcedureOrderDetail from './procedure-order-detail';

type View = 'all' | 'clearance' | 'ready' | 'alone' | 'offered' | 'call' | 'booked';
const VIEWS: { value: View; label: string; has?: OrderStatus[] }[] = [
  { value: 'all', label: 'All' },
  { value: 'clearance', label: 'Needs clearance', has: ['clearance'] },
  { value: 'ready', label: 'Ready to offer', has: ['ready'] },
  { value: 'alone', label: 'Sent by agent', has: ['alone'] },
  { value: 'offered', label: 'Waiting', has: ['offered'] },
  { value: 'call', label: 'Needs a person', has: ['person', 'failed', 'noreply', 'prep', 'answer'] },
  { value: 'booked', label: 'Booked', has: ['booked', 'prep', 'answer'] },
];

/** The open order, in the URL so Back returns to the list. */
const ORDER_PARAM = 'order';
const LOAD_MS = 900;

/**
 * To schedule: ordered procedures that have no time yet, with how far the agent got. A design on sample orders
 * (`data/procedure-orders-data.ts`).
 */
export default function ProcedureOrdersPanel({ searchTerm, onSuccess }: { searchTerm: string; onSuccess: (message: string) => void }) {
  const run = useProcedureOrders();
  const [view, setView] = useState<View>('all');
  const [params, setParams] = useSearchParams();
  const open = ORDERS.find(({ id }) => id === params.get(ORDER_PARAM));
  const show = (id?: string) => setParams((current) => {
    if (id) current.set(ORDER_PARAM, id); else current.delete(ORDER_PARAM);
    return current;
  });

  const loading = !run.state.opened[LIST];
  const loaded = useEffectEvent(() => run.open(LIST));
  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(() => loaded(), LOAD_MS);
    return () => clearTimeout(timer);
  }, [loading]);

  if (open) return <ProcedureOrderDetail key={open.id} order={open} run={run} onBack={() => show()} onSuccess={onSuccess} />;

  const has = VIEWS.find(({ value }) => value === view)?.has;
  const rows = ORDERS.filter((order) => (!has || has.includes(run.statusOf(order)))
    && `${order.name} ${order.mrn} ${order.provider}`.toLowerCase().includes(searchTerm.toLowerCase()));

  const columns: DataTableColumn<ProcedureOrder>[] = [
    {
      id: 'patient', label: 'Patient', width: '17%',
      render: (order) => (
        <>
          <Box
            component="button"
            type="button"
            onClick={(event) => { event.stopPropagation(); show(order.id); }}
            sx={{ p: 0, border: 0, background: 'none', font: 'inherit', fontWeight: 600, color: 'primary.main', cursor: 'pointer', textAlign: 'left' }}
          >
            {order.name}
          </Box>
          <Box sx={quietSx}>MRN {order.mrn}</Box>
          {order.later ? <Box sx={quietSx}>{order.later}</Box> : null}
        </>
      ),
    },
    { id: 'type', label: 'Procedure', width: '19%', render: (order) => <>{order.type}<Box sx={quietSx}>{order.reason}</Box></> },
    { id: 'ordered', label: 'Ordered', width: '14%', render: (order) => <>{dayjs().subtract(order.orderedDaysAgo, 'day').format(DATE_FORMAT)}<Box sx={quietSx}>{order.provider}</Box></> },
    { id: 'medical', label: 'Clinician check', width: '10%', render: (order) => (isCleared(order, run.progressOf(order)).medical ? 'Clear' : <strong>To clear</strong>) },
    { id: 'insurance', label: 'Insurance', width: '10%', render: (order) => (isCleared(order, run.progressOf(order)).insurance ? 'Clear' : <strong>To clear</strong>) },
    {
      id: 'time', label: 'Time', width: '15%',
      render: (order) => {
        const { booked } = run.progressOf(order);
        if (booked) return formatDateTime(booked.start);
        const count = run.timesOf(order).length;
        return run.statusOf(order) === 'clearance' ? '—' : `${count} open ${count === 1 ? 'time' : 'times'}`;
      },
    },
    { id: 'status', label: 'Agent', width: '15%', render: (order) => <AgentPill {...ORDER_BADGE[run.statusOf(order)]} /> },
  ];

  return (
    <DataTable<ProcedureOrder>
      ariaLabel="Procedures to schedule"
      columns={columns}
      rows={rows}
      loading={loading}
      getRowKey={(order) => order.id}
      onRowClick={(order) => show(order.id)}
      tableLayout="fixed"
      minWidth={1080}
      fillHeight
      searched={Boolean(searchTerm)}
      filtered={view !== 'all'}
      header={
        <Box sx={{ ...visitHeadSx, p: 0, borderBottom: 0 } as never}>
          <Box sx={{ flex: '1 1 320px' }}>
            <Typography component="h2" sx={headingSx}>Ordered procedures</Typography>
            <Typography sx={quietSx}>The agent finds open times once the clinician check and insurance check are clear. You approve them, unless the agent runs fully autonomous. The patient is told the pre-procedure fee, picks a time and pays the fee.</Typography>
          </Box>
          <TonePill tone="neutral" label="Simulated" />
          <PillTabs value={view} options={VIEWS} onChange={setView} ariaLabel="Procedure order views" />
          <AgentModeNote agent="procedures" name="The scheduling agent" alone="It clears the insurance check when coverage is active and any authorization is on file, and sends the times only when the clinician check and the insurance check are both clear." />
        </Box>
      }
    />
  );
}
