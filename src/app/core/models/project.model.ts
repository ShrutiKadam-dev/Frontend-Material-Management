export interface MatchedItem {
  id?: number;
  description?: string;
  quantity?: string | number;
  unit_price?: string | number;
  total_amount?: string | number;
  hsn_sac?: string;
  step_number?: number;
  step_name?: string;
}

export type ProjectStatus = 'in_process' | 'completed' | 'closed_by_client';

export interface ProjectStatusOption {
  label: string;
  value: ProjectStatus;
}

export const PROJECT_STATUS_OPTIONS: readonly ProjectStatusOption[] = [
  { label: 'In Process', value: 'in_process' },
  { label: 'Completed', value: 'completed' },
  { label: 'Closed by Client', value: 'closed_by_client' },
];

export function normalizeProjectStatus(status?: string | null): ProjectStatus {
  const normalized = (status ?? '').toLowerCase().trim().replace(/[\s-]+/g, '_');
  if (normalized === 'completed') {
    return 'completed';
  }
  if (normalized === 'closed_by_client' || normalized === 'closed') {
    return 'closed_by_client';
  }
  return 'in_process';
}

export function getProjectStatusLabel(status?: string | null): string {
  switch (normalizeProjectStatus(status)) {
    case 'completed':
      return 'Completed';
    case 'closed_by_client':
      return 'Closed by Client';
    case 'in_process':
    default:
      return 'In Process';
  }
}

export interface Project {
  id: number;
  project_title: string;
  project_code?: string;
  nickname?: string;
  project_nickname?: string;
  customer_id: number;
  supplier_id: number;
  customer_name?: string;
  supplier_name?: string;
  status?: ProjectStatus | string;
  current_step_number?: number;
  current_step_label?: string;
  current_form_code?: string;
  current_step_date?: string | null;
  current_step_date_label?: string | null;
  step_date?: string | null;
  step_date_label?: string | null;
  total_steps?: number;
  completed_steps_count?: number;
  progress_percentage?: number;
  total_value?: number;
  total_margin?: number;
  currency?: string;
  next_action?: string;
  target_delivery_date?: string | null;
  customer_payment_status?: 'pending' | 'paid' | 'partial' | string;
  supplier_payment_status?: 'pending' | 'paid' | 'partial' | string;
  matched_items?: MatchedItem[];
  items?: MatchedItem[];
  created_at: string;
  updated_at: string;
}

export interface ProjectCreateInput {
  project_title: string;
  project_code?: string;
  nickname?: string;
  project_nickname?: string;
  customer_id: number;
  supplier_id: number;
  currency?: string;
  total_margin?: number;
  target_delivery_date?: string;
}

export interface ProjectUpdateInput {
  project_title: string;
  project_code?: string;
  nickname?: string;
  project_nickname?: string;
  customer_id: number;
  supplier_id: number;
  status?: string;
  currency?: string;
  total_margin?: number;
  target_delivery_date?: string;
}
