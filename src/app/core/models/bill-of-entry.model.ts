import { Attachment } from './attachment.model';

export interface BillOfEntry {
  id: number;
  project_id: number;
  logistic_mode?: string;
  shipment_date?: string;
  awb_bl_no?: string;
  flight_vessel_name?: string;
  flight_vessel_no?: string;
  port_loading?: string;
  port_discharge?: string;
  bill_of_entry_no: string;
  boe_filing_date: string;
  basic_custom_duty_bcd: number;
  sws: number;
  igst: number;
  duty_paid_date?: string;
  challan_no?: string;
  payment_ref_no?: string;
  customs_location?: string;
  cfs_name?: string;
  total_assessable_value: number;
  total_duty?: number;
  remark?: string;
  remarks?: Array<{ remark: string }> | string[];
  attachments?: Attachment[];
  created_at?: string;
  updated_at?: string;
}

export interface BillOfEntryCreateInput {
  project_id: number;
  logistic_mode?: string;
  shipment_date?: string;
  awb_bl_no?: string;
  flight_vessel_name?: string;
  flight_vessel_no?: string;
  port_loading?: string;
  port_discharge?: string;
  bill_of_entry_no?: string;
  boe_filing_date?: string;
  basic_custom_duty_bcd?: number;
  sws?: number;
  igst?: number;
  duty_paid_date?: string;
  challan_no?: string;
  payment_ref_no?: string;
  customs_location?: string;
  cfs_name?: string;
  total_assessable_value?: number;
  total_duty?: number;
  remark?: string;
  remarks?: Array<{ remark: string }> | string[];
}

export type BillOfEntryUpdateInput = Partial<BillOfEntryCreateInput>;

export interface LatestBillOfEntry {
  id?: number;
  project_id?: number;
  bill_of_entry_no?: string;
  boe_filing_date?: string;
  basic_custom_duty_bcd?: number;
  sws?: number;
  igst?: number;
  total_duty?: number;
  total_assessable_value?: number;
  remark?: string;
  [key: string]: unknown;
}
