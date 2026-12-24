import { Attachment } from './attachment.model';

export interface BidSubmissionItem {
  id?: number;
  bid_submission_id?: number;
  sr_no?: number;
  description: string;
  hsn_sac?: string;
  quantity: number | string;
  unit_price?: number | string;
  total_amount?: number | string;
}

export interface BidSubmission {
  id: number;
  project_id: number;
  customer_id: number;
  customer_name?: string;
  tender_id?: number;
  tender_title?: string;
  tender_no?: string;
  tender_issue_date?: string;
  closing_date_time?: string;
  opening_date_time?: string;
  total_no_corrigendum_issued?: number;
  bid_validity?: string;
  delivery_terms?: string;
  delivery_period?: string;
  payment_terms?: string;
  warranty_period?: string;
  bid_submission_date: string;
  gst_pct?: number;
  gst_amount?: number;
  total_net_amount?: number;
  total_gross_amount?: number;
  total_amount?: number;
  status?: string;
  remark?: string;
  remarks?: Array<{ remark: string }> | string[];
  attachments?: Attachment[];
  items?: BidSubmissionItem[];
  created_at?: string;
  updated_at?: string;
}

export interface BidSubmissionCreateInput {
  project_id: number;
  customer_id?: number;
  customer_name?: string;
  tender_id?: number;
  tender_title?: string;
  tender_no?: string;
  tender_issue_date?: string;
  closing_date_time?: string;
  opening_date_time?: string;
  total_no_corrigendum_issued?: number;
  bid_validity?: string;
  delivery_terms?: string;
  delivery_period?: string;
  payment_terms?: string;
  warranty_period?: string;
  bid_submission_date: string;
  gst_pct?: number;
  gst_amount?: number;
  total_net_amount?: number;
  total_gross_amount?: number;
  total_amount?: number;
  remark?: string;
  remarks?: Array<{ remark: string }> | string[];
  items: BidSubmissionItem[];
}

export type BidSubmissionUpdateInput = Partial<BidSubmissionCreateInput>;
