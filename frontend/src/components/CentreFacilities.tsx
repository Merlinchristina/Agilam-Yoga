import { ShieldCheck, Sparkles, Wifi, Wind, Zap, type LucideIcon } from 'lucide-react';

export interface FacilityItem {
  label: string;
  detail: string;
  icon: LucideIcon;
}

export const CENTRE_FACILITIES: FacilityItem[] = [
  {
    label: 'Restroom',
    detail: 'Clean, hygienic, and well-maintained restroom facility for students and visitors.',
    icon: Sparkles,
  },
  {
    label: 'AC',
    detail: 'Air-conditioned practice halls ensuring comfort during every training session.',
    icon: Wind,
  },
  {
    label: 'Inverter Backup',
    detail: 'Uninterrupted power backup so classes and activities continue smoothly.',
    icon: Zap,
  },
  {
    label: 'Internet Facility',
    detail: 'Reliable high-speed internet connectivity supporting learning and centre operations.',
    icon: Wifi,
  },
  {
    label: 'CCTV Surveillance',
    detail: 'Continuous CCTV monitoring across the premises for safety and peace of mind.',
    icon: ShieldCheck,
  },
];
