import ArticleOutlinedIcon from '@mui/icons-material/ArticleOutlined';
import AssessmentOutlinedIcon from '@mui/icons-material/AssessmentOutlined';
import AutoAwesomeOutlinedIcon from '@mui/icons-material/AutoAwesomeOutlined';
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import LayersOutlinedIcon from '@mui/icons-material/LayersOutlined';
import PersonOutlineOutlinedIcon from '@mui/icons-material/PersonOutlineOutlined';
import type { SettingsCard } from '../types';

/**
 * Settings landing grid contents.
 *
 * Static config, not mock data — these groups are navigation, so they stay
 * client-side even once the individual settings screens are backed by the API.
 * Adding, reordering or removing a group is an edit to this array alone; the
 * page maps over it and the card component takes the values as props.
 *
 * Row paths follow `/settings/<card id>/<slug>` so the group is recoverable
 * from the URL.
 */
export const settingsCards: SettingsCard[] = [
  {
    id: 'appointment',
    title: 'Appointment',
    icon: CalendarMonthOutlinedIcon,
    items: [
      { label: 'Availability', to: '/settings/appointment/availability' },
      { label: 'Appointment Types', to: '/settings/appointment/types' },
      { label: 'Appointment Status', to: '/settings/appointment/status' },
      { label: 'Cancellation Policy', to: '/settings/appointment/cancellation-policy' },
    ],
  },
  {
    id: 'practice',
    title: 'Practice',
    icon: ArticleOutlinedIcon,
    items: [
      { label: 'Profile', to: '/settings/practice/profile' },
      { label: 'Locations', to: '/settings/practice/locations' },
      { label: 'Users', to: '/settings/practice/users' },
      { label: 'Roles & Permissions', to: '/settings/practice/roles' },
      { label: 'Print Configuration', to: '/settings/practice/print-configuration' },
    ],
  },
  {
    id: 'provider',
    title: 'Provider',
    icon: PersonOutlineOutlinedIcon,
    items: [
      { label: 'Profile', to: '/settings/provider/profile' },
      { label: 'Practice', to: '/settings/provider/practice' },
      // { label: 'Notification', to: '/settings/provider/notification' },
      { label: 'Patient Flag', to: '/settings/provider/patient-flag' },
    ],
  },
  {
    id: 'master',
    title: 'Master',
    icon: LayersOutlinedIcon,
    items: [
      { label: 'Data Import', to: '/settings/master/data-import' },
      { label: 'ICD-10 Codes', to: '/settings/master/icd-10-codes' },
      { label: 'Procedure', to: '/settings/master/cpt-codes' },
      { label: 'Payer', to: '/settings/master/payer' },
      { label: 'Instrument', to: '/settings/master/instrument' },
      { label: 'Clinician Directory', to: '/settings/master/clinician-directory' },
      { label: 'Pharmacy', to: '/settings/master/pharmacy' },
      { label: 'Recall Type', to: '/settings/master/recall-type' },
    ],
  },
  // {
  //   id: 'billing',
  //   title: 'Billing',
  //   icon: AttachMoneyOutlinedIcon,
  //   items: [{ label: 'Fee Schedule', to: '/settings/billing/fee-schedule' }],
  // },
  {
    id: 'documents',
    title: 'Documents & Templates',
    icon: DescriptionOutlinedIcon,
    items: [
      { label: 'Note Templates', to: '/settings/documents/note-templates' },
      { label: 'Macros', to: '/settings/documents/macros' },
    ],
  },
  // Change request #43: one page with a tab per report (`settings-reports-page.tsx`), each the existing screen.
  {
    id: 'reports',
    title: 'Reports',
    icon: AssessmentOutlinedIcon,
    items: [
      { label: 'Time Reports', to: '/settings/reports/time-reports' },
      { label: 'Recall Reports', to: '/settings/reports/recall-reports' },
      { label: 'Audit Logs', to: '/settings/reports/audit-logs' },
      { label: 'Complications', to: '/settings/reports/complications' },
    ],
  },
  // A design on sample data: the card is not there in a build on the real API, which has no agents.
  ...(import.meta.env.VITE_USE_DUMMY_DATA === 'true'
    ? [{ id: 'ai-agents', title: 'AI Agents', icon: AutoAwesomeOutlinedIcon, items: [{ label: 'Manage Agents', to: '/settings/ai-agents/manage' }, { label: 'Estimate Rules', to: '/settings/ai-agents/estimate-rules' }, { label: 'Provider Update', to: '/settings/ai-agents/provider-update' }] }]
    : []),
];
