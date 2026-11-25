import { Attachment } from './attachment.model';

export interface CustomerTenderItem {
  id?: number;
  customer_tender_id?: number;
  sr_no?: number;
  item_code?: string;
  description: string;
  unit?: string;
  quantity: string | number;
  unit_price?: string | number;
}

export interface CustomerTender {
  id: number;
  project_id: number;
  customer_id: number;
  customer_name?: string;
  officer_name?: string;
  email?: string;
  address?: string;
  website?: string;
  contact_number?: string;
  tender_title: string;
  tender_no: string;
  tender_issue_date: string;
  opening_date_time?: string;
  closing_date_time?: string;
  tender_fee?: number | string;
  validity?: string;
  delivery_terms?: string;
  delivery_period?: string;
  payment_terms?: string;
  warranty_period?: string;
  remark?: string;
  remarks?: Array<{ remark: string }> | string[];
  attachments?: Attachment[];
  items?: CustomerTenderItem[];
  created_at?: string;
  updated_at?: string;
}

export interface CustomerTenderCreateInput {
  project_id: number;
  customer_id?: number;
  customer_name?: string;
  officer_name?: string;
  email?: string;
  address?: string;
  website?: string;
  contact_number?: string;
  tender_title: string;
  tender_no: string;
  tender_issue_date: string;
  opening_date_time?: string;
  closing_date_time?: string;
  tender_fee?: number | string;
  validity?: string;
  delivery_terms?: string;
  delivery_period?: string;
  payment_terms?: string;
  warranty_period?: string;
  remark?: string;
  remarks?: Array<{ remark: string }> | string[];
  items: CustomerTenderItem[];
}

export type CustomerTenderUpdateInput = Partial<CustomerTenderCreateInput>;

export type PacTender = CustomerTender;
export type PacTenderCreateInput = CustomerTenderCreateInput;
export type PacTenderUpdateInput = CustomerTenderUpdateInput;
export type PacTenderItem = CustomerTenderItem;
