import { useOutletContext } from 'react-router-dom';
import type { PatientMeInsurance, PortalPaymentCard } from '../../../sdk/schemas';

/**
 * What the Profile layout hands its tabs.
 *
 * The tabs are CHILD ROUTES, so they cannot take props — and the drawers they
 * open belong to the layout, because the layout owns the tab row those actions
 * live in. `Outlet` context is the router's answer to exactly that, typed here
 * so a tab cannot read a field the layout does not send.
 */
export interface ProfileOutletContext {
  /** Opens the profile drawer — used by the empty emergency-contact state. */
  onEditProfile: () => void;
  /** Opens the insurance drawer, prefilled with this policy. */
  onEditPolicy: (policy: PatientMeInsurance) => void;
  /** Opens the card drawer, prefilled with this card. */
  onEditCard: (card: PortalPaymentCard) => void;
}

export const useProfileOutletContext = () => useOutletContext<ProfileOutletContext>();
