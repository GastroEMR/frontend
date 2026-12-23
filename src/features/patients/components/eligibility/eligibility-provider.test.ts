import { describe, expect, it } from 'vitest';
import { ApiError } from '../../../../api/client';
import type { AppointmentList } from '../../../../sdk/schemas';
import { activeVisit, isProviderError } from './eligibility-provider';

const visit = (code: string, uuid: string) => ({ uuid, status: { system_code: code } }) as unknown as AppointmentList;

describe('activeVisit', () => {
  it('takes the first visit still on the books, a rescheduled one included', () => {
    expect(activeVisit([visit('cancelled', 'a'), visit('confirmed', 'c'), visit('scheduled', 'd')])).toBe('c');
    expect(activeVisit([visit('no_show', 'a'), visit('rescheduled', 'b')])).toBe('b');
    expect(activeVisit([visit('completed', 'a'), visit('reschedule_req', 'b')])).toBe('b');
  });

  it('is null when no visit is active', () => {
    expect(activeVisit([visit('completed', 'a'), visit('no_show', 'b')])).toBeNull();
    expect(activeVisit([])).toBeNull();
  });
});

describe('isProviderError', () => {
  it('is true only for a refusal of the provider', () => {
    expect(isProviderError(new ApiError(400, { provider: ['Select a Provider.'] }))).toBe(true);
    expect(isProviderError(new ApiError(400, { provider: 'Enter a valid NPI on the provider before checking eligibility.' }))).toBe(true);
    expect(isProviderError(new ApiError(400, { date: ['Enter a valid Date.'] }))).toBe(false);
    expect(isProviderError(new ApiError(502, { detail: 'Claim.MD could not be reached.' }))).toBe(false);
    expect(isProviderError(new ApiError(502, {
      code: 'CLAIMMD_ERROR', detail: 'Claim.MD: Provider record must be approved before eligibility can be processed.',
    }))).toBe(true);
    expect(isProviderError(new ApiError(502, { code: 'CLAIMMD_ERROR', detail: 'Claim.MD: Invalid member ID.' }))).toBe(false);
  });

  it("is true when Claim.MD refuses the provider's NPI (QA: scheduling check)", () => {
    expect(isProviderError(new ApiError(502, {
      code: 'CLAIMMD_ERROR', detail: 'Claim.MD: ERROR- NPI number does not exist in NPPES database.',
    }))).toBe(true);
    // "npi" only as a word: a payer message that merely contains the letters is not a provider refusal.
    expect(isProviderError(new ApiError(502, { code: 'CLAIMMD_ERROR', detail: 'Claim.MD: Snapinput timeout.' }))).toBe(false);
  });
});
