import { Attachment } from './attachment.model';

export interface ImportLogistics {
  id: number;
  project_id: number;
  transportation_mode: string;
  lr_rr_awb_no?: string;
  lr_rr_awb_date: string;
  from_location?: string;
  to_location?: string;
  total_transportation_charges?: number | string;
  port_of_discharge?: string;
  remark?: string;
  remarks?: Array<{ remark: string }> | string[];
  attachments?: Attachment[];
  created_at?: string;
  updated_at?: string;
}

export interface ImportLogisticsCreateInput {
  project_id: number;
  transportation_mode: string;
  lr_rr_awb_no?: string;
  lr_rr_awb_date: string;
  from_location?: string;
  to_location?: string;
  total_transportation_charges?: number | string;
  port_of_discharge?: string;
  remark?: string;
  remarks?: Array<{ remark: string }> | string[];
}

export type ImportLogisticsUpdateInput = Partial<ImportLogisticsCreateInput>;
