import type { CoverageOrderEnum } from '../../../sdk/schemas';

/** The patient has no policy of this order on file (`insurances[].coverage_order` is the label, e.g. "Primary"). */
export const hasNoPolicy = (insurances: readonly { [key: string]: unknown }[] | undefined, order: CoverageOrderEnum) =>
  insurances !== undefined && !insurances.some((policy) => String(policy.coverage_order ?? '').toUpperCase() === order);

/** The orders the patient has a policy for, of `orders`; undefined while the policies are unread (or refused / failed),
 *  when every order stays offered. */
export const availableOrders = (insurances: readonly { [key: string]: unknown }[] | undefined, orders: readonly CoverageOrderEnum[]) =>
  insurances === undefined ? undefined : orders.filter((order) => !hasNoPolicy(insurances, order));
