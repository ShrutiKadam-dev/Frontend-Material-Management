import { Attachment } from './attachment.model';

export interface SupplierInvoiceItem {
  id?: number;
  supplier_invoice_id?: number;
  invoice_id?: number;
  sr_no?: number;
  description: string;
  hsn_sac?: string;
  quantity: number | string;
  unit_price?: number | string;
  total_amount?: number | string;
}

export interface SupplierInvoice {
  id: number;
  project_id: number;
  supplier_name?: string;
  invoice_no: string;
  invoice_date: string;
  currency?: string;
  incoterms: string;
  payment_terms?: string;
  warranty_period?: string;
  delivery_period?: string;
  total_amount?: number;
  total_net_amount?: number;
  total_gross_amount?: number;
  remark?: string;
  remarks?: Array<{ remark: string }> | string[];
  status?: string;
  attachments?: Attachment[];
  items?: SupplierInvoiceItem[];
  created_at?: string;
  updated_at?: string;
}

export interface SupplierInvoiceCreateInput {
  project_id: number;
  supplier_name?: string;
  invoice_no: string;
  invoice_date: string;
  incoterms: string;
  payment_terms?: string;
  warranty_period?: string;
  delivery_period?: string;
  total_amount?: number;
  total_net_amount?: number;
  total_gross_amount?: number;
  remark?: string;
  remarks?: Array<{ remark: string }> | string[];
  items: SupplierInvoiceItem[];
}

export type SupplierInvoiceUpdateInput = Partial<SupplierInvoiceCreateInput>;
