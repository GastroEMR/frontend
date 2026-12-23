/** What the main page hands every billing tab. */
export interface BillingTabProps {
  /** The page-header slot the tab renders its own controls into (see `BillingToolbar`). */
  actionsEl: HTMLElement | null;
  /** A write went through. */
  success: (message: string) => void;
  /** A write failed — the API's sentence. */
  error: (message: string) => void;
  /** Switches the page to another tab (`?tab=`). */
  openTab: (tab: string) => void;
}
