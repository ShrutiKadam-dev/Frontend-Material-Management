import { Attachment } from './attachment.model';

export interface PurchaseOrderItem {
  id?: number;
  purchase_order_id?: number;
  sr_no?: number;
  description: string;
  hsn_sac?: string;
  unit?: string;
  quantity: number | string;
  unit_price?: number | string;
  total_price?: number | string;
  delivery_date?: string;
}

export interface LatestBidSubmission {
  gst_pct?: number;
  delivery_terms?: string;
  payment_terms?: string;
  warranty_period?: string;
  items?: Array<{
    sr_no?: number;
    description?: string;
    hsn_sac?: string;
    quantity?: number | string;
    unit_price?: number | string;
    total_amount?: number | string;
  }>;
}

export interface PurchaseOrder {
  id: number;
  project_id: number;
  customer_id?: number;
  customer_name?: string;
  poc_name: string;
  email: string;
  po_no: string;
  po_title: string;
  po_date: string;
  delivery_terms: string;
  payment_terms: string;
  warranty_period: string;
  delivery_date: string;
  gst_rate_pct: number;
  gst_amount?: number;
  total_net_amount: number;
  total_gross_amount?: number;
  total_amount?: number;
  remark?: string;
  remarks?: Array<{ remark: string }> | string[];
  status?: string;
  attachments?: Attachment[];
  items?: PurchaseOrderItem[];
  created_at?: string;
  updated_at?: string;
}

export interface PurchaseOrderCreateInput {
  project_id: number;
  customer_id?: number;
  customer_name?: string;
  poc_name?: string;
  email?: string;
  po_no: string;
  po_title: string;
  po_date: string;
  delivery_terms: string;
  payment_terms: string;
  warranty_period: string;
  delivery_date?: string;
  gst_rate_pct: number;
  gst_amount?: number;
  total_net_amount: number;
  total_gross_amount: number;
  remark?: string;
  remarks?: Array<{ remark: string }> | string[];
  items: PurchaseOrderItem[];
}

export type PurchaseOrderUpdateInput = Partial<PurchaseOrderCreateInput>;
