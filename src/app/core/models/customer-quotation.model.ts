import { Attachment } from './attachment.model';

export interface CustomerQuotationItem {
  id?: number;
  cost_sheet_item_id?: number;
  sr_no?: number;
  description: string;
  hsn_sac?: string;
  quantity: string | number;
  unit_price?: string | number;
  total_amount?: string | number;
  customs_duty_rate?: number;
}

export interface CustomerQuotation {
  id: number;
  project_id: number;
  customer_id: number;
  customer_name?: string;
  quotation_no: string;
  quotation_date: string;
  quotation_value: string;
  currency?: string;
  gst_pct?: number;
  gst_amount?: number;
  total_net_amount?: number;
  total_gross_amount?: number;
  quotation_validity: string;
  incoterms?: string;
  payment_terms?: string;
  delivery_period?: string;
  remark?: string;
  remarks?: Array<{ remark: string }> | string[];
  attachments: Attachment[];
  items: CustomerQuotationItem[];
  created_at?: string;
  updated_at?: string;
}

export interface CustomerQuotationCreateInput {
  project_id: number;
  customer_id?: number;
  customer_name?: string;
  quotation_no: string;
  quotation_date: string;
  quotation_value: string;
  currency?: string;
  gst_pct?: number;
  gst_amount?: number;
  total_net_amount?: number;
  total_gross_amount?: number;
  quotation_validity: string;
  incoterms?: string;
  payment_terms?: string;
  delivery_period?: string;
  remark?: string;
  remarks?: Array<{ remark: string }> | string[];
  items: CustomerQuotationItem[];
}

export type CustomerQuotationUpdateInput = Partial<CustomerQuotationCreateInput>;
