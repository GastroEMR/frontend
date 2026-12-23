import type { ComponentType } from 'react';
import type { SvgIconProps } from '@mui/material';
import PersonOutlineOutlinedIcon from '@mui/icons-material/PersonOutlineOutlined';
import MailOutlineIcon from '@mui/icons-material/MailOutline';
import Diversity3OutlinedIcon from '@mui/icons-material/Diversity3Outlined';
import WarningAmberOutlinedIcon from '@mui/icons-material/WarningAmberOutlined';
import VaccinesOutlinedIcon from '@mui/icons-material/VaccinesOutlined';
import BiotechOutlinedIcon from '@mui/icons-material/BiotechOutlined';
import MonitorHeartOutlinedIcon from '@mui/icons-material/MonitorHeartOutlined';
import HealingOutlinedIcon from '@mui/icons-material/HealingOutlined';
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined';
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined';

/**
 * The sections in the order the paper asks them — the rail, the jump menu
 * and the body all read this. The icon is the section's mark in the rail
 * and on its card head, so a reader scanning ten headings finds the one
 * they want by shape before they read it.
 */
export const INTERVIEW_SECTIONS: readonly {
  id: 'patient' | 'email' | 'demographics' | 'allergies' | 'immunizations' | 'studies' | 'conditions' | 'procedures' | 'social' | 'consents';
  label: string;
  Icon: ComponentType<SvgIconProps>;
}[] = [
  { id: 'patient', label: 'Patient Information', Icon: PersonOutlineOutlinedIcon },
  { id: 'email', label: 'Email', Icon: MailOutlineIcon },
  { id: 'demographics', label: 'Demographics', Icon: Diversity3OutlinedIcon },
  { id: 'allergies', label: 'Allergies', Icon: WarningAmberOutlinedIcon },
  { id: 'immunizations', label: 'Immunizations', Icon: VaccinesOutlinedIcon },
  { id: 'studies', label: 'Diagnostic Studies/Tests', Icon: BiotechOutlinedIcon },
  { id: 'conditions', label: 'Past or Present Medical Conditions', Icon: MonitorHeartOutlinedIcon },
  { id: 'procedures', label: 'Previous Procedures', Icon: HealingOutlinedIcon },
  { id: 'social', label: 'Social History', Icon: GroupsOutlinedIcon },
  { id: 'consents', label: 'Consents', Icon: FactCheckOutlinedIcon },
];

export type InterviewSectionId = (typeof INTERVIEW_SECTIONS)[number]['id'];

