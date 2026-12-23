/**
 * The feature's address shape <-> the API's nested `address` object.
 *
 * One mapper for every owner (clinician, pharmacy, location, provider rows):
 * the backend keeps a single `addresses` table, so the wire shape is the same
 * everywhere and the feature never spells `address_line1` more than once.
 */
import type { Address as ApiAddress } from '../../sdk/schemas';
import type { PostalAddress } from './types';

/**
 * Feature -> API. Blank strings rather than undefined, so an edit can clear a
 * line. Asserted to the generated type because Orval marks the read-only
 * `uuid` as required even on request bodies; the server assigns it.
 */
export const toApiAddress = (a: PostalAddress): ApiAddress =>
  ({
    address_line1: (a.addressLine1 ?? '').trim(),
    address_line2: (a.addressLine2 ?? '').trim(),
    city: (a.city ?? '').trim(),
    state: (a.state ?? '').trim(),
    zip: (a.zip ?? '').trim(),
  }) as ApiAddress;

/** API -> feature. `''` for every missing line so forms can bind directly. */
export const fromApiAddress = (a: ApiAddress | null | undefined): Required<PostalAddress> => ({
  addressLine1: a?.address_line1 ?? '',
  addressLine2: a?.address_line2 ?? '',
  city: a?.city ?? '',
  state: a?.state ?? '',
  zip: a?.zip ?? '',
});
