import { Attachment } from './attachment.model';

export interface SupplierPayment {
  id: number;
  project_id: number;
  supplier_id?: number;
  supplier_name?: string;
  po_no?: string;
  invoice_no?: string;
  total_contract_value?: number;
  payment_pct?: number;
  currency: string;
  payment_amount: number;
  payment_date: string;
  reference_no: string;
  pending_amount?: number;
  remark?: string;
  remarks?: Array<{ remark: string }> | string[];
  attachments?: Attachment[];
  created_at?: string;
  updated_at?: string;

  // Foreign Exchange & Bank Charges
  eur_to_inr_rate?: number;
  payment_amount_inr?: number;
  bank_charges_currency?: string;
  bank_charges?: number;
  swift_charges?: number;
  total_outflow?: number;

  // Milestone Settlement Fields
  cumulative_payment_percentage?: number | string;
  pending_percentage?: number | string;
  total_paid_amount?: number | string;
  payment_status?: string;
  payment_status_message?: string;
  is_payment_completed?: boolean;
}

export interface SupplierPaymentCreateInput {
  project_id: number;
  payment_pct?: number | null;
  currency: string;
  payment_amount: number;
  payment_date: string;
  reference_no: string;
  pending_amount?: number | null;
  total_contract_value?: number | null;
  remark?: string;
  remarks?: Array<{ remark: string }> | string[];

  // Foreign Exchange & Bank Charges
  eur_to_inr_rate?: number | null;
  payment_amount_inr?: number | null;
  bank_charges_currency?: string | null;
  bank_charges?: number | null;
  swift_charges?: number | null;
  total_outflow?: number | null;
}

export type SupplierPaymentUpdateInput = Partial<SupplierPaymentCreateInput>;
