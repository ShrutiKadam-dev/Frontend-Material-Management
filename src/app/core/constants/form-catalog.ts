import {
  CURRENCY_OPTIONS,
  EWAY_BILL_MODE_OPTIONS,
  INCOTERMS_OPTIONS,
  SelectOption,
  WARRANTY_PERIOD_OPTIONS,
} from './dropdown-options.constant';

export type FormCategory =
  | 'Pre-Bidding & Tenders'
  | 'Sourcing & Quotations'
  | 'Supplier Orders & Invoices'
  | 'Logistics & Customs'
  | 'Customer & Supplier Settlement';

export type FormPopupCategory =
  | 'ENQUIRY & TENDER'
  | 'BID PREPARATION & SUBMISSION'
  | 'RFQ & Commercial'
  | 'LOGISTICS & SHIPPING'
  | 'ORDER MANAGEMENT'
  | 'INVOICING & PAYMENTS';

export const FORM_POPUP_CATEGORIES: readonly FormPopupCategory[] = [
  'ENQUIRY & TENDER',
  'BID PREPARATION & SUBMISSION',
  'RFQ & Commercial',
  'LOGISTICS & SHIPPING',
  'ORDER MANAGEMENT',
  'INVOICING & PAYMENTS',
] as const;

export interface FormPopupMetadata {
  category: FormPopupCategory;
  order: number;
}

export const FORM_POPUP_METADATA_MAP: Record<string, FormPopupMetadata> = {
  // A. ENQUIRY & TENDER
  FORM_08_CUSTOMER_QUERY: { category: 'ENQUIRY & TENDER', order: 1 },
  FORM_04_LTE: { category: 'ENQUIRY & TENDER', order: 2 },
  FORM_33_STE: { category: 'ENQUIRY & TENDER', order: 3 },
  FORM_13_PAC_TENDER: { category: 'ENQUIRY & TENDER', order: 4 },
  FORM_07_EOI: { category: 'ENQUIRY & TENDER', order: 5 },
  FORM_35_ICB: { category: 'ENQUIRY & TENDER', order: 6 },
  FORM_01_PQB: { category: 'ENQUIRY & TENDER', order: 7 },
  FORM_30_TECHNO_COMMERCIAL_TENDER: { category: 'ENQUIRY & TENDER', order: 8 },
  FORM_03_CORRIGENDUM: { category: 'ENQUIRY & TENDER', order: 9 },
  FORM_37_GTE: { category: 'ENQUIRY & TENDER', order: 10 },
  FORM_40_E_TENDER: { category: 'ENQUIRY & TENDER', order: 11 },

  // B. BID PREPARATION & SUBMISSION
  FORM_15_BID_DOCUMENT: { category: 'BID PREPARATION & SUBMISSION', order: 1 },
  FORM_02_PQB_BID_DOCUMENT: { category: 'BID PREPARATION & SUBMISSION', order: 1 },
  FORM_29_BID_DOC_TECHNO_COMMERCIAL: { category: 'BID PREPARATION & SUBMISSION', order: 2 },
  FORM_31_BID_DOC_LTE: { category: 'BID PREPARATION & SUBMISSION', order: 3 },
  FORM_34_BID_DOC_STE: { category: 'BID PREPARATION & SUBMISSION', order: 4 },
  FORM_36_BID_DOC_ICB: { category: 'BID PREPARATION & SUBMISSION', order: 5 },
  FORM_38_BID_DOC_GTE: { category: 'BID PREPARATION & SUBMISSION', order: 6 },
  FORM_39_BID_DOC_EOI: { category: 'BID PREPARATION & SUBMISSION', order: 7 },
  FORM_41_BID_DOC_E_TENDER: { category: 'BID PREPARATION & SUBMISSION', order: 8 },

  // C. RFQ & Commercial
  FORM_09_RFQ: { category: 'RFQ & Commercial', order: 1 },
  FORM_11_SUPPLIER_QUOTATION: { category: 'RFQ & Commercial', order: 2 },
  FORM_10_COST_SHEET: { category: 'RFQ & Commercial', order: 3 },
  FORM_12_CUSTOMER_QUOTATION: { category: 'RFQ & Commercial', order: 4 },

  // D. LOGISTICS & SHIPPING
  FORM_19_SUPPLIER_PACKING_LIST: { category: 'LOGISTICS & SHIPPING', order: 1 },
  FORM_25_CUSTOMER_PACKING_LIST: { category: 'LOGISTICS & SHIPPING', order: 2 },
  FORM_21_TRANSPORTATION_DETAILS: { category: 'LOGISTICS & SHIPPING', order: 3 },
  FORM_28_FREIGHT_CHA: { category: 'LOGISTICS & SHIPPING', order: 4 },
  FORM_27_SHIPPING_CLEARANCE: { category: 'LOGISTICS & SHIPPING', order: 5 },
  FORM_32_EWAY_BILL: { category: 'LOGISTICS & SHIPPING', order: 6 },
  FORM_24_DELIVERY_CHALLAN: { category: 'LOGISTICS & SHIPPING', order: 7 },
  FORM_23_WARRANTY_CERTIFICATE: { category: 'LOGISTICS & SHIPPING', order: 8 },

  // E. ORDER MANAGEMENT
  FORM_05_NAC: { category: 'ORDER MANAGEMENT', order: 1 },
  FORM_14_PURCHASE_ORDER: { category: 'ORDER MANAGEMENT', order: 2 },
  FORM_16_ORDER_CONFIRMATION: { category: 'ORDER MANAGEMENT', order: 3 },

  // F. INVOICING & PAYMENTS
  FORM_26_TAX_INVOICE_CUSTOMER: { category: 'INVOICING & PAYMENTS', order: 1 },
  FORM_06_CONSULTANCY_INVOICE: { category: 'INVOICING & PAYMENTS', order: 2 },
  FORM_22_PAYMENT_FROM_CUSTOMER: { category: 'INVOICING & PAYMENTS', order: 3 },
  FORM_20_PAYMENT_TO_SUPPLIER: { category: 'INVOICING & PAYMENTS', order: 4 },
  FORM_17_PROFORMA_INVOICE: { category: 'INVOICING & PAYMENTS', order: 5 },
  FORM_18_SUPPLIER_INVOICE: { category: 'INVOICING & PAYMENTS', order: 6 },
};

export type FormFieldType =
  | 'text'
  | 'number'
  | 'date'
  | 'datetime'
  | 'select'
  | 'currency'
  | 'textarea'
  | 'multilocation';

export interface FormFieldDefinition {
  key: string;
  label: string;
  type: FormFieldType;
  required?: boolean;
  placeholder?: string;
  options?: (string | SelectOption<string>)[]; // for select
  suffix?: string;
  prefix?: string;
  colSpan?: 1 | 2 | 3 | 4; // grid column width out of 4
  sectionTitle?: string; // section header title banner
  hasCurrencySelect?: boolean; // when true, allows selecting currency alongside amount
}

export interface FormTableColumn {
  key: string;
  label: string;
  type: 'text' | 'textarea' | 'number' | 'currency' | 'date';
  width?: string;
  required?: boolean;
}

export interface FormTableConfig {
  title: string;
  columns: FormTableColumn[];
  autoCalculateTotal?: boolean;
  totalKey?: string;
  unitPriceKey?: string;
  quantityKey?: string;
  hasCurrencySelect?: boolean;
}

export interface FormUploadConfig {
  key: string;
  label: string;
  required?: boolean;
  multiple?: boolean;
}

export interface FormDefinition {
  id: number;
  formCode: string;
  name: string;
  category: FormCategory;
  popupCategory?: FormPopupCategory;
  popupOrder?: number;
  phaseId: 'phase-1' | 'phase-2' | 'phase-3' | 'phase-4' | 'phase-5';
  icon: string;
  description: string;
  apiEndpoint?: string;
  latestApiEndpoint?: string;
  fields: FormFieldDefinition[];
  tableConfig?: FormTableConfig;
  uploads: FormUploadConfig[];
}

export const FORM_CATALOG: FormDefinition[] = [
  // ── 1. NATIONAL PRE-QUALIFICATION BID (PQB) ──────────────────────────────
  {
    id: 1,
    formCode: 'FORM_01_PQB',
    name: 'National Pre-Qualification Bid (PQB)',
    category: 'Pre-Bidding & Tenders',
    popupCategory: 'ENQUIRY & TENDER',
    popupOrder: 7,
    phaseId: 'phase-1',
    icon: 'pi pi-file-edit',
    description: 'Pre-qualification bid terms, submission schedule, Material supply locations, and requirements',
    apiEndpoint: '/api/v1/pre-qualification-bids',
    latestApiEndpoint: '/api/v1/pre-qualification-bids/latest',
    fields: [
      { key: 'pqb_title', label: 'PQB Title', type: 'text', required: true, colSpan: 2 },
      { key: 'pqb_no', label: 'PQB No.', type: 'text', required: true, colSpan: 2 },
      { key: 'pqb_issuing_date', label: 'PQB Issuing Date', type: 'date', colSpan: 1 },
      { key: 'pqb_closing_date_time', label: 'PQB Closing Date & Time', type: 'datetime', colSpan: 1 },
      { key: 'pqb_opening_date_time', label: 'PQB Opening Date & Time', type: 'datetime', colSpan: 1 },
      {
        key: 'mode_of_bid_submission',
        label: 'Mode of Bid Submission',
        type: 'select',
        options: ['Online (e-Procurement)', 'Physical Hardcopy', 'Hybrid (Online + Physical)'],
        colSpan: 1,
      },
      { key: 'supply_location', label: 'Material Supply Location', type: 'multilocation', colSpan: 4 },
    ],
    tableConfig: {
      title: 'Requirements',
      columns: [
        { key: 'sr_no', label: 'Sr. No.', type: 'number', width: '80px' },
        { key: 'description', label: 'Description', type: 'text' },
        { key: 'unit', label: 'Unit', type: 'text', width: '120px' },
        { key: 'quantity', label: 'Quantity', type: 'number', width: '120px' },
      ],
    },
    uploads: [{ key: 'upload_pqb', label: 'Upload PQB Document', required: false, multiple: true }],
  },

  // ── 2. BID DOCUMENT FOR PQB ──────────────────────────────────────────────
  {
    id: 2,
    formCode: 'FORM_02_PQB_BID_DOCUMENT',
    name: 'Bid Document for PQB',
    category: 'Pre-Bidding & Tenders',
    popupCategory: 'BID PREPARATION & SUBMISSION',
    popupOrder: 1,
    phaseId: 'phase-1',
    icon: 'pi pi-book',
    description: 'Documentation for PQB submission, dates, and recorded corrigendum count',
    apiEndpoint: '/api/v1/pqb-bid-documents',
    latestApiEndpoint: '/api/v1/pqb-bid-documents/latest',
    fields: [
      { key: 'pqb_title', label: 'PQB Title', type: 'text', required: true, colSpan: 2 },
      { key: 'pqb_no', label: 'PQB No.', type: 'text', required: true, colSpan: 2 },
      { key: 'pqb_issue_date', label: 'PQB Issue Date', type: 'date', colSpan: 1 },
      { key: 'pqb_closing_date_time', label: 'PQB Closing Date & Time', type: 'datetime', colSpan: 1 },
      { key: 'pqb_opening_date_time', label: 'PQB Opening Date & Time', type: 'datetime', colSpan: 1 },
      { key: 'total_no_corrigendum_issued', label: 'Total No. Corrigendum Issued', type: 'number', colSpan: 1 },
    ],
    tableConfig: {
      title: 'Requirements',
      columns: [
        { key: 'sr_no', label: 'Sr. No.', type: 'number', width: '80px' },
        { key: 'description', label: 'Description', type: 'text' },
        { key: 'quantity', label: 'Quantity', type: 'number', width: '110px' },
      ],
    },
    uploads: [{ key: 'upload_bid_document_pqb', label: 'Bid Document for PQB Upload', multiple: true }],
  },

  // ── 3. CORRIGENDUM ───────────────────────────────────────────────────────
  {
    id: 3,
    formCode: 'FORM_03_CORRIGENDUM',
    name: 'Corrigendum',
    category: 'Pre-Bidding & Tenders',
    popupCategory: 'ENQUIRY & TENDER',
    popupOrder: 9,
    phaseId: 'phase-1',
    icon: 'pi pi-sync',
    description:
      'Corrigendum amendment notices issued against GTE, ICB, Techno Commercial Tender, PAC Tender, EOI, PQB, LTE, or STE notices',
    apiEndpoint: '/api/v1/corrigendums',
    latestApiEndpoint: '/api/v1/corrigendums/latest',
    fields: [
      { key: 'corrigendum_no', label: 'Corrigendum No.', type: 'text', required: true, colSpan: 2 },
      { key: 'against_ref_no', label: 'Against EOI / PQB / Tender No.', type: 'text', required: true, colSpan: 2 },
      { key: 'ref_title', label: 'EOI / PQB / Tender Title', type: 'text', colSpan: 3 },
      { key: 'issue_date', label: 'Corrigendum Issue Date', type: 'date', colSpan: 1 },
    ],
    tableConfig: {
      title: 'Corrigendum Details',
      columns: [
        { key: 'sr_no', label: 'SR. NO.', type: 'number', width: '70px' },
        { key: 'as_per_tender_doc', label: 'AS PER EOI/PQB/TENDER DOCUMENT', type: 'textarea' },
        { key: 'as_per_corrigendum', label: 'AS PER CORRIGENDUM', type: 'textarea' },
      ],
    },
    uploads: [{ key: 'upload_corrigendum', label: 'Upload Corrigendum Document', multiple: true }],
  },

  // ── 4. LIMITED TENDER ENQUIRY (LTE) ──────────────────────────────────────
  {
    id: 4,
    formCode: 'FORM_04_LTE',
    name: 'Limited Tender Enquiry (LTE)',
    category: 'Pre-Bidding & Tenders',
    popupCategory: 'ENQUIRY & TENDER',
    popupOrder: 2,
    phaseId: 'phase-1',
    icon: 'pi pi-briefcase',
    description: 'LTE invitation terms, tender fee, EMD amounts, deadlines, and item specifications',
    apiEndpoint: '/api/v1/limited-tender-enquiries',
    latestApiEndpoint: '/api/v1/limited-tender-enquiries/latest',
    fields: [
      { key: 'pqb_no', label: 'PQB No.', type: 'text', colSpan: 2 },
      { key: 'tender_title', label: 'Tender Title', type: 'text', required: true, colSpan: 2 },
      { key: 'tender_enquiry_no', label: 'Tender Enquiry No.', type: 'text', required: true, colSpan: 2 },
      { key: 'tender_issue_date', label: 'Tender Issue Date', type: 'date', colSpan: 2 },
      { key: 'bid_submission_due_date_time', label: 'Bid Submission Due Date & Time', type: 'datetime', colSpan: 2 },
      { key: 'bid_opening_date_time', label: 'Bid Opening Date & Time', type: 'datetime', colSpan: 2 },
      { key: 'tender_fee', label: 'Tender Fee', type: 'currency', prefix: '₹', colSpan: 1 },
      { key: 'emd', label: 'EMD (Earnest Money Deposit)', type: 'currency', prefix: '₹', colSpan: 1 },
      { key: 'tender_validity', label: 'Tender Validity (Days)', type: 'number', suffix: 'days', placeholder: 'e.g. 30, 60, 90', colSpan: 2 },
    ],
    tableConfig: {
      title: 'Requirements',
      columns: [
        { key: 'sr_no', label: 'Sr. No.', type: 'number', width: '80px' },
        { key: 'description', label: 'Description', type: 'text' },
        { key: 'unit', label: 'Unit', type: 'text', width: '120px' },
        { key: 'quantity', label: 'Quantity', type: 'number', width: '120px' },
      ],
    },
    uploads: [{ key: 'upload_lte', label: 'Upload LTE Document', multiple: true }],
  },

  // ── 5. NOTIFICATION OF AWARD OF CONTRACT (NAC) ───────────────────────────
  {
    id: 5,
    formCode: 'FORM_05_NAC',
    name: 'Notification of Award of Contract (NAC)',
    category: 'Pre-Bidding & Tenders',
    popupCategory: 'ORDER MANAGEMENT',
    popupOrder: 1,
    phaseId: 'phase-1',
    icon: 'pi pi-verified',
    description: 'Formal contract award notice and itemized awarded material price breakdown',
    apiEndpoint: '/api/v1/notification-awards',
    fields: [
      { key: 'nac_no', label: 'NAC No.', type: 'text', required: true, colSpan: 1 },
      { key: 'nac_date', label: 'NAC Date', type: 'date', colSpan: 1 },
      { key: 'nac_title', label: 'NAC Title', type: 'text', required: true, colSpan: 2 },
      { key: 'gst_pct', label: 'GST (%)', type: 'number', suffix: '%', colSpan: 2 },
    ],
    tableConfig: {
      title: 'Awarded Materials',
      autoCalculateTotal: true,
      hasCurrencySelect: true,
      quantityKey: 'quantity',
      unitPriceKey: 'per_unit_price',
      totalKey: 'total_amount',
      columns: [
        { key: 'sr_no', label: 'Sr. No.', type: 'number', width: '80px' },
        { key: 'description', label: 'Description', type: 'text' },
        { key: 'quantity', label: 'Quantity', type: 'number', width: '120px' },
        { key: 'per_unit_price', label: 'Per Unit Price', type: 'currency', width: '140px' },
        { key: 'total_amount', label: 'Total Amount', type: 'currency', width: '150px' },
      ],
    },
    uploads: [{ key: 'upload_nac', label: 'Upload NAC Document', multiple: true }],
  },

  // ── 6. CONSULTANCY INVOICE ───────────────────────────────────────────────
  {
    id: 6,
    formCode: 'FORM_06_CONSULTANCY_INVOICE',
    name: 'Consultancy Invoice',
    category: 'Pre-Bidding & Tenders',
    popupCategory: 'INVOICING & PAYMENTS',
    popupOrder: 2,
    phaseId: 'phase-1',
    icon: 'pi pi-receipt',
    description: 'Advisory and specialist consultancy invoices associated with the project',
    apiEndpoint: '/api/v1/consultancy-invoices',
    fields: [
      { key: 'invoice_no', label: 'Invoice No.', type: 'text', required: true, colSpan: 2 },
      { key: 'invoice_date', label: 'Invoice Date', type: 'date', colSpan: 2 },
      { key: 'party_name', label: 'Party Name', type: 'text', required: true, colSpan: 2 },
      { key: 'invoice_reference', label: 'Invoice Reference', type: 'text', colSpan: 1 },
      { key: 'total_value_eur', label: 'Total Value (EUR)', type: 'currency', prefix: '€', colSpan: 1 },
    ],
    uploads: [{ key: 'upload_consultancy_invoice', label: 'Upload Consultancy Invoice', multiple: true }],
  },

  // ── 7. EXPRESSION OF INTEREST (EOI) ──────────────────────────────────────
  {
    id: 7,
    formCode: 'FORM_07_EOI',
    name: 'Expression of Interest (EOI)',
    category: 'Pre-Bidding & Tenders',
    popupCategory: 'ENQUIRY & TENDER',
    popupOrder: 5,
    phaseId: 'phase-1',
    icon: 'pi pi-compass',
    description: 'Expression of interest publication details, submission mode, and items required',
    apiEndpoint: '/api/v1/expressions-of-interest',
    latestApiEndpoint: '/api/v1/expressions-of-interest/latest',
    fields: [
      { key: 'eoi_title', label: 'EOI Title', type: 'text', required: true, colSpan: 2 },
      { key: 'eoi_no', label: 'EOI No.', type: 'text', required: true, colSpan: 2 },
      { key: 'eoi_date', label: 'EOI Date', type: 'date', colSpan: 1 },
      { key: 'eoi_closing_date_time', label: 'EOI Closing Date & Time', type: 'datetime', colSpan: 1 },
      { key: 'eoi_opening_date_time', label: 'EOI Opening Date & Time', type: 'datetime', colSpan: 1 },
      {
        key: 'mode_of_submission',
        label: 'Mode of Submission',
        type: 'select',
        options: ['Online Portal', 'Physical Tender Box', 'Email Submission'],
        colSpan: 1,
      },
      { key: 'supply_location', label: 'Material Supply Location', type: 'multilocation', colSpan: 4 },
    ],
    tableConfig: {
      title: 'Requirements',
      columns: [
        { key: 'sr_no', label: 'Sr. No.', type: 'number', width: '80px' },
        { key: 'description', label: 'Description', type: 'text' },
        { key: 'unit', label: 'Unit', type: 'text', width: '120px' },
        { key: 'quantity', label: 'Quantity', type: 'number', width: '120px' },
      ],
    },
    uploads: [{ key: 'upload_eoi', label: 'Upload EOI Document', multiple: true }],
  },

  // ── 8. QUERY FROM CUSTOMER (Step 1) ──────────────────────────────────────
  {
    id: 8,
    formCode: 'FORM_08_CUSTOMER_QUERY',
    name: 'Query from Customer',
    category: 'Sourcing & Quotations',
    popupCategory: 'ENQUIRY & TENDER',
    popupOrder: 1,
    phaseId: 'phase-2',
    icon: 'pi pi-question-circle',
    description: 'Direct inquiry from customer detailing specific material requirements and quantities',
    apiEndpoint: '/api/v1/customer-queries',
    latestApiEndpoint: '/api/v1/customer-queries/latest',
    fields: [
      { key: 'customer_name', label: 'Customer / Organization Name', type: 'text', required: true, colSpan: 2 },
      { key: 'query_date', label: 'Query Date', type: 'date', required: true, colSpan: 2 },
    ],
    tableConfig: {
      title: 'Requirement',
      columns: [
        { key: 'sr_no', label: 'Sr. No.', type: 'number', width: '80px' },
        { key: 'description', label: 'Description', type: 'text' },
        { key: 'quantity', label: 'Quantity', type: 'number', width: '140px' },
      ],
    },
    uploads: [{ key: 'upload_query', label: 'Upload Query Document', multiple: true }],
  },

  // ── 9. REQUEST FOR QUOTATION (RFQ) (Step 2) ──────────────────────────────
  {
    id: 9,
    formCode: 'FORM_09_RFQ',
    name: 'Request for Quotation (RFQ)',
    category: 'Sourcing & Quotations',
    popupCategory: 'RFQ & Commercial',
    popupOrder: 1,
    phaseId: 'phase-2',
    icon: 'pi pi-send',
    description: 'Dispatch RFQ to prospective vendors and suppliers with requirements',
    apiEndpoint: '/api/v1/quotation-requests',
    latestApiEndpoint: '/api/v1/quotation-requests/latest',
    fields: [
      { key: 'supplier_name', label: 'Supplier Name', type: 'text', required: true, colSpan: 2 },
      { key: 'request_date', label: 'Request Date', type: 'date', required: true, colSpan: 2 },
    ],
    tableConfig: {
      title: 'Requirements',
      columns: [
        { key: 'sr_no', label: 'Sr. No.', type: 'number', width: '80px' },
        { key: 'description', label: 'Description', type: 'text' },
        { key: 'quantity', label: 'Quantity', type: 'number', width: '140px' },
      ],
    },
    uploads: [{ key: 'upload_rfq', label: 'Upload RFQ Document', multiple: true }],
  },

  // ── 10. COST SHEET (Step 4) ──────────────────────────────────────────────
  {
    id: 10,
    formCode: 'FORM_10_COST_SHEET',
    name: 'Cost Sheet',
    category: 'Sourcing & Quotations',
    popupCategory: 'RFQ & Commercial',
    popupOrder: 3,
    phaseId: 'phase-2',
    icon: 'pi pi-calculator',
    description: 'Complete commercial cost matrix including duties, forex buffers, logistics, and margins',
    apiEndpoint: '/api/v1/cost-sheets',
    latestApiEndpoint: '/api/cost-sheet/latest',
    fields: [
      { key: 'project_title', label: 'Project Title', type: 'text', required: true, colSpan: 4, sectionTitle: '1. Project & Foreign Currency Valuation (Forex)' },
      { key: 'total_amount_eur', label: 'Total Amount in EUR', type: 'currency', prefix: '€', colSpan: 2 },
      { key: 'eur_to_inr_rate_prep', label: 'EUR to INR Rate on Prep Date', type: 'number', colSpan: 1 },
      { key: 'eur_to_inr_rate_buffer', label: 'EUR to INR Rate with Buffer', type: 'number', colSpan: 1 },

      { key: 'freight_insurance_pct', label: 'Freight & Insurance %', type: 'number', suffix: '%', colSpan: 1, sectionTitle: '2. Freight, Insurance & Customs Duty' },
      { key: 'freight_insurance_amount', label: 'Freight & Insurance Amount', type: 'currency', prefix: '₹', colSpan: 1 },
      { key: 'custom_duty_pct', label: 'Custom Duty %', type: 'number', suffix: '%', colSpan: 1 },
      { key: 'custom_duty_amount', label: 'Custom Duty Amount', type: 'currency', prefix: '₹', colSpan: 1 },

      { key: 'igst_pct', label: 'IGST %', type: 'number', suffix: '%', colSpan: 1, sectionTitle: '3. Taxes & Inland Transportation' },
      { key: 'igst_amount', label: 'IGST Amount', type: 'currency', prefix: '₹', colSpan: 1 },
      { key: 'transportation_pct', label: 'Transportation %', type: 'number', suffix: '%', colSpan: 1 },
      { key: 'transportation_amount', label: 'Transportation Amount', type: 'currency', prefix: '₹', colSpan: 1 },

      { key: 'finance_charges_pct', label: 'Finance Charges %', type: 'number', suffix: '%', colSpan: 1, sectionTitle: '4. Commercial Margins & Financing Charges' },
      { key: 'finance_charges_amount', label: 'Finance Charges Amount', type: 'currency', prefix: '₹', colSpan: 1 },
      { key: 'margin_pct', label: 'Margin %', type: 'number', suffix: '%', colSpan: 1 },
      { key: 'margin_amount', label: 'Margin Amount', type: 'currency', prefix: '₹', colSpan: 1 },

      { key: 'gst_pct', label: 'GST %', type: 'number', suffix: '%', colSpan: 2, sectionTitle: '5. Goods & Services Tax (GST)' },
      { key: 'gst_amount', label: 'GST Amount', type: 'currency', prefix: '₹', colSpan: 2 },
    ],
    tableConfig: {
      title: 'Cost Sheet Line Items & Landed Cost Breakdown',
      autoCalculateTotal: true,
      quantityKey: 'quantity',
      unitPriceKey: 'price_per_unit_eur',
      totalKey: 'total_price_eur',
      columns: [
        { key: 'sr_no', label: 'Sr. No.', type: 'number', width: '70px' },
        { key: 'description', label: 'Item Description', type: 'text', width: '280px' },
        { key: 'item_code', label: 'Item Code', type: 'text', width: '140px' },
        { key: 'price_per_unit_eur', label: 'Price Per Unit [EUR]', type: 'currency', width: '150px' },
        { key: 'quantity', label: 'Quantity', type: 'number', width: '100px' },
        { key: 'customs_duty_rate', label: 'Custom Duty %', type: 'number', width: '130px' },
      ],
    },
    uploads: [{ key: 'upload_cost_sheet', label: 'Upload Cost Sheet', multiple: true }],
  },

  // ── 11. QUOTATION FROM SUPPLIER (Step 3) ─────────────────────────────────
  {
    id: 11,
    formCode: 'FORM_11_SUPPLIER_QUOTATION',
    name: 'Quotation from Supplier',
    category: 'Sourcing & Quotations',
    popupCategory: 'RFQ & Commercial',
    popupOrder: 2,
    phaseId: 'phase-2',
    icon: 'pi pi-tags',
    description: 'Detailed quotation received from vendor with HSN/SAC codes, incoterms, and pricing',
    apiEndpoint: '/api/v1/supplier-quotations',
    latestApiEndpoint: '/api/v1/supplier-quotations/latest',
    fields: [
      { key: 'supplier_name', label: 'Supplier Name', type: 'text', required: true, colSpan: 2 },
      { key: 'quotation_no', label: 'Quotation No.', type: 'text', required: true, colSpan: 1 },
      { key: 'quotation_date', label: 'Quotation Date', type: 'date', colSpan: 1 },
      { key: 'quotation_value', label: 'Quotation Value', type: 'currency', hasCurrencySelect: true, colSpan: 2 },
      { key: 'quotation_validity', label: 'Quotation Validity (Days)', type: 'number', suffix: 'days', placeholder: 'e.g. 30, 60, 90', colSpan: 2 },
      { key: 'incoterms', label: 'Incoterms', type: 'select', options: INCOTERMS_OPTIONS, colSpan: 1 },
      { key: 'payment_terms', label: 'Payment Terms', type: 'text', colSpan: 1 },
      { key: 'delivery_period', label: 'Delivery Period (Weeks)', type: 'number', suffix: 'weeks', placeholder: 'e.g. 4, 8, 12', colSpan: 1 },
      { key: 'warranty_period', label: 'Warranty Period', type: 'select', options: WARRANTY_PERIOD_OPTIONS, colSpan: 1 },
    ],
    tableConfig: {
      title: 'Quoted Materials & Pricing',
      autoCalculateTotal: true,
      quantityKey: 'quantity',
      unitPriceKey: 'unit_price',
      totalKey: 'total_amount',
      columns: [
        { key: 'sr_no', label: 'Sr. No.', type: 'number', width: '80px' },
        { key: 'description', label: 'Description', type: 'text' },
        { key: 'hsn_sac', label: 'HSN / SAC', type: 'text', width: '130px' },
        { key: 'quantity', label: 'Quantity', type: 'number', width: '110px' },
        { key: 'unit_price', label: 'Unit Price', type: 'currency', width: '130px' },
        { key: 'total_amount', label: 'Total Amount', type: 'currency', width: '150px' },
      ],
    },
    uploads: [{ key: 'upload_quotation', label: 'Upload Supplier Quotation', multiple: true }],
  },

  // ── 12. QUOTATION TO CUSTOMER (Step 5) ───────────────────────────────────
  {
    id: 12,
    formCode: 'FORM_12_CUSTOMER_QUOTATION',
    name: 'Quotation to Customer',
    category: 'Sourcing & Quotations',
    popupCategory: 'RFQ & Commercial',
    popupOrder: 4,
    phaseId: 'phase-2',
    icon: 'pi pi-file-o',
    description: 'Final commercial offer sent to customer with itemized rates and validity',
    apiEndpoint: '/api/v1/customer-quotations',
    latestApiEndpoint: '/api/v1/customer-quotations/latest',
    fields: [
      { key: 'customer_name', label: 'Customer / Organization Name', type: 'text', required: true, colSpan: 2 },
      { key: 'quotation_no', label: 'Quotation No.', type: 'text', required: true, colSpan: 1 },
      { key: 'quotation_date', label: 'Quotation Date', type: 'date', colSpan: 1 },
      { key: 'quotation_value', label: 'Quotation Value', type: 'currency', hasCurrencySelect: true, colSpan: 2 },
      { key: 'quotation_validity', label: 'Quotation Validity (Days)', type: 'number', suffix: 'days', placeholder: 'e.g. 30, 60, 90', colSpan: 2 },
      { key: 'gst_pct', label: 'GST (%)', type: 'number', suffix: '%', colSpan: 2 },
    ],
    tableConfig: {
      title: 'Quoted Materials & Pricing',
      autoCalculateTotal: true,
      quantityKey: 'quantity',
      unitPriceKey: 'unit_price',
      totalKey: 'total_amount',
      columns: [
        { key: 'sr_no', label: 'Sr. No.', type: 'number', width: '80px' },
        { key: 'description', label: 'Description', type: 'text' },
        { key: 'hsn_sac', label: 'HSN / SAC', type: 'text', width: '130px' },
        { key: 'quantity', label: 'Quantity', type: 'number', width: '110px' },
        { key: 'unit_price', label: 'Unit Price', type: 'currency', width: '130px' },
        { key: 'total_amount', label: 'Total Amount', type: 'currency', width: '150px' },
      ],
    },
    uploads: [{ key: 'upload_quotation', label: 'Upload Customer Quotation', multiple: true }],
  },

  // ── 13. PAC TENDER (Step 6) ──────────────────────────────────────────────
  {
    id: 13,
    formCode: 'FORM_13_PAC_TENDER',
    name: 'PAC Tender',
    category: 'Pre-Bidding & Tenders',
    popupCategory: 'ENQUIRY & TENDER',
    popupOrder: 4,
    phaseId: 'phase-1',
    icon: 'pi pi-building',
    description: 'Proprietary Article Certificate (PAC) tender enquiry terms, dates, and specifications',
    apiEndpoint: '/api/v1/pac-tenders',
    latestApiEndpoint: '/api/v1/pac-tenders/latest',
    fields: [
      { key: 'customer_name', label: 'Customer / Organization Name', type: 'text', required: true, colSpan: 2 },
      { key: 'tender_title', label: 'Tender Title', type: 'text', required: true, colSpan: 2 },
      { key: 'tender_no', label: 'Tender No.', type: 'text', required: true, colSpan: 2 },
      { key: 'tender_issue_date', label: 'Tender Issue Date', type: 'date', colSpan: 2 },
      { key: 'closing_date_time', label: 'Closing Date & Time', type: 'datetime', colSpan: 2 },
      { key: 'opening_date_time', label: 'Opening Date & Time', type: 'datetime', colSpan: 2 },
      { key: 'tender_fee', label: 'Tender Fee', type: 'currency', colSpan: 1 },
      { key: 'validity', label: 'Validity (Days)', type: 'number', suffix: 'days', placeholder: 'e.g. 30, 60, 90', colSpan: 1 },
      { key: 'delivery_terms', label: 'Delivery Terms (Incoterms)', type: 'select', options: INCOTERMS_OPTIONS, colSpan: 1 },
      { key: 'delivery_period', label: 'Delivery Period (Weeks)', type: 'number', suffix: 'weeks', placeholder: 'e.g. 4, 8, 12', colSpan: 1 },
      { key: 'payment_terms', label: 'Payment Terms', type: 'text', colSpan: 2 },
      { key: 'warranty_period', label: 'Warranty Period', type: 'select', options: WARRANTY_PERIOD_OPTIONS, colSpan: 2 },
    ],
    tableConfig: {
      title: 'Requirements',
      columns: [
        { key: 'sr_no', label: 'Sr. No.', type: 'number', width: '80px' },
        { key: 'description', label: 'Description', type: 'text' },
        { key: 'unit', label: 'Unit', type: 'text', width: '120px' },
        { key: 'quantity', label: 'Quantity', type: 'number', width: '120px' },
      ],
    },
    uploads: [{ key: 'upload_tender_document', label: 'Upload Tender Document', multiple: true }],
  },

  // ── 14. PURCHASE ORDER (PO) (Step 8) ─────────────────────────────────────
  {
    id: 14,
    formCode: 'FORM_14_PURCHASE_ORDER',
    name: 'Purchase Order (PO)',
    category: 'Supplier Orders & Invoices',
    popupCategory: 'ORDER MANAGEMENT',
    popupOrder: 2,
    phaseId: 'phase-3',
    icon: 'pi pi-shopping-bag',
    description: 'Formal purchase order contractual commitment with delivery dates and items',
    apiEndpoint: '/api/v1/purchase-orders',
    latestApiEndpoint: '/api/v1/purchase-orders/latest',
    fields: [
      { key: 'customer_name', label: 'Customer / Organization Name', type: 'text', required: true, colSpan: 2 },
      { key: 'po_title', label: 'PO Title', type: 'text', required: true, colSpan: 2 },
      { key: 'po_no', label: 'PO No.', type: 'text', required: true, colSpan: 2 },
      { key: 'po_date', label: 'PO Date', type: 'date', colSpan: 2 },
      { key: 'delivery_terms', label: 'Delivery Terms (Incoterms)', type: 'select', options: INCOTERMS_OPTIONS, colSpan: 1 },
      { key: 'payment_terms', label: 'Payment Terms', type: 'text', colSpan: 1 },
      { key: 'warranty_period', label: 'Warranty Period', type: 'select', options: WARRANTY_PERIOD_OPTIONS, colSpan: 1 },
      { key: 'gst_rate_pct', label: 'GST Rate %', type: 'number', suffix: '%', colSpan: 1 },
    ],
    tableConfig: {
      title: 'Ordered Materials/Services & Pricing',
      autoCalculateTotal: true,
      hasCurrencySelect: true,
      quantityKey: 'quantity',
      unitPriceKey: 'unit_price',
      totalKey: 'total_price',
      columns: [
        { key: 'sr_no', label: 'Sr. No.', type: 'number', width: '70px' },
        { key: 'description', label: 'Description', type: 'text' },
        { key: 'hsn_sac', label: 'HSN / SAC', type: 'text', width: '110px' },
        { key: 'unit', label: 'Unit', type: 'text', width: '90px' },
        { key: 'quantity', label: 'Quantity', type: 'number', width: '100px' },
        { key: 'unit_price', label: 'Unit Price', type: 'currency', width: '120px' },
        { key: 'total_price', label: 'Total Price', type: 'currency', width: '130px' },
        { key: 'delivery_date', label: 'Delivery Date', type: 'date', width: '140px' },
      ],
    },
    uploads: [{ key: 'upload_po', label: 'Upload PO Document', multiple: true }],
  },

  // ── 15. BID DOCUMENT (Step 7) ────────────────────────────────────────────
  {
    id: 15,
    formCode: 'FORM_15_BID_DOCUMENT',
    name: 'Bid Document',
    category: 'Pre-Bidding & Tenders',
    popupCategory: 'BID PREPARATION & SUBMISSION',
    popupOrder: 1,
    phaseId: 'phase-1',
    icon: 'pi pi-folder-open',
    description: 'Bid submission submission data, corrigendum counts, and quoted tender pricing',
    apiEndpoint: '/api/v1/bid-submissions',
    latestApiEndpoint: '/api/v1/bid-submissions/latest',
    fields: [
      { key: 'customer_name', label: 'Customer / Organization Name', type: 'text', required: true, colSpan: 2 },
      { key: 'tender_title', label: 'Tender Title', type: 'text', required: true, colSpan: 2 },
      { key: 'tender_no', label: 'Tender No.', type: 'text', required: true, colSpan: 1 },
      { key: 'tender_issue_date', label: 'Tender Issue Date', type: 'date', colSpan: 1 },
      { key: 'total_no_corrigendum_issued', label: 'Total No. Corrigendum Issued', type: 'number', colSpan: 1 },
      { key: 'closing_date_time', label: 'Closing Date & Time', type: 'datetime', colSpan: 2 },
      { key: 'opening_date_time', label: 'Opening Date & Time', type: 'datetime', colSpan: 2 },
      { key: 'bid_submission_date', label: 'Bid Submission Date', type: 'date', colSpan: 1 },
      { key: 'delivery_terms', label: 'Delivery Terms (Incoterms)', type: 'select', options: INCOTERMS_OPTIONS, colSpan: 1 },
      { key: 'delivery_period', label: 'Delivery Period (Weeks)', type: 'number', suffix: 'weeks', placeholder: 'e.g. 4, 8, 12', colSpan: 1 },
      { key: 'bid_validity', label: 'Bid Validity (Days)', type: 'number', suffix: 'days', placeholder: 'e.g. 30, 60, 90', colSpan: 1 },
      { key: 'payment_terms', label: 'Payment Terms', type: 'text', colSpan: 1 },
      { key: 'warranty_period', label: 'Warranty Period', type: 'select', options: WARRANTY_PERIOD_OPTIONS, colSpan: 2 },
      { key: 'gst_pct', label: 'GST (%)', type: 'number', suffix: '%', colSpan: 2 },
    ],
    tableConfig: {
      title: 'Bid Materials/Services & Pricing',
      autoCalculateTotal: true,
      hasCurrencySelect: true,
      quantityKey: 'quantity',
      unitPriceKey: 'unit_price',
      totalKey: 'total_amount',
      columns: [
        { key: 'sr_no', label: 'Sr. No.', type: 'number', width: '80px' },
        { key: 'description', label: 'Description', type: 'text' },
        { key: 'hsn_sac', label: 'HSN / SAC', type: 'text', width: '130px' },
        { key: 'quantity', label: 'Quantity', type: 'number', width: '110px' },
        { key: 'unit_price', label: 'Unit Price', type: 'currency', width: '130px' },
        { key: 'total_amount', label: 'Total Amount', type: 'currency', width: '150px' },
      ],
    },
    uploads: [{ key: 'upload_bid_document', label: 'Upload Bid Document', multiple: true }],
  },

  // ── 16. ORDER CONFIRMATION TO SUPPLIER (Step 9) ──────────────────────────
  {
    id: 16,
    formCode: 'FORM_16_ORDER_CONFIRMATION',
    name: 'Order Confirmation to Supplier',
    category: 'Supplier Orders & Invoices',
    popupCategory: 'ORDER MANAGEMENT',
    popupOrder: 3,
    phaseId: 'phase-3',
    icon: 'pi pi-check-square',
    description: 'Acknowledgement and formal confirmation placed with supplier for production',
    apiEndpoint: '/api/v1/order-confirmations',
    latestApiEndpoint: '/api/v1/order-confirmations/latest',
    fields: [
      { key: 'supplier_name', label: 'Supplier Name', type: 'text', required: true, colSpan: 2 },
      { key: 'order_confirmation_no', label: 'Order Confirmation No.', type: 'text', required: true, colSpan: 1 },
      { key: 'order_confirmation_date', label: 'Order Confirmation Date', type: 'date', colSpan: 1 },
      { key: 'incoterms', label: 'Incoterms', type: 'select', options: INCOTERMS_OPTIONS, colSpan: 1 },
      { key: 'delivery_period', label: 'Delivery Period (Weeks)', type: 'number', suffix: 'weeks', placeholder: 'e.g. 4, 8, 12', colSpan: 1 },
      { key: 'warranty_period', label: 'Warranty Period', type: 'select', options: WARRANTY_PERIOD_OPTIONS, colSpan: 1 },
      { key: 'payment_terms', label: 'Payment Terms', type: 'text', colSpan: 1 },
    ],
    tableConfig: {
      title: 'Confirmed Materials & Pricing',
      autoCalculateTotal: true,
      hasCurrencySelect: true,
      quantityKey: 'quantity',
      unitPriceKey: 'unit_price',
      totalKey: 'total_amount',
      columns: [
        { key: 'sr_no', label: 'Sr. No.', type: 'number', width: '80px' },
        { key: 'description', label: 'Description', type: 'text' },
        { key: 'hsn_sac', label: 'HSN / SAC', type: 'text', width: '130px' },
        { key: 'quantity', label: 'Quantity', type: 'number', width: '120px' },
        { key: 'unit_price', label: 'Unit Price', type: 'currency', width: '140px' },
        { key: 'total_amount', label: 'Total Amount', type: 'currency', width: '150px' },
      ],
    },
    uploads: [{ key: 'upload_order_confirmation', label: 'Upload Order Confirmation', multiple: true }],
  },

  // ── 17. SUPPLIER\'S PROFORMA INVOICE ──────────────────────────────────────
  {
    id: 17,
    formCode: 'FORM_17_PROFORMA_INVOICE',
    name: "Supplier's Proforma Invoice",
    category: 'Supplier Orders & Invoices',
    popupCategory: 'INVOICING & PAYMENTS',
    popupOrder: 5,
    phaseId: 'phase-3',
    icon: 'pi pi-receipt',
    description: 'Proforma invoice received from vendor prior to dispatch / foreign remittance',
    apiEndpoint: '/api/v1/proforma-invoices',
    latestApiEndpoint: '/api/v1/proforma-invoices/latest',
    fields: [
      { key: 'supplier_name', label: 'Supplier Name', type: 'text', required: true, colSpan: 2 },
      { key: 'proforma_invoice_no', label: 'Proforma Invoice No.', type: 'text', required: true, colSpan: 1 },
      { key: 'proforma_invoice_date', label: 'Proforma Invoice Date', type: 'date', colSpan: 1 },
      { key: 'incoterms', label: 'Incoterms', type: 'select', options: INCOTERMS_OPTIONS, colSpan: 1 },
      { key: 'payment_terms', label: 'Payment Terms', type: 'text', colSpan: 1 },
      { key: 'warranty_period', label: 'Warranty Period', type: 'select', options: WARRANTY_PERIOD_OPTIONS, colSpan: 1 },
      { key: 'delivery_period', label: 'Delivery Period (Weeks)', type: 'number', suffix: 'weeks', placeholder: 'e.g. 4, 8, 12', colSpan: 1 },
    ],
    tableConfig: {
      title: 'Quoted Materials & Pricing',
      autoCalculateTotal: true,
      quantityKey: 'quantity',
      unitPriceKey: 'unit_price',
      totalKey: 'total_amount',
      columns: [
        { key: 'sr_no', label: 'Sr. No.', type: 'number', width: '80px' },
        { key: 'description', label: 'Description', type: 'text' },
        { key: 'hsn_sac', label: 'HSN / SAC', type: 'text', width: '130px' },
        { key: 'quantity', label: 'Quantity', type: 'number', width: '110px' },
        { key: 'unit_price', label: 'Unit Price', type: 'currency', width: '130px' },
        { key: 'total_amount', label: 'Total Amount', type: 'currency', width: '150px' },
      ],
    },
    uploads: [{ key: 'upload_proforma_invoice', label: 'Upload Proforma Invoice', multiple: true }],
  },

  // ── 18. SUPPLIER\'S INVOICE (Step 10) ─────────────────────────────────────
  {
    id: 18,
    formCode: 'FORM_18_SUPPLIER_INVOICE',
    name: "Supplier's Invoice",
    category: 'Supplier Orders & Invoices',
    popupCategory: 'INVOICING & PAYMENTS',
    popupOrder: 6,
    phaseId: 'phase-3',
    icon: 'pi pi-receipt',
    description: 'Commercial invoice issued by supplier covering final shipped goods',
    apiEndpoint: '/api/v1/supplier-invoices',
    fields: [
      { key: 'supplier_name', label: 'Supplier Name', type: 'text', required: true, colSpan: 2 },
      { key: 'invoice_no', label: 'Invoice No.', type: 'text', required: true, colSpan: 1 },
      { key: 'invoice_date', label: 'Invoice Date', type: 'date', colSpan: 1 },
      { key: 'incoterms', label: 'Incoterms', type: 'select', options: INCOTERMS_OPTIONS, colSpan: 1 },
      { key: 'payment_terms', label: 'Payment Terms', type: 'text', colSpan: 1 },
      { key: 'warranty_period', label: 'Warranty Period', type: 'select', options: WARRANTY_PERIOD_OPTIONS, colSpan: 1 },
      { key: 'delivery_period', label: 'Delivery Period (Weeks)', type: 'number', suffix: 'weeks', placeholder: 'e.g. 4, 8, 12', colSpan: 1 },
    ],
    tableConfig: {
      title: 'Quoted Materials & Pricing',
      autoCalculateTotal: true,
      quantityKey: 'quantity',
      unitPriceKey: 'unit_price',
      totalKey: 'total_amount',
      columns: [
        { key: 'sr_no', label: 'Sr. No.', type: 'number', width: '80px' },
        { key: 'description', label: 'Description', type: 'text' },
        { key: 'hsn_sac', label: 'HSN / SAC', type: 'text', width: '130px' },
        { key: 'quantity', label: 'Quantity', type: 'number', width: '110px' },
        { key: 'unit_price', label: 'Unit Price', type: 'currency', width: '130px' },
        { key: 'total_amount', label: 'Total Amount', type: 'currency', width: '150px' },
      ],
    },
    uploads: [{ key: 'upload_invoice', label: 'Upload Supplier Invoice', multiple: true }],
  },

  // ── 19. SUPPLIER\'S PACKING LIST ──────────────────────────────────────────
  {
    id: 19,
    formCode: 'FORM_19_SUPPLIER_PACKING_LIST',
    name: "Supplier's Packing List",
    category: 'Logistics & Customs',
    popupCategory: 'LOGISTICS & SHIPPING',
    popupOrder: 1,
    phaseId: 'phase-3',
    icon: 'pi pi-box',
    description: 'Inventory package list with tare/gross weights provided by the supplier',
    apiEndpoint: '/api/v1/supplier-packing-lists',
    latestApiEndpoint: '/api/v1/supplier-packing-lists/latest',
    fields: [
      { key: 'packing_list_no', label: 'Packing List No.', type: 'text', required: true, colSpan: 2 },
      { key: 'packing_list_date', label: 'Packing List Date', type: 'date', colSpan: 2 },
      { key: 'gross_weight', label: 'Gross Weight (kg)', type: 'number', colSpan: 1 },
      { key: 'net_weight', label: 'Net Weight (kg)', type: 'number', colSpan: 1 },
      { key: 'total_no_packages', label: 'Total No. Packages', type: 'number', colSpan: 2 },
    ],
    tableConfig: {
      title: 'Material Details',
      autoCalculateTotal: true,
      quantityKey: 'quantity',
      unitPriceKey: 'unit_weight',
      totalKey: 'total_weight',
      columns: [
        { key: 'sr_no', label: 'Sr. No.', type: 'number', width: '80px' },
        { key: 'description', label: 'Description', type: 'text' },
        { key: 'hsn_sac', label: 'HSN / SAC', type: 'text', width: '130px' },
        { key: 'quantity', label: 'Quantity', type: 'number', width: '110px' },
        { key: 'unit_weight', label: 'Unit Weight (kg)', type: 'number', width: '130px' },
        { key: 'total_weight', label: 'Total Weight (kg)', type: 'number', width: '140px' },
      ],
    },
    uploads: [{ key: 'upload_packing_list', label: 'Upload Supplier Packing List', multiple: true }],
  },

  // ── 20. PAYMENT TO SUPPLIER (Step 15) ────────────────────────────────────
  {
    id: 20,
    formCode: 'FORM_20_PAYMENT_TO_SUPPLIER',
    name: 'Payment to Supplier',
    category: 'Customer & Supplier Settlement',
    popupCategory: 'INVOICING & PAYMENTS',
    popupOrder: 4,
    phaseId: 'phase-5',
    icon: 'pi pi-wallet',
    description: 'Forex remittance transfer, SWIFT debit advice, exchange rates, and balances',
    apiEndpoint: '/api/v1/supplier-payments',
    fields: [
      { key: 'total_contract_value', label: 'Total Contract Value', type: 'currency', hasCurrencySelect: true, colSpan: 2 },
      { key: 'payment_pct', label: 'Payment (%)', type: 'number', suffix: '%', colSpan: 1 },
      { key: 'payment_amount', label: 'Payment Amount', type: 'currency', colSpan: 1 },
      { key: 'payment_date', label: 'Payment Date', type: 'date', colSpan: 1 },
      { key: 'eur_to_inr_rate', label: 'EUR to INR Rate on Payment Date', type: 'number', colSpan: 1 },
      { key: 'payment_amount_inr', label: 'Payment Amount in INR', type: 'currency', prefix: '₹', colSpan: 2 },
      { key: 'bank_charges', label: 'Bank Charges', type: 'currency', prefix: '₹', colSpan: 1 },
      { key: 'swift_charges', label: 'SWIFT Charges', type: 'currency', prefix: '₹', colSpan: 1 },
      { key: 'reference_no', label: 'Reference / UTR No.', type: 'text', colSpan: 1 },
      { key: 'pending_amount', label: 'Pending Amount', type: 'currency', colSpan: 1 },
    ],
    uploads: [
      { key: 'upload_swift_copy', label: 'Upload SWIFT Copy' },
      { key: 'upload_debit_advice', label: 'Upload Debit Advice cum Invoice' },
    ],
  },

  // ── 21. TRANSPORTATION DETAILS (Step 12) ─────────────────────────────────
  {
    id: 21,
    formCode: 'FORM_21_TRANSPORTATION_DETAILS',
    name: 'Transportation Details',
    category: 'Logistics & Customs',
    popupCategory: 'LOGISTICS & SHIPPING',
    popupOrder: 3,
    phaseId: 'phase-4',
    icon: 'pi pi-truck',
    description: 'Inland transport details, carrier consignments, LR/AWB receipts and charges',
    apiEndpoint: '/api/v1/import-logistics',
    fields: [
      {
        key: 'transportation_mode',
        label: 'Transportation Mode',
        type: 'select',
        options: ['Road Freight (Truck)', 'Air Cargo', 'Sea Ocean Cargo', 'Rail Freight'],
        colSpan: 2,
      },
      { key: 'lr_rr_awb_no', label: 'LR / RR / AWB No.', type: 'text', required: true, colSpan: 1 },
      { key: 'lr_rr_awb_date', label: 'LR / RR / AWB Date', type: 'date', colSpan: 1 },
      { key: 'from_location', label: 'From Location', type: 'multilocation', colSpan: 2 },
      { key: 'to_location', label: 'To Location', type: 'multilocation', colSpan: 2 },
      { key: 'total_transportation_charges', label: 'Total Transportation Charges', type: 'currency', prefix: '₹', colSpan: 4 },
    ],
    uploads: [{ key: 'upload_transportation_doc', label: 'Upload Transportation Document', multiple: true }],
  },

  // ── 22. PAYMENT FROM CUSTOMER (Step 14) ──────────────────────────────────
  {
    id: 22,
    formCode: 'FORM_22_PAYMENT_FROM_CUSTOMER',
    name: 'Payment from Customer',
    category: 'Customer & Supplier Settlement',
    popupCategory: 'INVOICING & PAYMENTS',
    popupOrder: 3,
    phaseId: 'phase-5',
    icon: 'pi pi-dollar',
    description: 'Receivables from customer, TDS/LD deductions, and balance settlement',
    apiEndpoint: '/api/v1/customer-payments',
    fields: [
      { key: 'payment_against_invoice_no', label: 'Payment Against Invoice No.', type: 'text', required: true, colSpan: 2 },
      { key: 'invoice_date', label: 'Invoice Date', type: 'date', colSpan: 1 },
      { key: 'invoice_value', label: 'Invoice Value', type: 'currency', prefix: '₹', colSpan: 1 },
      { key: 'payment_received', label: 'Payment Received', type: 'currency', prefix: '₹', required: true, colSpan: 2 },
      { key: 'payment_received_date', label: 'Payment Received Date', type: 'date', colSpan: 2 },
      { key: 'tds_deducted', label: 'TDS Deducted', type: 'currency', prefix: '₹', colSpan: 1 },
      { key: 'ld_deducted', label: 'LD (Liquidated Damages) Deducted', type: 'currency', prefix: '₹', colSpan: 1 },
      { key: 'balance_amount', label: 'Balance Amount', type: 'currency', prefix: '₹', colSpan: 2 },
    ],
    uploads: [{ key: 'upload_payment_advice', label: 'Upload Payment Advice / Supporting Document', multiple: true }],
  },

  // ── 23. WARRANTY CERTIFICATE ─────────────────────────────────────────────
  {
    id: 23,
    formCode: 'FORM_23_WARRANTY_CERTIFICATE',
    name: 'Warranty Certificate',
    category: 'Customer & Supplier Settlement',
    popupCategory: 'LOGISTICS & SHIPPING',
    popupOrder: 8,
    phaseId: 'phase-5',
    icon: 'pi pi-shield',
    description: 'Manufacturer warranty coverage document referencing PO and invoices',
    apiEndpoint: '/api/v1/warranty-certificates',
    fields: [
      { key: 'certificate_date', label: 'Certificate Date', type: 'date', required: true, colSpan: 2 },
      { key: 'warranty_period', label: 'Warranty Period', type: 'select', options: WARRANTY_PERIOD_OPTIONS, required: true, colSpan: 2 },
      { key: 'po_no', label: 'PO No.', type: 'text', colSpan: 1 },
      { key: 'po_date', label: 'PO Date', type: 'date', colSpan: 1 },
      { key: 'invoice_no', label: 'Invoice No.', type: 'text', colSpan: 1 },
      { key: 'invoice_date', label: 'Invoice Date', type: 'date', colSpan: 1 },
    ],
    uploads: [{ key: 'upload_warranty_certificate', label: 'Upload Warranty Certificate', multiple: true }],
  },

  // ── 24. DELIVERY CHALLAN TO CUSTOMER (Step 13) ───────────────────────────
  {
    id: 24,
    formCode: 'FORM_24_DELIVERY_CHALLAN',
    name: 'Delivery Challan to Customer',
    category: 'Customer & Supplier Settlement',
    popupCategory: 'LOGISTICS & SHIPPING',
    popupOrder: 7,
    phaseId: 'phase-5',
    icon: 'pi pi-send',
    description: 'Dispatch challan with material items and consignee acknowledgement proof',
    apiEndpoint: '/api/v1/delivery-challans',
    fields: [
      { key: 'delivery_challan_no', label: 'Delivery Challan No.', type: 'text', required: true, colSpan: 2 },
      { key: 'delivery_challan_date', label: 'Delivery Challan Date', type: 'date', colSpan: 2 },
    ],
    tableConfig: {
      title: 'Material Details',
      autoCalculateTotal: true,
      unitPriceKey: 'unit_price',
      totalKey: 'total_amount',
      columns: [
        { key: 'sr_no', label: 'Sr. No.', type: 'number', width: '80px' },
        { key: 'description', label: 'Description', type: 'text' },
        { key: 'hsn_sac', label: 'HSN / SAC', type: 'text', width: '140px' },
        { key: 'unit_price', label: 'Unit Price', type: 'currency', width: '140px' },
        { key: 'total_amount', label: 'Total Amount', type: 'currency', width: '160px' },
      ],
    },
    uploads: [{ key: 'upload_delivery_challan', label: 'Upload Delivery Challan', multiple: true }],
  },

  // ── 25. PACKING LIST TO CUSTOMER ─────────────────────────────────────────
  {
    id: 25,
    formCode: 'FORM_25_CUSTOMER_PACKING_LIST',
    name: 'Packing List to Customer',
    category: 'Customer & Supplier Settlement',
    popupCategory: 'LOGISTICS & SHIPPING',
    popupOrder: 2,
    phaseId: 'phase-5',
    icon: 'pi pi-box',
    description: 'Final packing list delivered to the customer with tare and box specifications',
    apiEndpoint: '/api/v1/customer-packing-lists',
    fields: [
      { key: 'packing_list_no', label: 'Packing List No.', type: 'text', required: true, colSpan: 2 },
      { key: 'packing_list_date', label: 'Packing List Date', type: 'date', colSpan: 2 },
      { key: 'gross_weight', label: 'Gross Weight (kg)', type: 'number', colSpan: 1 },
      { key: 'net_weight', label: 'Net Weight (kg)', type: 'number', colSpan: 1 },
      { key: 'total_no_packages', label: 'Total No. Packages', type: 'number', colSpan: 2 },
    ],
    tableConfig: {
      title: 'Material Details',
      autoCalculateTotal: true,
      quantityKey: 'quantity',
      unitPriceKey: 'unit_weight',
      totalKey: 'total_weight',
      columns: [
        { key: 'sr_no', label: 'Sr. No.', type: 'number', width: '80px' },
        { key: 'description', label: 'Description', type: 'text' },
        { key: 'hsn_sac', label: 'HSN / SAC', type: 'text', width: '130px' },
        { key: 'quantity', label: 'Quantity', type: 'number', width: '110px' },
        { key: 'unit_weight', label: 'Unit Weight (kg)', type: 'number', width: '130px' },
        { key: 'total_weight', label: 'Total Weight (kg)', type: 'number', width: '140px' },
      ],
    },
    uploads: [{ key: 'upload_packing_list', label: 'Upload Packing List', multiple: true }],
  },

  // ── 26. TAX INVOICE TO CUSTOMER ──────────────────────────────────────────
  {
    id: 26,
    formCode: 'FORM_26_TAX_INVOICE_CUSTOMER',
    name: 'Tax Invoice to Customer',
    category: 'Customer & Supplier Settlement',
    popupCategory: 'INVOICING & PAYMENTS',
    popupOrder: 1,
    phaseId: 'phase-5',
    icon: 'pi pi-file',
    description: 'Final sales tax invoice billed to the customer for complete supply and service',
    apiEndpoint: '/api/v1/customer-tax-invoices',
    latestApiEndpoint: '/api/v1/customer-tax-invoices/latest',
    fields: [
      { key: 'customer_name', label: 'Customer / Organization Name', type: 'text', required: true, colSpan: 2 },
      { key: 'invoice_no', label: 'Invoice No.', type: 'text', required: true, colSpan: 1 },
      { key: 'invoice_date', label: 'Invoice Date', type: 'date', colSpan: 1 },
      { key: 'gst_pct', label: 'GST (%)', type: 'number', suffix: '%', colSpan: 2 },
    ],
    tableConfig: {
      title: 'Material Description & Pricing',
      autoCalculateTotal: true,
      quantityKey: 'quantity',
      unitPriceKey: 'unit_price',
      totalKey: 'total_amount',
      columns: [
        { key: 'sr_no', label: 'Sr. No.', type: 'number', width: '80px' },
        { key: 'description', label: 'Description', type: 'text' },
        { key: 'hsn_sac', label: 'HSN / SAC', type: 'text', width: '130px' },
        { key: 'quantity', label: 'Quantity', type: 'number', width: '110px' },
        { key: 'unit_price', label: 'Unit Price', type: 'currency', width: '130px' },
        { key: 'total_amount', label: 'Total Amount', type: 'currency', width: '150px' },
      ],
    },
    uploads: [{ key: 'upload_invoice', label: 'Upload Tax Invoice', multiple: true }],
  },

  // ── 27. SHIPPING & CLEARANCE (Step 11 & 12) ──────────────────────────────
  {
    id: 27,
    formCode: 'FORM_27_SHIPPING_CLEARANCE',
    name: 'Shipping & Clearance',
    category: 'Logistics & Customs',
    popupCategory: 'LOGISTICS & SHIPPING',
    popupOrder: 5,
    phaseId: 'phase-4',
    icon: 'pi pi-globe',
    description: 'Port logistics, customs Bill of Entry (BOE), duties, IGST, and clearance tracking',
    apiEndpoint: '/api/v1/bill-of-entries',
    latestApiEndpoint: '/api/v1/bills-of-entry/latest',
    fields: [
      {
        key: 'logistic_mode',
        label: 'Logistic Mode',
        type: 'select',
        options: ['Air Freight', 'Sea Ocean Freight', 'Courier Express', 'Land Border'],
        colSpan: 1,
      },
      { key: 'shipment_date', label: 'Shipment Date', type: 'date', colSpan: 1 },
      { key: 'awb_bl_no', label: 'AWB / Bill of Lading No.', type: 'text', required: true, colSpan: 2 },
      { key: 'flight_vessel_name', label: 'Flight / Vessel Name', type: 'text', colSpan: 1 },
      { key: 'flight_vessel_no', label: 'Flight / Vessel No.', type: 'text', colSpan: 1 },
      { key: 'port_loading', label: 'Port / Airport of Loading', type: 'text', colSpan: 1 },
      { key: 'port_discharge', label: 'Port / Airport of Discharge', type: 'text', colSpan: 1 },
      { key: 'bill_of_entry_no', label: 'Bill of Entry (BOE) No.', type: 'text', required: true, colSpan: 2 },
      { key: 'boe_filing_date', label: 'BOE Filing Date', type: 'date', colSpan: 2 },
      { key: 'total_assessable_value', label: 'Total Assessable Value (INR)', type: 'currency', prefix: '₹', colSpan: 1 },
      { key: 'basic_custom_duty_bcd', label: 'Basic Custom Duty (BCD)', type: 'currency', prefix: '₹', colSpan: 1 },
      { key: 'sws', label: 'SWS (Social Welfare Surcharge)', type: 'currency', prefix: '₹', colSpan: 1 },
      { key: 'igst', label: 'IGST (Customs)', type: 'currency', prefix: '₹', colSpan: 1 },
      { key: 'duty_paid_date', label: 'Duty Paid Date', type: 'date', colSpan: 1 },
      { key: 'challan_no', label: 'Duty Challan No.', type: 'text', colSpan: 1 },
      { key: 'payment_ref_no', label: 'Transaction / Payment Ref No.', type: 'text', colSpan: 2 },
      { key: 'customs_location', label: 'Customs Location', type: 'multilocation', colSpan: 2 },
      { key: 'cfs_name', label: 'CFS Name (Container Freight Station)', type: 'text', colSpan: 2 },
    ],
    uploads: [
      { key: 'upload_shipping_doc', label: 'Upload Shipping Document' },
      { key: 'upload_boe', label: 'Upload Bill of Entry (BOE)' },
      { key: 'upload_other_doc', label: 'Upload Other Supporting Documents' },
    ],
  },

  // ── 28. FREIGHT FORWARDER / CHA DETAILS ──────────────────────────────────
  {
    id: 28,
    formCode: 'FORM_28_FREIGHT_CHA',
    name: 'Freight Forwarder / CHA Details',
    category: 'Logistics & Customs',
    popupCategory: 'LOGISTICS & SHIPPING',
    popupOrder: 4,
    phaseId: 'phase-4',
    icon: 'pi pi-users',
    description: 'Customs House Agent (CHA) invoices, freight handling disbursements and fee records',
    apiEndpoint: '/api/v1/customs-clearances',
    fields: [
      { key: 'freight_forwarder_name', label: 'Freight Forwarder Name', type: 'text', colSpan: 2 },
      { key: 'cha_name', label: 'CHA Name (Custom House Agent)', type: 'text', required: true, colSpan: 2 },
      { key: 'invoice_no', label: 'Invoice No.', type: 'text', required: true, colSpan: 1 },
      { key: 'invoice_date', label: 'Invoice Date', type: 'date', colSpan: 1 },
      { key: 'invoice_amount', label: 'Invoice Amount', type: 'currency', prefix: '₹', colSpan: 1 },
      { key: 'payment_date', label: 'Payment Date', type: 'date', colSpan: 1 },
      { key: 'payment_amount', label: 'Payment Amount', type: 'currency', prefix: '₹', colSpan: 2 },
    ],
    tableConfig: {
      title: 'Description of Services',
      columns: [
        { key: 'sr_no', label: 'Sr. No.', type: 'number', width: '80px' },
        { key: 'description', label: 'Description', type: 'text' },
        { key: 'amount', label: 'Amount (₹)', type: 'currency', width: '160px' },
      ],
    },
    uploads: [{ key: 'upload_supporting_doc', label: 'Upload Supporting Documents', multiple: true }],
  },

  // ── 29. BID DOCUMENT - TECHNO COMMERCIAL TENDER ─────────────────────────
  {
    id: 29,
    formCode: 'FORM_29_BID_DOC_TECHNO_COMMERCIAL',
    name: 'Bid Document - Techno Commercial Tender',
    category: 'Pre-Bidding & Tenders',
    popupCategory: 'BID PREPARATION & SUBMISSION',
    popupOrder: 2,
    phaseId: 'phase-1',
    icon: 'pi pi-file-check',
    description: 'Techno commercial tender bid submission, delivery terms, warranty, and material price schedule',
    apiEndpoint: '/api/v1/bid-document-techno-commercial',
    latestApiEndpoint: '/api/v1/bid-document-techno-commercial/latest',
    fields: [
      { key: 'customer_name', label: 'Customer / Organization Name', type: 'text', required: true, colSpan: 2 },
      { key: 'tender_title', label: 'Tender Title', type: 'text', required: true, colSpan: 2 },
      { key: 'tender_no', label: 'Tender No.', type: 'text', required: true, colSpan: 1 },
      { key: 'tender_issue_date', label: 'Tender Issue Date', type: 'date', colSpan: 1 },
      { key: 'total_no_corrigendum_issued', label: 'Total No. Corrigendum Issued', type: 'number', colSpan: 1 },
      { key: 'closing_date_time', label: 'Closing Date & Time', type: 'datetime', colSpan: 2 },
      { key: 'opening_date_time', label: 'Opening Date & Time', type: 'datetime', colSpan: 2 },
      { key: 'bid_submission_date', label: 'Bid Submission Date', type: 'date', colSpan: 1 },
      { key: 'delivery_terms', label: 'Delivery Terms (Incoterms)', type: 'select', options: INCOTERMS_OPTIONS, colSpan: 1 },
      { key: 'delivery_period', label: 'Delivery Period (Weeks)', type: 'number', suffix: 'weeks', placeholder: 'e.g. 4, 8, 12', colSpan: 1 },
      { key: 'bid_validity', label: 'Bid Validity (Days)', type: 'number', suffix: 'days', placeholder: 'e.g. 30, 60, 90', colSpan: 1 },
      { key: 'payment_terms', label: 'Payment Terms', type: 'text', colSpan: 1 },
      { key: 'warranty_period', label: 'Warranty Period', type: 'select', options: WARRANTY_PERIOD_OPTIONS, colSpan: 2 },
      { key: 'gst_pct', label: 'GST (%)', type: 'number', suffix: '%', colSpan: 2 },
    ],
    tableConfig: {
      title: 'Bid Materials/Services & Pricing',
      autoCalculateTotal: true,
      hasCurrencySelect: true,
      quantityKey: 'quantity',
      unitPriceKey: 'unit_price',
      totalKey: 'total_amount',
      columns: [
        { key: 'sr_no', label: 'Sr. No.', type: 'number', width: '80px' },
        { key: 'description', label: 'Description', type: 'text' },
        { key: 'hsn_sac', label: 'HSN / SAC', type: 'text', width: '130px' },
        { key: 'quantity', label: 'Quantity', type: 'number', width: '110px' },
        { key: 'unit_price', label: 'Unit Price', type: 'currency', width: '130px' },
        { key: 'total_amount', label: 'Total Amount', type: 'currency', width: '150px' },
      ],
    },
    uploads: [{ key: 'upload_bid_document', label: 'Upload Bid Document', multiple: true }],
  },

  // ── 30. TECHNO COMMERCIAL TENDER ─────────────────────────────────────────
  {
    id: 30,
    formCode: 'FORM_30_TECHNO_COMMERCIAL_TENDER',
    name: 'Techno Commercial Tender',
    category: 'Pre-Bidding & Tenders',
    popupCategory: 'ENQUIRY & TENDER',
    popupOrder: 8,
    phaseId: 'phase-1',
    icon: 'pi pi-file-edit',
    description: 'Techno commercial tender enquiry terms, submission deadlines, EMD, fee, and requirements',
    apiEndpoint: '/api/v1/techno-commercial-tenders',
    latestApiEndpoint: '/api/v1/techno-commercial-tenders/latest',
    fields: [
      { key: 'pqb_no', label: 'PQB No.', type: 'text', colSpan: 2 },
      { key: 'tender_title', label: 'Tender Title', type: 'text', required: true, colSpan: 2 },
      { key: 'tender_no', label: 'Tender No.', type: 'text', required: true, colSpan: 2 },
      { key: 'tender_issue_date', label: 'Tender Issue Date', type: 'date', colSpan: 2 },
      { key: 'bid_submission_due_date_time', label: 'Bid Submission Due Date & Time', type: 'datetime', colSpan: 2 },
      { key: 'bid_opening_date_time', label: 'Bid Opening Date & Time', type: 'datetime', colSpan: 2 },
      { key: 'tender_fee', label: 'Tender Fee', type: 'currency', prefix: '₹', colSpan: 1 },
      { key: 'emd', label: 'EMD (Earnest Money Deposit)', type: 'currency', prefix: '₹', colSpan: 1 },
      { key: 'tender_validity', label: 'Tender Validity (Days)', type: 'number', suffix: 'days', placeholder: 'e.g. 30, 60, 90', colSpan: 2 },
    ],
    tableConfig: {
      title: 'Requirements',
      columns: [
        { key: 'sr_no', label: 'Sr. No.', type: 'number', width: '80px' },
        { key: 'description', label: 'Description', type: 'text' },
        { key: 'unit', label: 'Unit', type: 'text', width: '120px' },
        { key: 'quantity', label: 'Quantity', type: 'number', width: '120px' },
      ],
    },
    uploads: [{ key: 'upload_techno_commercial_tender', label: 'Upload Techno Commercial Tender Document', multiple: true }],
  },

  // ── 31. BID DOCUMENT - LIMITED TENDER ENQUIRY (LTE) ─────────────────────
  {
    id: 31,
    formCode: 'FORM_31_BID_DOC_LTE',
    name: 'Bid Document - Limited Tender Enquiry (LTE)',
    category: 'Pre-Bidding & Tenders',
    popupCategory: 'BID PREPARATION & SUBMISSION',
    popupOrder: 3,
    phaseId: 'phase-1',
    icon: 'pi pi-book',
    description: 'Limited tender enquiry bid submission data, delivery terms, corrigendum, and material pricing',
    apiEndpoint: '/api/v1/bid-document-lte',
    latestApiEndpoint: '/api/v1/bid-document-lte/latest',
    fields: [
      { key: 'customer_name', label: 'Customer / Organization Name', type: 'text', required: true, colSpan: 2 },
      { key: 'tender_title', label: 'Tender Title', type: 'text', required: true, colSpan: 2 },
      { key: 'tender_no', label: 'Tender No.', type: 'text', required: true, colSpan: 1 },
      { key: 'tender_issue_date', label: 'Tender Issue Date', type: 'date', colSpan: 1 },
      { key: 'total_no_corrigendum_issued', label: 'Total No. Corrigendum Issued', type: 'number', colSpan: 1 },
      { key: 'closing_date_time', label: 'Closing Date & Time', type: 'datetime', colSpan: 2 },
      { key: 'opening_date_time', label: 'Opening Date & Time', type: 'datetime', colSpan: 2 },
      { key: 'bid_submission_date', label: 'Bid Submission Date', type: 'date', colSpan: 1 },
      { key: 'delivery_terms', label: 'Delivery Terms (Incoterms)', type: 'select', options: INCOTERMS_OPTIONS, colSpan: 1 },
      { key: 'delivery_period', label: 'Delivery Period (Weeks)', type: 'number', suffix: 'weeks', placeholder: 'e.g. 4, 8, 12', colSpan: 1 },
      { key: 'bid_validity', label: 'Bid Validity (Days)', type: 'number', suffix: 'days', placeholder: 'e.g. 30, 60, 90', colSpan: 1 },
      { key: 'payment_terms', label: 'Payment Terms', type: 'text', colSpan: 1 },
      { key: 'warranty_period', label: 'Warranty Period', type: 'select', options: WARRANTY_PERIOD_OPTIONS, colSpan: 2 },
      { key: 'gst_pct', label: 'GST (%)', type: 'number', suffix: '%', colSpan: 2 },
    ],
    tableConfig: {
      title: 'Bid Materials/Services & Pricing',
      autoCalculateTotal: true,
      hasCurrencySelect: true,
      quantityKey: 'quantity',
      unitPriceKey: 'unit_price',
      totalKey: 'total_amount',
      columns: [
        { key: 'sr_no', label: 'Sr. No.', type: 'number', width: '80px' },
        { key: 'description', label: 'Description', type: 'text' },
        { key: 'hsn_sac', label: 'HSN / SAC', type: 'text', width: '130px' },
        { key: 'quantity', label: 'Quantity', type: 'number', width: '110px' },
        { key: 'unit_price', label: 'Unit Price', type: 'currency', width: '130px' },
        { key: 'total_amount', label: 'Total Amount', type: 'currency', width: '150px' },
      ],
    },
    uploads: [{ key: 'upload_bid_document_lte', label: 'Upload Bid Document (LTE)', multiple: true }],
  },

  // ── 32. E-WAY BILL ───────────────────────────────────────────────────────
  {
    id: 32,
    formCode: 'FORM_32_EWAY_BILL',
    name: 'E-Way Bill',
    category: 'Logistics & Customs',
    popupCategory: 'LOGISTICS & SHIPPING',
    popupOrder: 6,
    phaseId: 'phase-4',
    icon: 'pi pi-truck',
    description: 'Electronic waybill tracking for movement of goods, transport details, and consignment validity',
    apiEndpoint: '/api/v1/eway-bills',
    fields: [
      { key: 'eway_bill_no', label: 'E-Way Bill No.', type: 'text', required: true, colSpan: 2 },
      { key: 'eway_bill_date', label: 'E-Way Bill Date', type: 'date', required: true, colSpan: 2 },
      { key: 'valid_from', label: 'Valid From', type: 'date', colSpan: 2 },
      { key: 'valid_until', label: 'Valid Until', type: 'date', colSpan: 2 },
      { key: 'document_no', label: 'Document No.', type: 'text', colSpan: 2 },
      { key: 'document_date', label: 'Document Date', type: 'date', colSpan: 2 },
      { key: 'value', label: 'Value', type: 'currency', prefix: '₹', colSpan: 2 },
      { key: 'place_of_dispatch', label: 'Place of Dispatch', type: 'text', colSpan: 2 },
      { key: 'place_of_delivery', label: 'Place of Delivery', type: 'text', colSpan: 2 },
      { key: 'transporter', label: 'Transporter', type: 'text', colSpan: 2 },
      { key: 'mode', label: 'Mode', type: 'select', options: EWAY_BILL_MODE_OPTIONS, colSpan: 2 },
      { key: 'vehicle_trans_doc_no', label: 'Vehicle / Trans Doc No.', type: 'text', colSpan: 2 },
    ],
    uploads: [{ key: 'upload_eway_bill', label: 'Upload E-Way Bill', multiple: true }],
  },

  // ── 33. SINGLE TENDER ENQUIRY (STE) ──────────────────────────────────────
  {
    id: 33,
    formCode: 'FORM_33_STE',
    name: 'Single Tender Enquiry (STE)',
    category: 'Pre-Bidding & Tenders',
    popupCategory: 'ENQUIRY & TENDER',
    popupOrder: 3,
    phaseId: 'phase-1',
    icon: 'pi pi-file-edit',
    description: 'Single tender enquiry (STE) terms, submission deadlines, EMD, fee, and requirements',
    apiEndpoint: '/api/v1/single-tender-enquiries',
    latestApiEndpoint: '/api/v1/single-tender-enquiries/latest',
    fields: [
      { key: 'pqb_no', label: 'PQB No.', type: 'text', colSpan: 2 },
      { key: 'tender_title', label: 'Tender Title', type: 'text', required: true, colSpan: 2 },
      { key: 'tender_no', label: 'Tender No.', type: 'text', required: true, colSpan: 2 },
      { key: 'tender_issue_date', label: 'Tender Issue Date', type: 'date', colSpan: 2 },
      { key: 'bid_submission_due_date_time', label: 'Bid Submission Due Date & Time', type: 'datetime', colSpan: 2 },
      { key: 'bid_opening_date_time', label: 'Bid Opening Date & Time', type: 'datetime', colSpan: 2 },
      { key: 'tender_fee', label: 'Tender Fee', type: 'currency', prefix: '₹', colSpan: 1 },
      { key: 'emd', label: 'EMD', type: 'currency', prefix: '₹', colSpan: 1 },
      { key: 'tender_validity', label: 'Tender Validity (Days)', type: 'number', suffix: 'days', placeholder: 'e.g. 30, 60, 90', colSpan: 2 },
    ],
    tableConfig: {
      title: 'Requirements',
      columns: [
        { key: 'sr_no', label: 'Sr. No.', type: 'number', width: '80px' },
        { key: 'description', label: 'Description', type: 'text' },
        { key: 'unit', label: 'Unit', type: 'text', width: '120px' },
        { key: 'quantity', label: 'Quantity', type: 'number', width: '120px' },
      ],
    },
    uploads: [{ key: 'upload_ste', label: 'Upload STE', multiple: true }],
  },

  // ── 34. BID DOCUMENT - SINGLE TENDER ENQUIRY (STE) ───────────────────────
  {
    id: 34,
    formCode: 'FORM_34_BID_DOC_STE',
    name: 'Bid Document - Single Tender Enquiry (STE)',
    category: 'Pre-Bidding & Tenders',
    popupCategory: 'BID PREPARATION & SUBMISSION',
    popupOrder: 4,
    phaseId: 'phase-1',
    icon: 'pi pi-book',
    description: 'Single tender enquiry (STE) bid submission data, delivery terms, corrigendum, and material pricing',
    apiEndpoint: '/api/v1/bid-document-ste',
    latestApiEndpoint: '/api/v1/bid-document-ste/latest',
    fields: [
      { key: 'customer_name', label: 'Customer / Organization Name', type: 'text', required: true, colSpan: 2 },
      { key: 'tender_title', label: 'Tender Title', type: 'text', required: true, colSpan: 2 },
      { key: 'tender_no', label: 'Tender No.', type: 'text', required: true, colSpan: 1 },
      { key: 'tender_issue_date', label: 'Tender Issue Date', type: 'date', colSpan: 1 },
      { key: 'total_no_corrigendum_issued', label: 'Total No. Corrigendum Issued', type: 'number', colSpan: 1 },
      { key: 'closing_date_time', label: 'Closing Date & Time', type: 'datetime', colSpan: 2 },
      { key: 'opening_date_time', label: 'Opening Date & Time', type: 'datetime', colSpan: 2 },
      { key: 'bid_submission_date', label: 'Bid Submission Date', type: 'date', colSpan: 1 },
      { key: 'delivery_terms', label: 'Delivery Terms', type: 'select', options: INCOTERMS_OPTIONS, colSpan: 1 },
      { key: 'delivery_period', label: 'Delivery Period (Weeks)', type: 'number', suffix: 'weeks', placeholder: 'e.g. 4, 8, 12', colSpan: 1 },
      { key: 'bid_validity', label: 'Bid Validity (Days)', type: 'number', suffix: 'days', placeholder: 'e.g. 30, 60, 90', colSpan: 1 },
      { key: 'payment_terms', label: 'Payment Terms', type: 'text', colSpan: 1 },
      { key: 'warranty_period', label: 'Warranty Period', type: 'select', options: WARRANTY_PERIOD_OPTIONS, colSpan: 2 },
      { key: 'gst_pct', label: 'GST (%)', type: 'number', suffix: '%', colSpan: 2 },
    ],
    tableConfig: {
      title: 'Bid Materials/Services & Pricing',
      autoCalculateTotal: true,
      hasCurrencySelect: true,
      quantityKey: 'quantity',
      unitPriceKey: 'unit_price',
      totalKey: 'total_amount',
      columns: [
        { key: 'sr_no', label: 'Sr. No.', type: 'number', width: '80px' },
        { key: 'description', label: 'Description', type: 'text' },
        { key: 'hsn_sac', label: 'HSN / SAC', type: 'text', width: '130px' },
        { key: 'quantity', label: 'Quantity', type: 'number', width: '110px' },
        { key: 'unit_price', label: 'Unit Price', type: 'currency', width: '130px' },
        { key: 'total_amount', label: 'Total Amount', type: 'currency', width: '150px' },
      ],
    },
    uploads: [{ key: 'upload_bid_document', label: 'Upload Bid Document', multiple: true }],
  },

  // ── 35. INTERNATIONAL COMPETITIVE BIDDING (ICB) ──────────────────────────
  {
    id: 35,
    formCode: 'FORM_35_ICB',
    name: 'International Competitive Bidding (ICB)',
    category: 'Pre-Bidding & Tenders',
    popupCategory: 'ENQUIRY & TENDER',
    popupOrder: 6,
    phaseId: 'phase-1',
    icon: 'pi pi-file-edit',
    description: 'International competitive bidding (ICB) terms, submission deadlines, EMD, fee, and requirements',
    apiEndpoint: '/api/v1/international-competitive-biddings',
    latestApiEndpoint: '/api/v1/international-competitive-biddings/latest',
    fields: [
      { key: 'pqb_no', label: 'PQB No.', type: 'text', colSpan: 2 },
      { key: 'tender_title', label: 'Tender Title', type: 'text', required: true, colSpan: 2 },
      { key: 'tender_no', label: 'Tender No.', type: 'text', required: true, colSpan: 2 },
      { key: 'tender_issue_date', label: 'Tender Issue Date', type: 'date', colSpan: 2 },
      { key: 'bid_submission_due_date_time', label: 'Bid Submission Due Date & Time', type: 'datetime', colSpan: 2 },
      { key: 'bid_opening_date_time', label: 'Bid Opening Date & Time', type: 'datetime', colSpan: 2 },
      { key: 'tender_fee', label: 'Tender Fee', type: 'currency', prefix: '₹', colSpan: 1 },
      { key: 'emd', label: 'EMD', type: 'currency', prefix: '₹', colSpan: 1 },
      { key: 'tender_validity', label: 'Tender Validity (Days)', type: 'number', suffix: 'days', placeholder: 'e.g. 30, 60, 90', colSpan: 2 },
    ],
    tableConfig: {
      title: 'Requirements',
      columns: [
        { key: 'sr_no', label: 'Sr. No.', type: 'number', width: '80px' },
        { key: 'description', label: 'Description', type: 'text' },
        { key: 'unit', label: 'Unit', type: 'text', width: '120px' },
        { key: 'quantity', label: 'Quantity', type: 'number', width: '120px' },
      ],
    },
    uploads: [{ key: 'upload_icb', label: 'Upload ICB Document', multiple: true }],
  },

  // ── 36. BID DOCUMENT - INTERNATIONAL COMPETITIVE BIDDING (ICB) ───────────
  {
    id: 36,
    formCode: 'FORM_36_BID_DOC_ICB',
    name: 'Bid Document - International Competitive Bidding (ICB)',
    category: 'Pre-Bidding & Tenders',
    popupCategory: 'BID PREPARATION & SUBMISSION',
    popupOrder: 5,
    phaseId: 'phase-1',
    icon: 'pi pi-book',
    description: 'International competitive bidding (ICB) bid submission data, delivery terms, corrigendum, and material pricing',
    apiEndpoint: '/api/v1/bid-document-icb',
    latestApiEndpoint: '/api/v1/bid-document-icb/latest',
    fields: [
      { key: 'customer_name', label: 'Customer / Organization Name', type: 'text', required: true, colSpan: 2 },
      { key: 'tender_title', label: 'Tender Title', type: 'text', required: true, colSpan: 2 },
      { key: 'tender_no', label: 'Tender No.', type: 'text', required: true, colSpan: 1 },
      { key: 'tender_issue_date', label: 'Tender Issue Date', type: 'date', colSpan: 1 },
      { key: 'total_no_corrigendum_issued', label: 'Total No. Corrigendum Issued', type: 'number', colSpan: 1 },
      { key: 'closing_date_time', label: 'Closing Date & Time', type: 'datetime', colSpan: 2 },
      { key: 'opening_date_time', label: 'Opening Date & Time', type: 'datetime', colSpan: 2 },
      { key: 'bid_submission_date', label: 'Bid Submission Date', type: 'date', colSpan: 1 },
      { key: 'delivery_terms', label: 'Delivery Terms', type: 'select', options: INCOTERMS_OPTIONS, colSpan: 1 },
      { key: 'delivery_period', label: 'Delivery Period (Weeks)', type: 'number', suffix: 'weeks', placeholder: 'e.g. 4, 8, 12', colSpan: 1 },
      { key: 'bid_validity', label: 'Bid Validity (Days)', type: 'number', suffix: 'days', placeholder: 'e.g. 30, 60, 90', colSpan: 1 },
      { key: 'payment_terms', label: 'Payment Terms', type: 'text', colSpan: 1 },
      { key: 'warranty_period', label: 'Warranty Period', type: 'select', options: WARRANTY_PERIOD_OPTIONS, colSpan: 2 },
      { key: 'gst_pct', label: 'GST (%)', type: 'number', suffix: '%', colSpan: 2 },
    ],
    tableConfig: {
      title: 'Bid Materials/Services & Pricing',
      autoCalculateTotal: true,
      hasCurrencySelect: true,
      quantityKey: 'quantity',
      unitPriceKey: 'unit_price',
      totalKey: 'total_amount',
      columns: [
        { key: 'sr_no', label: 'Sr. No.', type: 'number', width: '80px' },
        { key: 'description', label: 'Description', type: 'text' },
        { key: 'hsn_sac', label: 'HSN / SAC', type: 'text', width: '130px' },
        { key: 'quantity', label: 'Quantity', type: 'number', width: '110px' },
        { key: 'unit_price', label: 'Unit Price', type: 'currency', width: '130px' },
        { key: 'total_amount', label: 'Total Amount', type: 'currency', width: '150px' },
      ],
    },
    uploads: [{ key: 'upload_bid_document', label: 'Upload Bid Document', multiple: true }],
  },

  // ── 37. GLOBAL TENDER ENQUIRY (GTE) ──────────────────────────────────────
  {
    id: 37,
    formCode: 'FORM_37_GTE',
    name: 'Global Tender Enquiry (GTE)',
    category: 'Pre-Bidding & Tenders',
    popupCategory: 'ENQUIRY & TENDER',
    popupOrder: 10,
    phaseId: 'phase-1',
    icon: 'pi pi-globe',
    description:
      'Global tender enquiry (GTE) terms, submission deadlines, tender fee, EMD, delivery terms, and requirements',
    apiEndpoint: '/api/v1/global-tender-enquiries',
    latestApiEndpoint: '/api/v1/global-tender-enquiries/latest',
    fields: [
      { key: 'customer_name', label: 'Customer / Organization Name', type: 'text', required: true, colSpan: 2 },
      { key: 'tender_title', label: 'Tender Title', type: 'text', required: true, colSpan: 2 },
      { key: 'tender_no', label: 'Tender No.', type: 'text', required: true, colSpan: 2 },
      { key: 'tender_issue_date', label: 'Tender Issue Date', type: 'date', colSpan: 2 },
      { key: 'closing_date_time', label: 'Closing Date & Time', type: 'datetime', colSpan: 2 },
      { key: 'opening_date_time', label: 'Opening Date & Time', type: 'datetime', colSpan: 2 },
      { key: 'tender_fee', label: 'Tender Fee', type: 'currency', prefix: '₹', colSpan: 2 },
      { key: 'emd', label: 'EMD', type: 'currency', hasCurrencySelect: true, colSpan: 2 },
      {
        key: 'mode_of_submission',
        label: 'Mode of Submission',
        type: 'select',
        options: ['Online Portal', 'Physical Tender Box', 'Email Submission'],
        colSpan: 2,
      },
      { key: 'validity', label: 'Validity (Days)', type: 'number', suffix: 'days', placeholder: 'e.g. 30, 60, 90', colSpan: 2 },
      { key: 'delivery_terms', label: 'Delivery Terms', type: 'select', options: INCOTERMS_OPTIONS, colSpan: 1 },
      { key: 'delivery_period', label: 'Delivery Period (Weeks)', type: 'number', suffix: 'weeks', placeholder: 'e.g. 4, 8, 12', colSpan: 1 },
      { key: 'payment_terms', label: 'Payment Terms', type: 'text', colSpan: 1 },
      { key: 'warranty_period', label: 'Warranty Period', type: 'select', options: WARRANTY_PERIOD_OPTIONS, colSpan: 1 },
    ],
    tableConfig: {
      title: 'Requirements',
      columns: [
        { key: 'sr_no', label: 'Sr. No.', type: 'number', width: '80px' },
        { key: 'description', label: 'Description', type: 'text' },
        { key: 'unit', label: 'Unit', type: 'text', width: '120px' },
        { key: 'quantity', label: 'Quantity', type: 'number', width: '120px' },
      ],
    },
    uploads: [{ key: 'upload_tender_document', label: 'Upload Tender Document', multiple: true }],
  },

  // ── 38. BID DOCUMENT - GLOBAL TENDER ENQUIRY (GTE) ───────────────────────
  {
    id: 38,
    formCode: 'FORM_38_BID_DOC_GTE',
    name: 'Bid Document - Global Tender Enquiry (GTE)',
    category: 'Pre-Bidding & Tenders',
    popupCategory: 'BID PREPARATION & SUBMISSION',
    popupOrder: 6,
    phaseId: 'phase-1',
    icon: 'pi pi-book',
    description:
      'Global tender enquiry (GTE) bid submission data, delivery terms, corrigendum, and material pricing',
    apiEndpoint: '/api/v1/bid-document-gte',
    latestApiEndpoint: '/api/v1/bid-document-gte/latest',
    fields: [
      { key: 'customer_name', label: 'Customer / Organization Name', type: 'text', required: true, colSpan: 2 },
      { key: 'tender_title', label: 'Tender Title', type: 'text', required: true, colSpan: 2 },
      { key: 'tender_no', label: 'Tender No.', type: 'text', required: true, colSpan: 1 },
      { key: 'tender_issue_date', label: 'Tender Issue Date', type: 'date', colSpan: 1 },
      { key: 'total_no_corrigendum_issued', label: 'Total No. Corrigendum Issued', type: 'number', colSpan: 1 },
      { key: 'closing_date_time', label: 'Closing Date & Time', type: 'datetime', colSpan: 2 },
      { key: 'opening_date_time', label: 'Opening Date & Time', type: 'datetime', colSpan: 2 },
      { key: 'bid_submission_date', label: 'Bid Submission Date', type: 'date', colSpan: 1 },
      { key: 'delivery_terms', label: 'Delivery Terms', type: 'select', options: INCOTERMS_OPTIONS, colSpan: 1 },
      { key: 'delivery_period', label: 'Delivery Period (Weeks)', type: 'number', suffix: 'weeks', placeholder: 'e.g. 4, 8, 12', colSpan: 1 },
      { key: 'bid_validity', label: 'Bid Validity (Days)', type: 'number', suffix: 'days', placeholder: 'e.g. 30, 60, 90', colSpan: 1 },
      { key: 'payment_terms', label: 'Payment Terms', type: 'text', colSpan: 1 },
      { key: 'warranty_period', label: 'Warranty Period', type: 'select', options: WARRANTY_PERIOD_OPTIONS, colSpan: 2 },
      { key: 'gst_pct', label: 'GST (%)', type: 'number', suffix: '%', colSpan: 2 },
    ],
    tableConfig: {
      title: 'Bid Materials/Services & Pricing',
      autoCalculateTotal: true,
      hasCurrencySelect: true,
      quantityKey: 'quantity',
      unitPriceKey: 'unit_price',
      totalKey: 'total_amount',
      columns: [
        { key: 'sr_no', label: 'Sr. No.', type: 'number', width: '80px' },
        { key: 'description', label: 'Description', type: 'text' },
        { key: 'hsn_sac', label: 'HSN / SAC', type: 'text', width: '130px' },
        { key: 'quantity', label: 'Quantity', type: 'number', width: '110px' },
        { key: 'unit_price', label: 'Unit Price', type: 'currency', width: '130px' },
        { key: 'total_amount', label: 'Total Amount', type: 'currency', width: '150px' },
      ],
    },
    uploads: [{ key: 'upload_bid_document', label: 'Upload Bid Document', multiple: true }],
  },

  // ── 39. BID DOCUMENT - EOI ───────────────────────────────────────────────
  {
    id: 39,
    formCode: 'FORM_39_BID_DOC_EOI',
    name: 'Bid Document - EOI',
    category: 'Pre-Bidding & Tenders',
    popupCategory: 'BID PREPARATION & SUBMISSION',
    popupOrder: 7,
    phaseId: 'phase-1',
    icon: 'pi pi-book',
    description:
      'Expression of Interest (EOI) bid submission data, corrigendum count, and offered materials/services pricing',
    apiEndpoint: '/api/v1/bid-document-eoi',
    latestApiEndpoint: '/api/v1/bid-document-eoi/latest',
    fields: [
      { key: 'eoi_title', label: 'EOI Title', type: 'text', required: true, colSpan: 2 },
      { key: 'eoi_no', label: 'EOI No.', type: 'text', required: true, colSpan: 2 },
      { key: 'eoi_date', label: 'EOI Date', type: 'date', colSpan: 1 },
      { key: 'total_no_corrigendum_issued', label: 'Total No. Corrigendum Issued', type: 'number', colSpan: 1 },
      { key: 'eoi_closing_date_time', label: 'EOI Closing Date & Time', type: 'datetime', colSpan: 2 },
      { key: 'eoi_opening_date_time', label: 'EOI Opening Date & Time', type: 'datetime', colSpan: 2 },
      { key: 'bid_submission_date', label: 'Bid Submission Date', type: 'date', colSpan: 2 },
    ],
    tableConfig: {
      title: 'Offered Materials/Services & Pricing',
      autoCalculateTotal: true,
      hasCurrencySelect: true,
      quantityKey: 'quantity',
      unitPriceKey: 'unit_price',
      totalKey: 'total_amount',
      columns: [
        { key: 'sr_no', label: 'Sr. No.', type: 'number', width: '80px' },
        { key: 'description', label: 'Description', type: 'text' },
        { key: 'hsn_sac', label: 'HSN / SAC', type: 'text', width: '130px' },
        { key: 'quantity', label: 'Quantity', type: 'number', width: '110px' },
        { key: 'unit_price', label: 'Unit Price', type: 'currency', width: '130px' },
        { key: 'total_amount', label: 'Total Amount', type: 'currency', width: '150px' },
      ],
    },
    uploads: [{ key: 'upload_bid_document_eoi', label: 'Upload Bid Document - EOI', multiple: true }],
  },

  // ── 40. E-TENDER ─────────────────────────────────────────────────────────
  {
    id: 40,
    formCode: 'FORM_40_E_TENDER',
    name: 'E-Tender',
    category: 'Pre-Bidding & Tenders',
    popupCategory: 'ENQUIRY & TENDER',
    popupOrder: 11,
    phaseId: 'phase-1',
    icon: 'pi pi-desktop',
    description:
      'Electronic tender (E-Tender) details, submission schedule, tender fee, EMD, and requirements',
    apiEndpoint: '/api/v1/e-tenders',
    latestApiEndpoint: '/api/v1/e-tenders/latest',
    fields: [
      { key: 'tender_title', label: 'Tender Title', type: 'text', required: true, colSpan: 2 },
      { key: 'tender_no', label: 'Tender No.', type: 'text', required: true, colSpan: 2 },
      { key: 'tender_issue_date', label: 'Tender Issue Date', type: 'date', colSpan: 2 },
      { key: 'closing_date_time', label: 'Closing Date & Time', type: 'datetime', colSpan: 2 },
      { key: 'opening_date_time', label: 'Opening Date & Time', type: 'datetime', colSpan: 2 },
      { key: 'tender_fee', label: 'Tender Fee', type: 'currency', colSpan: 1 },
      { key: 'emd', label: 'EMD', type: 'currency', colSpan: 1 },
      { key: 'currency', label: 'Currency', type: 'select', options: CURRENCY_OPTIONS, colSpan: 1 },
      {
        key: 'supply_location',
        label: 'Location of Supply of Materials',
        type: 'multilocation',
        colSpan: 4,
      },
    ],
    tableConfig: {
      title: 'Requirements',
      columns: [
        { key: 'sr_no', label: 'Sr. No.', type: 'number', width: '80px' },
        { key: 'description', label: 'Description', type: 'text' },
        { key: 'unit', label: 'Unit', type: 'text', width: '120px' },
        { key: 'quantity', label: 'Quantity', type: 'number', width: '120px' },
      ],
    },
    uploads: [{ key: 'upload_tender_document', label: 'Upload Tender Document', multiple: true }],
  },

  // ── 41. BID DOCUMENT - E-TENDER ──────────────────────────────────────────
  {
    id: 41,
    formCode: 'FORM_41_BID_DOC_E_TENDER',
    name: 'Bid Document - E-Tender',
    category: 'Pre-Bidding & Tenders',
    popupCategory: 'BID PREPARATION & SUBMISSION',
    popupOrder: 8,
    phaseId: 'phase-1',
    icon: 'pi pi-book',
    description:
      'E-Tender bid submission data, corrigendum count, tender fee, EMD, GST, and quoted materials pricing',
    apiEndpoint: '/api/v1/bid-document-e-tender',
    latestApiEndpoint: '/api/v1/bid-document-e-tender/latest',
    fields: [
      { key: 'tender_title', label: 'Tender Title', type: 'text', required: true, colSpan: 2 },
      { key: 'tender_no', label: 'Tender No.', type: 'text', required: true, colSpan: 2 },
      { key: 'tender_issue_date', label: 'Tender Issue Date', type: 'date', colSpan: 1 },
      { key: 'closing_date_time', label: 'Closing Date & Time', type: 'datetime', colSpan: 1 },
      { key: 'opening_date_time', label: 'Opening Date & Time', type: 'datetime', colSpan: 1 },
      { key: 'bid_submission_date', label: 'Bid Submission Date', type: 'date', colSpan: 1 },
      { key: 'corrigendum_issued', label: 'Corrigendum Issued', type: 'number', colSpan: 1 },
      { key: 'tender_fee', label: 'Tender Fee', type: 'currency', colSpan: 1 },
      { key: 'emd', label: 'EMD', type: 'currency', colSpan: 1 },
      { key: 'currency', label: 'Currency', type: 'select', options: CURRENCY_OPTIONS, colSpan: 1 },
      { key: 'gst_pct', label: 'GST (%)', type: 'number', suffix: '%', colSpan: 1 },
      {
        key: 'supply_location',
        label: 'Location of Supply of Materials',
        type: 'multilocation',
        colSpan: 4,
      },
    ],
    tableConfig: {
      title: 'Quoted Materials & Pricing',
      autoCalculateTotal: true,
      quantityKey: 'quantity',
      unitPriceKey: 'rate',
      totalKey: 'total_amount',
      columns: [
        { key: 'sr_no', label: 'Sr. No.', type: 'number', width: '80px' },
        { key: 'description', label: 'Description', type: 'text' },
        { key: 'unit', label: 'Unit', type: 'text', width: '110px' },
        { key: 'quantity', label: 'Quantity', type: 'number', width: '110px' },
        { key: 'rate', label: 'Rate', type: 'currency', width: '130px' },
        { key: 'total_amount', label: 'Total Amount', type: 'currency', width: '150px' },
      ],
    },
    uploads: [{ key: 'upload_bid_document', label: 'Upload Bid Document', multiple: true }],
  },

  // ── 42. CLARIFICATION / SHORTFALL DOCUMENTS REQUEST RECEIVED ─────────────
  {
    id: 42,
    formCode: 'FORM_42_CLARIFICATION_REQUEST_RECEIVED',
    name: 'Clarification / Shortfall Documents Request Received',
    category: 'Pre-Bidding & Tenders',
    popupCategory: 'BID PREPARATION & SUBMISSION',
    popupOrder: 9,
    phaseId: 'phase-1',
    icon: 'pi pi-inbox',
    description:
      'Customer clarification or shortfall document requests received with reference number, details, and response due date',
    apiEndpoint: '/api/v1/clarification-requests-received',
    latestApiEndpoint: '/api/v1/clarification-requests-received/latest',
    fields: [
      { key: 'customer_name', label: 'Customer Name', type: 'text', required: true, colSpan: 2 },
      {
        key: 'clarification_received_date',
        label: 'Clarification Received Date',
        type: 'date',
        colSpan: 1,
      },
      {
        key: 'clarification_reference_no',
        label: 'Clarification Reference No.',
        type: 'text',
        colSpan: 1,
      },
      {
        key: 'clarification_shortfall_details',
        label: 'Clarification / Shortfall Details',
        type: 'textarea',
        colSpan: 4,
      },
      {
        key: 'documents_requested_by_customer',
        label: 'Documents Requested by Customer',
        type: 'textarea',
        colSpan: 4,
      },
      { key: 'response_due_date', label: 'Response Due Date', type: 'date', colSpan: 1 },

    ],
    uploads: [{ key: 'upload_document', label: 'Upload Document', multiple: true }],
  },

  // ── 43. CLARIFICATION / SHORTFALL DOCUMENTS SUBMITTED ────────────────────
  {
    id: 43,
    formCode: 'FORM_43_CLARIFICATION_SUBMITTED',
    name: 'Clarification / Shortfall Documents Submitted',
    category: 'Pre-Bidding & Tenders',
    popupCategory: 'BID PREPARATION & SUBMISSION',
    popupOrder: 10,
    phaseId: 'phase-1',
    icon: 'pi pi-send',
    description:
      'Clarification points and supporting shortfall documents submitted to customer with submission date and remarks',
    apiEndpoint: '/api/v1/clarification-documents-submitted',
    latestApiEndpoint: '/api/v1/clarification-documents-submitted/latest',
    fields: [
      { key: 'customer_name', label: 'Customer Name', type: 'text', required: true, colSpan: 2 },
      {
        key: 'clarification_received_date',
        label: 'Clarification Received Date',
        type: 'date',
        colSpan: 1,
      },
      {
        key: 'response_submission_date',
        label: 'Response Submission Date',
        type: 'date',
        colSpan: 1,
      },
      { key: 'clarification_points', label: 'Clarification Points', type: 'textarea', colSpan: 4 },
      {
        key: 'supporting_documents_submitted',
        label: 'Supporting Documents Submitted',
        type: 'textarea',
        colSpan: 4,
      },
    ],
    uploads: [{ key: 'upload_document', label: 'Upload Document', multiple: true }],
  },
];

/** Lookup map by canonical form code */
export const FORM_CATALOG_MAP = new Map<string, FormDefinition>(
  FORM_CATALOG.map((f) => [f.formCode, f]),
);

/** Helper to get form definition by canonical code or id */
export function getFormDefinition(codeOrId: string | number): FormDefinition | undefined {
  if (typeof codeOrId === 'number') {
    return FORM_CATALOG.find((f) => f.id === codeOrId);
  }
  if (!codeOrId || typeof codeOrId !== 'string') return undefined;

  const trimmed = codeOrId.trim();
  const num = Number(trimmed);
  if (!isNaN(num) && num > 0) {
    const byNum = FORM_CATALOG.find((f) => f.id === num);
    if (byNum) return byNum;
  }

  const upper = trimmed.toUpperCase();
  const lower = trimmed.toLowerCase();

  return (
    FORM_CATALOG_MAP.get(trimmed) ||
    FORM_CATALOG_MAP.get(upper) ||
    FORM_CATALOG.find((f) => f.formCode.toLowerCase() === lower) ||
    FORM_CATALOG.find((f) => f.name.toLowerCase() === lower) ||
    FORM_CATALOG.find((f) => f.apiEndpoint && f.apiEndpoint.toLowerCase() === lower)
  );
}

/** Mapping of legacy 15 step numbers to the new 28-form codes */
export const LEGACY_STEP_TO_FORM_CODE: Record<number, string> = {
  1: 'FORM_08_CUSTOMER_QUERY',
  2: 'FORM_09_RFQ',
  3: 'FORM_11_SUPPLIER_QUOTATION',
  4: 'FORM_10_COST_SHEET',
  5: 'FORM_12_CUSTOMER_QUOTATION',
  6: 'FORM_13_PAC_TENDER',
  7: 'FORM_15_BID_DOCUMENT',
  8: 'FORM_14_PURCHASE_ORDER',
  9: 'FORM_16_ORDER_CONFIRMATION',
  10: 'FORM_18_SUPPLIER_INVOICE',
  11: 'FORM_27_SHIPPING_CLEARANCE',
  12: 'FORM_21_TRANSPORTATION_DETAILS',
  13: 'FORM_24_DELIVERY_CHALLAN',
  14: 'FORM_22_PAYMENT_FROM_CUSTOMER',
  15: 'FORM_20_PAYMENT_TO_SUPPLIER',
};

/**
 * Word-boundary fallback rules for legacy steps that lack a `form_code`.
 * Ordered from compound/specific document names (e.g. Bid Document variants)
 * down to base forms so ambiguous substrings like "pac" inside "packing" never match.
 */
const LEGACY_STEP_NAME_RULES: ReadonlyArray<readonly [RegExp, string]> = [
  [/\bbid\s*doc(?:ument)?\b.*\be[-\s]*tender\b|\be[-\s]*tender\b.*\bbid\s*doc(?:ument)?\b/i, 'FORM_41_BID_DOC_E_TENDER'],
  [/\bbid\s*doc(?:ument)?\b.*\b(?:gte|global\s+tender)\b|\b(?:gte|global\s+tender)\b.*\bbid\s*doc(?:ument)?\b/i, 'FORM_38_BID_DOC_GTE'],
  [/\bbid\s*doc(?:ument)?\b.*\b(?:eoi|expression\s+of\s+interest)\b|\b(?:eoi|expression\s+of\s+interest)\b.*\bbid\s*doc(?:ument)?\b/i, 'FORM_39_BID_DOC_EOI'],
  [/\bbid\s*doc(?:ument)?\b.*\b(?:icb|international)\b|\b(?:icb|international)\b.*\bbid\s*doc(?:ument)?\b/i, 'FORM_36_BID_DOC_ICB'],
  [/\bbid\s*doc(?:ument)?\b.*\btechno[-\s]*commercial\b|\btechno[-\s]*commercial\b.*\bbid\b/i, 'FORM_29_BID_DOC_TECHNO_COMMERCIAL'],
  [/\bbid\s*doc(?:ument)?\b.*\b(?:ste|single\s+tender)\b/i, 'FORM_34_BID_DOC_STE'],
  [/\bbid\s*doc(?:ument)?\b.*\b(?:lte|limited\s+tender)\b/i, 'FORM_31_BID_DOC_LTE'],
  [/\bbid\s*doc(?:ument)?\b.*\b(?:pqb|pre[-\s]*qualification)\b/i, 'FORM_02_PQB_BID_DOCUMENT'],
  [/^(?:bid\s*doc(?:ument)?|bid\s*submission)$/i, 'FORM_15_BID_DOCUMENT'],
  [/\bpurchase\s+order\b|\bpo\b/i, 'FORM_14_PURCHASE_ORDER'],
  [/\bcorrigendum\b/i, 'FORM_03_CORRIGENDUM'],
  [/\be[-\s]*tender\b/i, 'FORM_40_E_TENDER'],
  [/\b(?:global\s+tender(?:\s+enquiry)?|gte)\b/i, 'FORM_37_GTE'],
  [/\b(?:international\s+competitive\s+bidding|icb)\b/i, 'FORM_35_ICB'],
  [/\btechno[-\s]*commercial\b/i, 'FORM_30_TECHNO_COMMERCIAL_TENDER'],
  [/\bpac\s+tender\b|\bcustomer\s+tender\b|\bpac\b/i, 'FORM_13_PAC_TENDER'],
  [/\b(?:expression\s+of\s+interest|eoi)\b/i, 'FORM_07_EOI'],
  [/\b(?:limited\s+tender|lte)\b/i, 'FORM_04_LTE'],
  [/\b(?:single\s+tender|ste)\b/i, 'FORM_33_STE'],
  [/\b(?:national\s+pre[-\s]*qualification|pre[-\s]*qualification\s+bid|national\s+pqb|pqb)\b/i, 'FORM_01_PQB'],
  [/\b(?:customer|client)\s+(?:query|enquiry|requirement)\b|\bquery\s+from\s+customer\b/i, 'FORM_08_CUSTOMER_QUERY'],
  [/\b(?:request\s+(?:supplier\s+)?quotation|request\s+quotation|rfq)\b/i, 'FORM_09_RFQ'],
  [/\bsupplier'?s?\s+quotation\b|\bquotation\s+from\s+supplier\b/i, 'FORM_11_SUPPLIER_QUOTATION'],
  [/\bquotation\s+to\s+customer\b|\bcustomer\s+quotation\b/i, 'FORM_12_CUSTOMER_QUOTATION'],
  [/\bcost\s+sheet\b/i, 'FORM_10_COST_SHEET'],
  [/\b(?:notification\s+of\s+award|nac)\b/i, 'FORM_05_NAC'],
  [/\border\s+confirmation\b/i, 'FORM_16_ORDER_CONFIRMATION'],
  [/\bproforma\s+invoice\b/i, 'FORM_17_PROFORMA_INVOICE'],
  [/\bconsultancy\s+invoice\b/i, 'FORM_06_CONSULTANCY_INVOICE'],
  [/\btax\s+invoice\b/i, 'FORM_26_TAX_INVOICE_CUSTOMER'],
  [/\bsupplier'?s?\s+invoice\b/i, 'FORM_18_SUPPLIER_INVOICE'],
  [/\bsupplier'?s?\s+packing\s+list\b/i, 'FORM_19_SUPPLIER_PACKING_LIST'],
  [/\bpacking\s+list\s+to\s+customer\b|\bcustomer\s+packing\s+list\b/i, 'FORM_25_CUSTOMER_PACKING_LIST'],
  [/\bpayment\s+to\s+supplier\b/i, 'FORM_20_PAYMENT_TO_SUPPLIER'],
  [/\b(?:payment\s+from\s+customer|customer\s+payment)\b/i, 'FORM_22_PAYMENT_FROM_CUSTOMER'],
  [/\btransportation\b/i, 'FORM_21_TRANSPORTATION_DETAILS'],
  [/\bwarranty\b/i, 'FORM_23_WARRANTY_CERTIFICATE'],
  [/\bdelivery\s+challan\b/i, 'FORM_24_DELIVERY_CHALLAN'],
  [/\bshipping\s*&?\s*clearance\b/i, 'FORM_27_SHIPPING_CLEARANCE'],
  [/\b(?:freight\s+forwarder|cha\s+details)\b/i, 'FORM_28_FREIGHT_CHA'],
  [/\be-?way\s+bill\b/i, 'FORM_32_EWAY_BILL'],
];

/**
 * Resolves a project step (or step metadata) to its canonical catalog form code.
 * Authoritative `form_code` always takes precedence and is never overridden by `step_name`.
 */
export function resolveStepFormCode(
  step?: { form_code?: string | null; step_name?: string | null; step_number?: number | null } | null,
): string | undefined {
  if (!step) return undefined;

  const rawCode = step.form_code?.trim();
  if (rawCode) {
    return getFormDefinition(rawCode)?.formCode ?? rawCode;
  }

  const rawName = step.step_name?.trim();
  if (rawName) {
    const exactMatch = getFormDefinition(rawName);
    if (exactMatch) return exactMatch.formCode;

    for (const [pattern, formCode] of LEGACY_STEP_NAME_RULES) {
      if (pattern.test(rawName)) {
        return formCode;
      }
    }
  }

  if (step.step_number) {
    return LEGACY_STEP_TO_FORM_CODE[step.step_number] || getFormDefinition(step.step_number)?.formCode;
  }

  return undefined;
}

/** Helper to get popup category for a form */
export function getFormPopupCategory(form: FormDefinition | string): FormPopupCategory {
  if (typeof form === 'string') {
    const meta = FORM_POPUP_METADATA_MAP[form];
    if (meta) return meta.category;
    const def = getFormDefinition(form);
    if (def?.popupCategory) return def.popupCategory;
    if (def && FORM_POPUP_METADATA_MAP[def.formCode]) return FORM_POPUP_METADATA_MAP[def.formCode].category;
    return 'ENQUIRY & TENDER';
  }
  return form.popupCategory || FORM_POPUP_METADATA_MAP[form.formCode]?.category || 'ENQUIRY & TENDER';
}

/** Helper to get popup order for a form */
export function getFormPopupOrder(form: FormDefinition | string): number {
  if (typeof form === 'string') {
    const meta = FORM_POPUP_METADATA_MAP[form];
    if (meta) return meta.order;
    const def = getFormDefinition(form);
    if (def?.popupOrder !== undefined) return def.popupOrder;
    if (def && FORM_POPUP_METADATA_MAP[def.formCode]) return FORM_POPUP_METADATA_MAP[def.formCode].order;
    return 99;
  }
  return form.popupOrder ?? FORM_POPUP_METADATA_MAP[form.formCode]?.order ?? 99;
}

/**
 * Filters and sorts catalog forms for the Attach Form modal.
 * The 'All' tab lists all forms in numerical sequence (`id` ascending),
 * while specific category tabs preserve their configured `popupOrder`.
 */
export function filterAndSortCatalogForms(
  forms: readonly FormDefinition[],
  query: string,
  category: string,
): FormDefinition[] {
  const q = query.toLowerCase().trim();
  return forms
    .filter((f) => {
      const popupCat = getFormPopupCategory(f);
      const matchCat =
        category === 'All' ||
        popupCat === category ||
        f.category === category;
      const matchQuery =
        !q ||
        f.name.toLowerCase().includes(q) ||
        f.formCode.toLowerCase().includes(q) ||
        f.description.toLowerCase().includes(q);
      return matchCat && matchQuery;
    })
    .sort((a, b) => {
      if (category === 'All') {
        return a.id - b.id;
      }
      return getFormPopupOrder(a) - getFormPopupOrder(b);
    });
}
