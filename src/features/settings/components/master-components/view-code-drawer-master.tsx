import { Box } from '@mui/material';
import type { Code } from '../../../../sdk/schemas';
import { formatDate, formatMoney } from '../../../../lib/formatters';
import { UNIT_OF_MEASURE_OPTIONS } from '../../constants/master-constants/master-constants';
import { toRecordStatus } from '../../hooks/master-hooks/master-use-codes-table';
import MasterDetailDrawer, { DetailHeader, DetailRow, DetailSection } from '../settings-detail-drawer';
import StatusChip from './master-status-chip';

export interface ViewCodeDrawerProps {
  /** The row to show. `null` closes the drawer — there is nothing to display. */
  code: Code | null;
  onClose: () => void;
}

/** `null` for an absent money string, so `DetailRow` shows its dash. */
const money = (value: string | null | undefined) =>
  value == null || value === '' ? null : formatMoney(Number(value), { symbol: true });

/** The dropdown's label for a unit code; the bare code if the list lacks it. */
const unitLabel = (value: string | undefined) =>
  UNIT_OF_MEASURE_OPTIONS.find((o) => o.value === value)?.label ?? value;

/**
 * Read-only detail view for a single master code, laid out like every other
 * master detail drawer: the identity up top, the details in a card below.
 *
 * A CPT carries everything its form asks for — modifiers, medication, the fee
 * history and payer allowed amounts — so the view shows all of it; ICD-10 is
 * code + description.
 */
export default function ViewCodeDrawerMaster({ code, onClose }: ViewCodeDrawerProps) {
  const isCpt = code?.code_type === 'CPT';

  return (
    <MasterDetailDrawer
      open={code !== null}
      title={isCpt ? 'Procedure Details' : 'ICD-10 Code Details'}
      onClose={onClose}
      width={{ xs: '100vw', sm: '440px', md: '480px' }}
    >
      {code && (
        <>
          <DetailHeader
            title={code.code}
            subtitle={isCpt ? code.category_display : 'ICD-10'}
            status={<StatusChip status={toRecordStatus(code)} />}
          />

          <DetailSection title={isCpt ? 'CPT Code' : 'ICD-10 Code'}>
            <DetailRow label="Description">{code.description}</DetailRow>
            {isCpt && (
              <>
                {/* The column stores the claim slots comma-joined; shown
                    dash-separated so "26 - LT" reads as two modifiers. */}
                <DetailRow label="Modifier">{code.modifier?.split(',').join(' - ')}</DetailRow>
                <DetailRow label="Category">{code.category_display}</DetailRow>
              </>
            )}
          </DetailSection>

          {isCpt && (
            <>
              <DetailSection title="Medication">
                <DetailRow label="NDC Number">{code.ndc_number}</DetailRow>
                <DetailRow label="Quantity">{code.quantity}</DetailRow>
                <DetailRow label="Unit of Measure">{unitLabel(code.unit_of_measure)}</DetailRow>
                <DetailRow label="Base Units">{code.base_units}</DetailRow>
                <DetailRow label="WRVU">{code.work_rvu}</DetailRow>
              </DetailSection>

              <DetailSection title="Fee Schedule">
                {code.fees?.length ? (
                  code.fees.map((fee) => (
                    <DetailRow key={fee.uuid} label={formatDate(fee.effective_date)}>
                      <Box component="span" sx={{ display: 'block' }}>
                        Professional: {money(fee.professional_fee) ?? '—'}
                      </Box>
                      <Box component="span" sx={{ display: 'block' }}>
                        Facility: {money(fee.facility_fee) ?? '—'}
                      </Box>
                    </DetailRow>
                  ))
                ) : (
                  <DetailRow label="Fees" />
                )}
              </DetailSection>

              <DetailSection title="Payer Allowed Amounts">
                {code.payer_rates?.length ? (
                  code.payer_rates.map((rate, index) => (
                    <DetailRow key={rate.uuid ?? index} label={rate.payer_name}>
                      <Box component="span" sx={{ display: 'block' }}>Payer Type: {rate.payer_type || '—'}</Box>
                      <Box component="span" sx={{ display: 'block' }}>Provider: {rate.provider_name || '—'}</Box>
                      <Box component="span" sx={{ display: 'block' }}>Allowed: {money(rate.allowed_amount) ?? '—'}</Box>
                      <Box component="span" sx={{ display: 'block' }}>
                        Facility Allowed: {money(rate.facility_allowed_amount) ?? 'Same'}
                      </Box>
                      <Box component="span" sx={{ display: 'block' }}>
                        From Date: {formatDate(rate.from_date)}
                      </Box>
                      <Box component="span" sx={{ display: 'block' }}>
                        End Date: {formatDate(rate.end_date)}
                      </Box>
                    </DetailRow>
                  ))
                ) : (
                  <DetailRow label="Rates" />
                )}
              </DetailSection>
            </>
          )}
        </>
      )}
    </MasterDetailDrawer>
  );
}
