import { Attachment } from './attachment.model';

export interface OrderConfirmationItem {
  id?: number;
  order_confirmation_id?: number;
  sr_no?: number;
  description: string;
  hsn_sac?: string;
  quantity: number | string;
  unit_price?: number | string;
  total_amount?: number | string;
}

export interface LatestSupplierQuotation {
  currency_unit?: string;
  currency_symbol?: string;
  currency?: string;
  incoterms?: string;
  payment_terms?: string;
  warranty_period?: string;
  delivery_period?: string;
  items?: Array<{
    sr_no?: number;
    description?: string;
    hsn_sac?: string;
    quantity?: number | string;
    unit_price?: number | string;
    total_amount?: number | string;
  }>;
}

export interface LatestOrderConfirmation {
  total_amount?: number;
  currency_unit?: string;
  currency_symbol?: string;
  currency?: string;
  payment_terms?: string;
  warranty_period?: string;
  incoterms?: string;
  delivery_period?: string;
  items?: Array<{
    sr_no?: number;
    description?: string;
    hsn_sac?: string;
    quantity?: number | string;
    unit_price?: number | string;
    total_amount?: number | string;
  }>;
}

export interface OrderConfirmation {
  id: number;
  project_id: number;
  supplier_name?: string;
  order_confirmation_no: string;
  order_confirmation_date: string;
  email?: string;
  currency_unit?: string;
  currency_symbol?: string;
  currency?: string;
  incoterms: string;
  warranty_period: string;
  delivery_period: string;
  payment_terms?: string;
  total_amount?: number;
  total_net_amount?: number;
  total_gross_amount?: number;
  remark?: string;
  remarks?: Array<{ remark: string }> | string[];
  status?: string;
  attachments?: Attachment[];
  items?: OrderConfirmationItem[];
  created_at?: string;
  updated_at?: string;
}

export interface OrderConfirmationCreateInput {
  project_id: number;
  supplier_name?: string;
  order_confirmation_no: string;
  order_confirmation_date: string;
  email?: string;
  currency_unit?: string;
  currency_symbol?: string;
  currency?: string;
  incoterms: string;
  warranty_period: string;
  delivery_period: string;
  payment_terms?: string;
  total_amount?: number;
  total_net_amount?: number;
  total_gross_amount?: number;
  remark?: string;
  remarks?: Array<{ remark: string }> | string[];
  items: OrderConfirmationItem[];
}

export type OrderConfirmationUpdateInput = Partial<OrderConfirmationCreateInput>;
