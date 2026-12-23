import { describe, expect, it } from 'vitest';
import { ClaimStatusEnum } from '../../../../sdk/schemas';
import {
  CLAIM_BULK, CLAIM_CHIP_STATUSES, CLAIM_STATUS_LABEL, CLAIM_STATUS_TONE, CLAIM_STATUS_VALUE, TRANSFERABLE_STATUSES,
} from './claims-data';
import { policyLabel, canCreateSecondary, payerOrderLabel, chipOfParam, chipParam, CLAIM_STAGES, claimProgress, eventsByAttempt, eventsByStage, primaryEob } from './claims-data';

describe('primaryEob', () => {
  it('splits the primary EOB into paid, adjusted and the patient share billed to the secondary', () => {
    const { rows, totals } = primaryEob([
      {
        uuid: 'a', procedure_code: '45378', charge: '500.00', primary_paid: '300.00',
        primary_adjustments: [{ group: 'CO', code: '45', amount: '100.00' }, { group: 'PR', code: '2', amount: '100.00' }],
      },
      { uuid: 'b', procedure_code: '88305', charge: '200.00', primary_paid: null, primary_adjustments: null },
    ]);
    expect(rows[0]).toMatchObject({ paid: 300, adjusted: 100, patientResponsibility: 100, billedToSecondary: 100, reasons: 'CO-45 $100.00, PR-2 $100.00' });
    expect(rows[1]).toMatchObject({ paid: 0, adjusted: 0, patientResponsibility: 0, billedToSecondary: 200, reasons: '' });
    expect(totals).toEqual({
      billedOnPrimary: 700, notSent: 0, charge: 700, paid: 300, adjusted: 100, patientResponsibility: 100, billedToSecondary: 300,
    });
  });

  it('shows per code what the primary billed, what was not sent (CO-45) and what is raised to the secondary', () => {
    // CLM-000295 from CLM-000294: 45349 billed 100.00 on the primary, CO-45 20.00 left off, 80.00 raised to Aetna.
    const { rows, totals } = primaryEob(
      [{
        uuid: 'a', line_number: 1, procedure_code: '45349', charge: '80.00', primary_paid: '65.00',
        primary_adjustments: [{ group: 'PR', code: '2', amount: '10.00' }, { group: 'PR', code: '3', amount: '5.00' }],
      }],
      [{ line_number: 1, charge: '80.00', not_sent: [{ group: 'CO', code: '45', amount: '20.00' }] }],
    );
    expect(rows[0]).toMatchObject({ billedOnPrimary: 100, notSent: 20, notSentText: 'CO-45 $20.00', charge: 80, billedToSecondary: 15 });
    expect([totals.billedOnPrimary, totals.notSent, totals.charge]).toEqual([100, 20, 80]);
  });
});

describe('policyLabel', () => {
  it('names the payer, coverage order, plan and member ID — the plan too, as the side panel shows it', () => {
    expect(policyLabel({ payer_name: 'Aetna Better Health IL', coverage_order: 'PRIMARY', insurance_plan: 'Premier Plan MMAI', member_id: 'M12' }))
      .toBe('Aetna Better Health IL · PRIMARY · Premier Plan MMAI · ID M12');
    // A policy with no plan or member ID leaves those out, with no stray separators.
    expect(policyLabel({ payer_name: 'Aetna', coverage_order: 'SECONDARY', insurance_plan: '', member_id: '' })).toBe('Aetna · SECONDARY');
  });
});

describe('claim status labels', () => {
  it.each(Object.values(ClaimStatusEnum))('labels %s with a toned status', (status) => {
    const label = CLAIM_STATUS_LABEL[status];
    expect(label).toBeTruthy();
    expect(CLAIM_STATUS_TONE[label]).toBeDefined();
    expect(CLAIM_STATUS_VALUE[label]).toBe(status);
  });

  it('gives every chip a backend status', () => {
    for (const chip of CLAIM_CHIP_STATUSES) expect(CLAIM_STATUS_VALUE[chip]).toBeDefined();
  });

  it('leaves the payer\'s refusals to Remits', () => {
    expect(CLAIM_STATUS_VALUE.Denied).toBe(ClaimStatusEnum.denied);
    expect(CLAIM_STATUS_VALUE.Rejected).toBe(ClaimStatusEnum.rejected);
    expect(CLAIM_CHIP_STATUSES).not.toContain('Denied');
  });

  it('transfers to the patient only from denied and processed claims', () => {
    expect(TRANSFERABLE_STATUSES).toEqual([ClaimStatusEnum.denied, ClaimStatusEnum.processed]);
  });

  it('has no batch verb on CH Accepted — Claim.MD forwards to the payer itself', () => {
    expect(CLAIM_BULK).toEqual({ 'New': 'Submit to Scrub', 'Ready to Submit': 'Submit to Clearing House' });
  });
});

describe('claimProgress', () => {
  it('places every status on the road, flagging the ones that need the biller', () => {
    for (const status of Object.values(ClaimStatusEnum)) {
      expect(claimProgress(status).step).toBeLessThan(CLAIM_STAGES.length);
    }
    expect(claimProgress('submitted')).toEqual({ step: 2, stuck: false });
    expect(claimProgress('ch_rejected')).toEqual({ step: 3, stuck: true });
    // Sent again: waits on the Submitted step until Claim.MD answers (then CH Accepted / CH Rejected).
    expect(claimProgress('resubmitted')).toEqual({ step: 2, stuck: false });
    expect(claimProgress('closed')).toEqual({ step: CLAIM_STAGES.length - 1, stuck: false });
  });
});

describe('eventsByStage', () => {
  it('puts each event on the stage of the status it left, oldest first', () => {
    const newestFirst = [
      { kind: 'clearinghouse', status: 'ch_accepted', id: 4 },
      { kind: 'scrubbed', status: 'ready', id: 3 },
      { kind: 'scrubbed', status: 'scrub_error', id: 2 },
      { kind: 'created', status: 'new', id: 1 },
      { kind: 'note', status: '', id: 0 },
    ];
    const stages = eventsByStage(newestFirst, 'ch_accepted');
    expect(stages.map((events) => events.map((e) => e.id))).toEqual([[1], [2, 3], [], [0, 4], [], [], []]);
  });
});

describe('eventsByAttempt', () => {
  const e = (id: number, kind: string, status: string) => ({ id, kind, status });
  // CLM-000185 as recorded: sent, rejected, edited, sent again, rejected, edited (not sent yet).
  const chronological = [
    e(1, 'created', 'new'), e(2, 'note', 'new'), e(3, 'scrubbed', 'ready'), e(4, 'submitted', 'submitted'),
    e(5, 'clearinghouse', 'ch_rejected'), e(6, 'clearinghouse', 'submitted'), e(7, 'note', 'ch_rejected'), e(8, 'scrubbed', 'ready'),
    e(9, 'submitted', 'submitted'), e(10, 'clearinghouse', 'ch_rejected'), e(11, 'note', 'ch_rejected'),
  ];
  const ids = (attempts: { id: number }[][]) => attempts.map((attempt) => attempt.map((event) => event.id));

  it('starts a new attempt with the fix that follows a rejection', () => {
    expect(ids(eventsByAttempt([...chronological].reverse()))).toEqual([[1, 2, 3, 4, 5, 6], [7, 8, 9, 10], [11]]);
  });

  it('keeps notes after an accepted send in that attempt', () => {
    const accepted = [e(1, 'created', 'new'), e(2, 'submitted', 'submitted'), e(3, 'clearinghouse', 'ch_accepted'), e(4, 'note', 'ch_accepted')];
    expect(ids(eventsByAttempt([...accepted].reverse()))).toEqual([[1, 2, 3, 4]]);
  });
});

describe('claim status chips in the URL', () => {
  it('writes a chip as lower-case words joined by underscores, and reads it back', () => {
    expect(chipParam('Ready to Submit')).toBe('ready_to_submit');
    for (const label of CLAIM_CHIP_STATUSES) expect(chipOfParam(chipParam(label))).toBe(label);
  });

  it('falls back to All for no status, or one that is not a chip', () => {
    expect(chipOfParam(null)).toBe('all');
    expect(chipOfParam('')).toBe('all');
    expect(chipOfParam('paid')).toBe('all');
  });
});

describe('payerOrderLabel', () => {
  it('reads the claim order', () => {
    expect(payerOrderLabel({ payer_order: 'primary', policy_order: 'PRIMARY' })).toBe('Primary');
    expect(payerOrderLabel({ payer_order: 'secondary', policy_order: 'SECONDARY' })).toBe('Secondary');
  });

  it('reads Secondary for a first claim billed to the secondary policy (primary expired)', () => {
    expect(payerOrderLabel({ payer_order: 'primary', policy_order: 'SECONDARY' })).toBe('Secondary');
  });
});

describe('canCreateSecondary', () => {
  it('offers it on a processed claim that billed the primary policy', () => {
    expect(canCreateSecondary({ status: 'processed', payer_order: 'primary', policy_order: 'PRIMARY' })).toBe(true);
    expect(canCreateSecondary({ status: 'submitted', payer_order: 'primary', policy_order: 'PRIMARY' })).toBe(false);
  });

  it('never after a claim already billed to the secondary policy', () => {
    expect(canCreateSecondary({ status: 'processed', payer_order: 'primary', policy_order: 'SECONDARY' })).toBe(false);
    expect(canCreateSecondary({ status: 'closed', payer_order: 'secondary', policy_order: 'SECONDARY' })).toBe(false);
  });
});
