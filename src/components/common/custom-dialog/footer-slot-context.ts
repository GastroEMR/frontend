import { createContext } from 'react';

/** The fixed footer bar of the CustomDialog / CustomDrawer around it; null until it mounts (or outside one). */
export const FooterSlotContext = createContext<HTMLElement | null>(null);
