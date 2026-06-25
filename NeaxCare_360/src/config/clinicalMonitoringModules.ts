import type { LucideIcon } from 'lucide-react';
import {
  LayoutDashboard,
  Activity,
  BellRing,
  History,
  FileBarChart,
} from 'lucide-react';

export type ClinicalMonitoringPath =
  | 'cms-icu-dashboard'
  | 'cms-live-monitoring'
  | 'cms-critical-alerts'
  | 'cms-vital-history'
  | 'cms-reports';

export interface ClinicalMonitoringModuleConfig {
  path: ClinicalMonitoringPath;
  label: string;
  icon: LucideIcon;
  description?: string;
}

export const CLINICAL_MONITORING_MODULES: ClinicalMonitoringModuleConfig[] = [
  {
    path: 'cms-icu-dashboard',
    label: 'ICU Dashboard',
    icon: LayoutDashboard,
    description: 'Centralized ICU patient monitoring overview',
  },
  {
    path: 'cms-live-monitoring',
    label: 'Live Monitoring',
    icon: Activity,
    description: 'Real-time patient vital signs streaming',
  },
  {
    path: 'cms-critical-alerts',
    label: 'Critical Alerts',
    icon: BellRing,
    description: 'Threshold-based critical patient alerts',
  },
  {
    path: 'cms-vital-history',
    label: 'Vital History',
    icon: History,
    description: 'Historical vital trends and comparisons',
  },
  {
    path: 'cms-reports',
    label: 'Reports',
    icon: FileBarChart,
    description: 'Clinical monitoring reports and exports',
  },
];
