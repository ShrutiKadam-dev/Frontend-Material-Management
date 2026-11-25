import { Attachment } from './attachment.model';

export interface CustomsClearanceItem {
  id?: number;
  sr_no?: number;
  description: string;
  amount?: number | string;
}

export interface CustomsClearance {
  id: number;
  project_id: number;
  freight_forwarder_name?: string | null;
  cha_name?: string | null;
  invoice_no?: string | null;
  invoice_date?: string | null;
  invoice_amount?: number | null;
  payment_date?: string | null;
  payment_amount?: number | null;
  items?: CustomsClearanceItem[];
  remark?: string | null;
  remarks?: Array<{ remark: string }> | string[];
  attachments?: Attachment[];
  created_at?: string;
  updated_at?: string;
}

export interface CustomsClearanceCreateInput {
  project_id: number;
  freight_forwarder_name?: string;
  cha_name?: string;
  invoice_no?: string;
  invoice_date?: string;
  invoice_amount?: number;
  payment_date?: string;
  payment_amount?: number;
  items?: CustomsClearanceItem[];
  remark?: string;
  remarks?: Array<{ remark: string }> | string[];
}

export type CustomsClearanceUpdateInput = Partial<CustomsClearanceCreateInput>;
