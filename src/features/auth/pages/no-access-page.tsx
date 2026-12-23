import AccessDenied from '../components/access-denied';

/**
 * What the EHR shell renders instead of a page the signed-in role does not
 * grant — reached by a typed URL, a bookmark, or a role changed mid-session.
 * The navbar has already dropped the section; the API would refuse its data
 * anyway.
 */
export default function NoAccessPage() {
  return <AccessDenied />;
}
