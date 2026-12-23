import { stateName } from '../../../../lib/us-states';
import type { PortalAddress } from '../../../../sdk/schemas';

/**
 * The address on one line, from the parts the API sends.
 *
 * The API sends parts rather than a formatted string on purpose — display
 * formatting belongs to the client, the same rule that keeps dates ISO across
 * this repo — so composing it is the screen's job, and this is where it lives.
 *
 * Every join drops empties before joining, which is the whole subtlety: a
 * patient with no `line2` must not get "8502 Preston Rd., , Inglewood", and one
 * with no state must not get a stray comma before the zip.
 *
 * The state goes through `stateName` for the same reason the Edit Profile
 * drawer does: a record written before the dropdown existed holds "ND", and
 * printing it raw here would mean the address changed the first time somebody
 * saved an unrelated field. One helper, so read and write agree.
 */
export function formatAddress(address: PortalAddress | undefined): string {
  if (!address) return '';

  const street = [address.line1, address.line2].filter(Boolean).join(', ');
  const region = [address.city, stateName(address.state)].filter(Boolean).join(', ');
  const regionWithZip = [region, address.zip].filter(Boolean).join(' ');

  return [street, regionWithZip].filter(Boolean).join(' ');
}
