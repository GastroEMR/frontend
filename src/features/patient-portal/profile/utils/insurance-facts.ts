import { formatMoney } from '../../../../lib/formatters';

/**
 * Turning a policy into the pairs a card actually prints.
 *
 * Pure, and in its own file, so the rule that decides what is HIDDEN has a test
 * — `vitest.config.ts` only picks up `*.test.ts`, and the tab that uses these
 * is a `.tsx`.
 */

/** One `label, value` pair. A blank value means "we do not hold this". */
export type Fact = [label: string, value: string];

/**
 * "$25.00 / $50.00" — the two figures the card prints, joined.
 *
 * WITH the currency mark. It was rendering as a bare "25.00 / 50.00", which is
 * a pair of numbers under a label rather than an amount of money — the reader
 * has to supply the currency themselves, and a copay is exactly the figure
 * somebody wants to read at a glance.
 */
export function copay(office: string | null, specialist: string | null): string {
  return [office, specialist]
    .filter((value): value is string => Boolean(value))
    .map((value) => formatMoney(Number(value), { symbol: true }))
    .join(' / ');
}

/**
 * The pairs that actually have something to say.
 *
 * THE SCREEN USED TO PRINT ELEVEN FIELDS AND SIX EM DASHES. A dash is the right
 * answer for a field somebody expects to find — it says "we asked, and there is
 * nothing" rather than looking like a rendering fault. It is the wrong answer
 * for half a card, because the reader then has to scan every row to discover
 * that most are empty, and the two facts they came for are buried among them.
 *
 * So the rule splits: the few facts a policy is USELESS without (member ID,
 * group, validity) keep their dash and their fixed place, and everything
 * optional appears only when the practice holds it.
 */
export function present(facts: Fact[]): Fact[] {
  return facts.filter(([, value]) => Boolean(value?.trim()));
}
