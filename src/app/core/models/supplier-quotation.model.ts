import { Attachment } from './attachment.model';

export interface SupplierQuotationItem {
  id?: number;
  sr_no?: number;
  description: string;
  hsn_sac?: string;
  quantity: string | number;
  unit_price?: string | number;
  total_amount?: string | number;
}

export interface SupplierQuotationParsedExcel {
  quotation_no?: string;
  quotation_date?: string;
  currency_unit?: string;
  currency_symbol?: string;
  quotation_value?: string | number;
  total_net_amount?: number;
  total_gross_amount?: number;
  quotation_validity?: string;
  incoterms?: string;
  payment_terms?: string;
  delivery_period?: string;
  warranty_period?: string;
  remark?: string;
  project_id?: number;
  supplier_id?: number;
  items: SupplierQuotationItem[];
}

export interface SupplierQuotation {
  id: number;
  project_id: number;
  supplier_id: number;
  supplier_name?: string;
  quotation_no: string;
  quotation_date: string;
  quotation_value: string;
  currency_unit?: string;
  currency_symbol?: string;
  total_net_amount?: number;
  total_gross_amount?: number;
  quotation_validity: string;
  incoterms: string;
  payment_terms: string;
  delivery_period: string;
  warranty_period?: string;
  remark?: string;
  remarks?: Array<{ remark: string }> | string[];
  attachments: Attachment[];
  items: SupplierQuotationItem[];
  created_at?: string;
  updated_at?: string;
}

export interface SupplierQuotationCreateInput {
  project_id: number;
  supplier_id?: number;
  quotation_no: string;
  quotation_date: string;
  quotation_value: string;
  currency_unit?: string;
  currency_symbol?: string;
  total_net_amount?: number;
  total_gross_amount?: number;
  quotation_validity: string;
  incoterms: string;
  payment_terms: string;
  delivery_period: string;
  warranty_period?: string;
  remark?: string;
  remarks?: Array<{ remark: string }> | string[];
  items: SupplierQuotationItem[];
}

export type SupplierQuotationUpdateInput = Partial<SupplierQuotationCreateInput>;
