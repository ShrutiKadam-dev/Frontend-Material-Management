import { Attachment } from './attachment.model';

export interface DeliveryItem {
  id?: number;
  sr_no?: number;
  description: string;
  hsn_sac?: string;
  quantity?: number;
  unit_price?: number;
  total_amount?: number;
  unit_weight?: number;
  total_weight?: number;
}

// 1. Tax Invoice (FORM_26_TAX_INVOICE_CUSTOMER)
export interface CustomerTaxInvoice {
  id: number;
  project_id: number;
  customer_name?: string;
  invoice_no: string;
  invoice_date: string;
  gst_pct: number;
  gst_amount: number;
  round_off: number;
  total_net_amount?: number;
  total_gross_amount?: number;
  remark?: string | null;
  remarks?: Array<{ remark: string }> | string[];
  items: DeliveryItem[];
  attachments?: Attachment[];
  created_at?: string;
  updated_at?: string;
}

export interface CustomerTaxInvoiceCreateInput {
  project_id: number;
  customer_name?: string;
  invoice_no: string;
  invoice_date: string;
  gst_pct: number;
  gst_amount: number;
  round_off: number;
  total_net_amount?: number;
  total_gross_amount?: number;
  remark?: string;
  remarks?: Array<{ remark: string }> | string[];
  items: DeliveryItem[];
}

export type CustomerTaxInvoiceUpdateInput = Partial<CustomerTaxInvoiceCreateInput>;

// 2. Customer Packing List (FORM_25_CUSTOMER_PACKING_LIST)
export interface CustomerPackingList {
  id: number;
  project_id: number;
  packing_list_no: string;
  packing_list_date: string;
  total_no_packages: number;
  packing_condition?: string;
  net_weight: number | string;
  gross_weight: number | string;
  remark?: string | null;
  remarks?: Array<{ remark: string }> | string[];
  items: DeliveryItem[];
  attachments?: Attachment[];
  created_at?: string;
  updated_at?: string;
}

export interface CustomerPackingListCreateInput {
  project_id: number;
  packing_list_no: string;
  packing_list_date: string;
  total_no_packages: number;
  packing_condition?: string;
  net_weight: number | string;
  gross_weight: number | string;
  remark?: string;
  remarks?: Array<{ remark: string }> | string[];
  items: DeliveryItem[];
}

export type CustomerPackingListUpdateInput = Partial<CustomerPackingListCreateInput>;

// 3. Delivery Challan (FORM_24_DELIVERY_CHALLAN)
export interface CustomerDeliveryChallan {
  id: number;
  project_id: number;
  delivery_challan_no: string;
  delivery_challan_date: string;
  gst_pct?: number;
  gst_amount?: number;
  round_off?: number;
  total_net_amount?: number;
  total_gross_amount?: number;
  remark?: string | null;
  remarks?: Array<{ remark: string }> | string[];
  items: DeliveryItem[];
  attachments?: Attachment[];
  created_at?: string;
  updated_at?: string;
}

export interface CustomerDeliveryChallanCreateInput {
  project_id: number;
  delivery_challan_no: string;
  delivery_challan_date: string;
  gst_pct?: number;
  gst_amount?: number;
  round_off?: number;
  total_net_amount?: number;
  total_gross_amount?: number;
  remark?: string;
  remarks?: Array<{ remark: string }> | string[];
  items: DeliveryItem[];
}

export type CustomerDeliveryChallanUpdateInput = Partial<CustomerDeliveryChallanCreateInput>;

// 4. Warranty Certificate (FORM_23_WARRANTY_CERTIFICATE)
export interface CustomerWarrantyCertificate {
  id: number;
  project_id: number;
  certificate_date: string;
  warranty_period: string;
  po_no: string;
  po_date: string;
  invoice_no: string;
  invoice_date: string;
  remark?: string | null;
  remarks?: Array<{ remark: string }> | string[];
  attachments?: Attachment[];
  created_at?: string;
  updated_at?: string;
}

export interface CustomerWarrantyCertificateCreateInput {
  project_id: number;
  certificate_date: string;
  warranty_period: string;
  po_no: string;
  po_date: string;
  invoice_no: string;
  invoice_date: string;
  remark?: string;
  remarks?: Array<{ remark: string }> | string[];
}

export type CustomerWarrantyCertificateUpdateInput = Partial<CustomerWarrantyCertificateCreateInput>;

// 5. Transport Details (FORM_21_TRANSPORTATION_DETAILS)
export interface CustomerTransportDetail {
  id: number;
  project_id: number;
  transportation_mode: string;
  lr_rr_awb_no?: string | null;
  lr_rr_awb_date: string;
  from_location: string;
  to_location: string;
  total_transportation_charges: number;
  remark?: string | null;
  remarks?: Array<{ remark: string }> | string[];
  attachments?: Attachment[];
  created_at?: string;
  updated_at?: string;
}

export interface CustomerTransportDetailCreateInput {
  project_id: number;
  transportation_mode: string;
  lr_rr_awb_no?: string;
  lr_rr_awb_date: string;
  from_location: string;
  to_location: string;
  total_transportation_charges: number;
  remark?: string;
  remarks?: Array<{ remark: string }> | string[];
}

export type CustomerTransportDetailUpdateInput = Partial<CustomerTransportDetailCreateInput>;

// PO Latest Template for auto-patching
export interface LatestPurchaseOrderTemplate {
  po_no?: string;
  po_date?: string;
  warranty_period?: string;
  gst_rate_pct?: number;
  gst_amount?: number;
  total_net_amount?: number;
  total_gross_amount?: number;
  items?: Array<{
    sr_no?: number;
    description: string;
    hsn_sac: string;
    unit?: string;
    quantity: number;
    unit_price: number;
    total_price: number;
    delivery_date?: string;
  }>;
}

// Tax Invoice Latest Template for auto-patching
export interface LatestCustomerTaxInvoiceTemplate {
  invoice_no?: string;
  invoice_date?: string;
  total_net_amount?: number;
  total_gross_amount?: number;
  gst_pct?: number;
  gst_amount?: number;
  round_off?: number;
  items?: DeliveryItem[];
}

// Supplier Packing List Latest Template for auto-patching
export interface LatestSupplierPackingListTemplate {
  id?: number;
  project_id?: number;
  packing_list_no?: string;
  packing_list_date?: string;
  packing_condition?: string;
  net_weight?: number | string;
  gross_weight?: number | string;
  total_no_packages?: number | string;
  items?: Array<{
    sr_no?: number;
    description?: string;
    hsn_sac?: string;
    quantity?: number | string;
    unit_weight?: number | string;
    total_weight?: number | string;
  }>;
  [key: string]: unknown;
}
