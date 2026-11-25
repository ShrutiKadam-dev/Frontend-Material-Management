import { Attachment } from './attachment.model';

export interface CustomerTaxInvoiceLatest {
  invoice_no: string;
  invoice_date: string;
  total_gross_amount?: number;
  total_net_amount?: number;
}

export interface CustomerPaymentRemarkItem {
  id?: number | string;
  entity_id?: number;
  project_id?: number;
  remark?: string;
  text?: string;
  step_number?: number;
  user?: string;
  user_id?: number;
  created_at?: string;
  updated_at?: string;
}

export interface CustomerPayment {
  id: number;
  project_id: number;
  customer_id?: number;
  payment_against_invoice_no: string;
  invoice_date: string;
  invoice_value: number;
  payment_received: number;
  payment_received_date: string;
  ld_deducted: number;
  tds_deducted: number;
  total_deductions?: number;
  balance_amount?: number;

  // Milestone Settlement Fields
  payment_percentage?: number | string;
  cumulative_payment_percentage?: number | string;
  pending_amount?: number | string;
  pending_percentage?: number | string;
  remaining_amount_before_transaction?: number | string;
  total_paid_amount?: number | string;
  payment_status?: string;
  payment_status_message?: string;
  is_payment_completed?: boolean;

  remark?: string;
  remarks?: CustomerPaymentRemarkItem[] | Array<{ remark: string }> | string[];
  attachments?: Attachment[];
  created_at?: string;
  updated_at?: string;
}

export interface CustomerPaymentCreateInput {
  project_id: number;
  customer_id?: number;
  payment_against_invoice_no: string;
  invoice_date: string;
  invoice_value: number;
  payment_received: number;
  payment_received_date: string;
  ld_deducted?: number;
  tds_deducted?: number;
  balance_amount?: number;
  remark?: string;
  remarks?: Array<{ remark: string }> | string[];
}

export type CustomerPaymentUpdateInput = Partial<CustomerPaymentCreateInput>;
