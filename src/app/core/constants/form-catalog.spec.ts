import { describe, expect, it } from 'vitest';
import {
  filterAndSortCatalogForms,
  FORM_CATALOG,
  FORM_CATALOG_MAP,
  FORM_POPUP_CATEGORIES,
  getFormDefinition,
  getFormPopupCategory,
  getFormPopupOrder,
  LEGACY_STEP_TO_FORM_CODE,
  resolveStepFormCode,
} from './form-catalog';

describe('FORM_CATALOG Extended Forms (26, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39)', () => {
  it('should contain 41 total forms in catalog', () => {
    expect(FORM_CATALOG.length).toBe(41);
    expect(FORM_CATALOG_MAP.size).toBeGreaterThanOrEqual(41);
  });

  describe('Form 2: BID DOCUMENT FOR PQB', () => {
    it('should have Requirements table tab with Sr. No., Description, Quantity (without HSN/SAC, Unit Price, Total Amount)', () => {
      const def = getFormDefinition('FORM_02_PQB_BID_DOCUMENT')!;
      expect(def).toBeDefined();
      expect(def.id).toBe(2);
      expect(def.name).toBe('Bid Document for PQB');
      expect(def.tableConfig).toBeDefined();
      expect(def.tableConfig?.title).toBe('Requirements');
      expect(def.tableConfig?.autoCalculateTotal).toBeUndefined();
      expect(def.tableConfig?.unitPriceKey).toBeUndefined();
      expect(def.tableConfig?.totalKey).toBeUndefined();

      const colKeys = def.tableConfig?.columns.map((c) => c.key);
      expect(colKeys).toEqual(['sr_no', 'description', 'quantity']);
    });
  });

  describe('Form 5: NOTIFICATION OF AWARD OF CONTRACT (NAC)', () => {
    it('should include GST (%) field and Awarded Materials table with autoCalculateTotal', () => {
      const def = getFormDefinition('FORM_05_NAC')!;
      expect(def).toBeDefined();
      expect(def.id).toBe(5);
      expect(def.fields.map((f) => f.key)).toContain('gst_pct');
      expect(def.tableConfig?.title).toBe('Awarded Materials');
      expect(def.tableConfig?.autoCalculateTotal).toBe(true);
      expect(def.tableConfig?.unitPriceKey).toBe('per_unit_price');
      expect(def.tableConfig?.totalKey).toBe('total_amount');
    });
  });

  describe('Form 3: CORRIGENDUM', () => {
    it('should be registered with code FORM_03_CORRIGENDUM and id 3', () => {
      const def = getFormDefinition('FORM_03_CORRIGENDUM');
      expect(def).toBeDefined();
      expect(def?.id).toBe(3);
      expect(def?.name).toBe('Corrigendum');
      expect(def?.category).toBe('Pre-Bidding & Tenders');
      expect(def?.phaseId).toBe('phase-1');
      expect(getFormDefinition(3)).toEqual(def);
    });

    it('should have corrigendum fields including against_ref_no and ref_title', () => {
      const def = getFormDefinition(3)!;
      const fieldKeys = def.fields.map((f) => f.key);
      expect(fieldKeys).toContain('corrigendum_no');
      expect(fieldKeys).toContain('against_ref_no');
      expect(fieldKeys).toContain('ref_title');
    });

    it('should configure table for Corrigendum with 3 comparison columns', () => {
      const def = getFormDefinition(3)!;
      expect(def.tableConfig).toBeDefined();
      expect(def.tableConfig?.columns.map((c) => c.key)).toEqual([
        'sr_no',
        'as_per_tender_doc',
        'as_per_corrigendum',
      ]);
    });
  });

  describe('Form 13: PAC TENDER', () => {
    it('should be registered with code FORM_13_PAC_TENDER and id 13', () => {
      const def = getFormDefinition('FORM_13_PAC_TENDER');
      expect(def).toBeDefined();
      expect(def?.id).toBe(13);
      expect(def?.name).toBe('PAC Tender');
      expect(def?.category).toBe('Pre-Bidding & Tenders');
      expect(def?.phaseId).toBe('phase-1');
      expect(getFormDefinition(13)).toEqual(def);
    });

    it('should use dedicated endpoint /api/v1/pac-tenders', () => {
      const def = getFormDefinition('FORM_13_PAC_TENDER');
      expect(def?.apiEndpoint).toBe('/api/v1/pac-tenders');
      expect(getFormDefinition('/api/v1/pac-tenders')?.formCode).toBe('FORM_13_PAC_TENDER');
    });

    it('should resolve strictly by canonical code, id, name, or apiEndpoint (not legacy aliases)', () => {
      expect(getFormDefinition('FORM_13_PAC_TENDER')?.id).toBe(13);
      expect(getFormDefinition(13)?.formCode).toBe('FORM_13_PAC_TENDER');
      expect(getFormDefinition('pac-tender')).toBeUndefined();
      expect(getFormDefinition('FORM_13')).toBeUndefined();
      expect(getFormDefinition('customer-tenders')).toBeUndefined();
    });

    it('should map legacy step 6 to FORM_13_PAC_TENDER', () => {
      expect(LEGACY_STEP_TO_FORM_CODE[6]).toBe('FORM_13_PAC_TENDER');
    });
  });

  describe('Form 14: PURCHASE ORDER (PO)', () => {
    it('should be registered with code FORM_14_PURCHASE_ORDER and id 14', () => {
      const def = getFormDefinition('FORM_14_PURCHASE_ORDER');
      expect(def).toBeDefined();
      expect(def?.id).toBe(14);
      expect(def?.name).toBe('Purchase Order (PO)');
      expect(def?.category).toBe('Supplier Orders & Invoices');
      expect(def?.phaseId).toBe('phase-3');
      expect(getFormDefinition(14)).toEqual(def);
    });

    it('should use dedicated endpoint /api/v1/purchase-orders', () => {
      const def = getFormDefinition('FORM_14_PURCHASE_ORDER');
      expect(def?.apiEndpoint).toBe('/api/v1/purchase-orders');
      expect(getFormDefinition('/api/v1/purchase-orders')?.formCode).toBe('FORM_14_PURCHASE_ORDER');
    });

    it('should resolve strictly by canonical code, id, name, or apiEndpoint (not legacy aliases)', () => {
      expect(getFormDefinition('FORM_14_PURCHASE_ORDER')?.id).toBe(14);
      expect(getFormDefinition(14)?.formCode).toBe('FORM_14_PURCHASE_ORDER');
      expect(getFormDefinition('purchase-order')).toBeUndefined();
      expect(getFormDefinition('FORM_14')).toBeUndefined();
      expect(getFormDefinition('FORM_PO')).toBeUndefined();
      expect(getFormDefinition('po')).toBeUndefined();
    });

    it('should map legacy step 8 to FORM_14_PURCHASE_ORDER', () => {
      expect(LEGACY_STEP_TO_FORM_CODE[8]).toBe('FORM_14_PURCHASE_ORDER');
    });
  });

  describe('Form 29: BID DOCUMENT - TECHNO COMMERCIAL TENDER', () => {
    it('should be registered with code FORM_29_BID_DOC_TECHNO_COMMERCIAL and id 29', () => {
      const def = getFormDefinition('FORM_29_BID_DOC_TECHNO_COMMERCIAL');
      expect(def).toBeDefined();
      expect(def?.id).toBe(29);
      expect(def?.name).toBe('Bid Document - Techno Commercial Tender');
      expect(def?.category).toBe('Pre-Bidding & Tenders');
      expect(def?.phaseId).toBe('phase-1');
      expect(getFormDefinition(29)).toEqual(def);
    });

    it('should have all 14 fields matching specification', () => {
      const def = getFormDefinition(29)!;
      const fieldKeys = def.fields.map((f) => f.key);
      expect(fieldKeys).toEqual([
        'customer_name',
        'tender_title',
        'tender_no',
        'tender_issue_date',
        'total_no_corrigendum_issued',
        'closing_date_time',
        'opening_date_time',
        'bid_submission_date',
        'delivery_terms',
        'delivery_period',
        'bid_validity',
        'payment_terms',
        'warranty_period',
        'gst_pct',
      ]);

      const customerField = def.fields.find((f) => f.key === 'customer_name');
      expect(customerField?.required).toBe(true);

      const gstField = def.fields.find((f) => f.key === 'gst_pct');
      expect(gstField?.suffix).toBe('%');
    });

    it('should have table configuration for Bid Materials/Services & Pricing', () => {
      const def = getFormDefinition(29)!;
      expect(def.tableConfig).toBeDefined();
      expect(def.tableConfig?.title).toBe('Bid Materials/Services & Pricing');
      expect(def.tableConfig?.autoCalculateTotal).toBe(true);
      expect(def.tableConfig?.quantityKey).toBe('quantity');
      expect(def.tableConfig?.unitPriceKey).toBe('unit_price');
      expect(def.tableConfig?.totalKey).toBe('total_amount');

      const colKeys = def.tableConfig?.columns.map((c) => c.key);
      expect(colKeys).toEqual([
        'sr_no',
        'description',
        'hsn_sac',
        'quantity',
        'unit_price',
        'total_amount',
      ]);
    });

    it('should configure upload for bid document', () => {
      const def = getFormDefinition(29)!;
      expect(def.uploads.length).toBeGreaterThan(0);
      expect(def.uploads[0].key).toBe('upload_bid_document');
    });
  });

  describe('Form 30: TECHNO COMMERCIAL TENDER', () => {
    it('should be registered with code FORM_30_TECHNO_COMMERCIAL_TENDER and id 30', () => {
      const def = getFormDefinition('FORM_30_TECHNO_COMMERCIAL_TENDER');
      expect(def).toBeDefined();
      expect(def?.id).toBe(30);
      expect(def?.name).toBe('Techno Commercial Tender');
      expect(def?.category).toBe('Pre-Bidding & Tenders');
      expect(def?.phaseId).toBe('phase-1');
      expect(getFormDefinition(30)).toEqual(def);
    });

    it('should have all 9 fields matching specification', () => {
      const def = getFormDefinition(30)!;
      const fieldKeys = def.fields.map((f) => f.key);
      expect(fieldKeys).toEqual([
        'pqb_no',
        'tender_title',
        'tender_no',
        'tender_issue_date',
        'bid_submission_due_date_time',
        'bid_opening_date_time',
        'tender_fee',
        'emd',
        'tender_validity',
      ]);

      const tenderFee = def.fields.find((f) => f.key === 'tender_fee');
      expect(tenderFee?.type).toBe('currency');
      expect(tenderFee?.prefix).toBe('₹');

      const emd = def.fields.find((f) => f.key === 'emd');
      expect(emd?.type).toBe('currency');
      expect(emd?.prefix).toBe('₹');
    });

    it('should have table configuration for Requirements', () => {
      const def = getFormDefinition(30)!;
      expect(def.tableConfig).toBeDefined();
      expect(def.tableConfig?.title).toBe('Requirements');

      const colKeys = def.tableConfig?.columns.map((c) => c.key);
      expect(colKeys).toEqual(['sr_no', 'description', 'unit', 'quantity']);
    });

    it('should configure upload for techno commercial tender document', () => {
      const def = getFormDefinition(30)!;
      expect(def.uploads.length).toBeGreaterThan(0);
      expect(def.uploads[0].key).toBe('upload_techno_commercial_tender');
    });
  });

  describe('Form 31: BID DOCUMENT - LIMITED TENDER ENQUIRY (LTE)', () => {
    it('should be registered with code FORM_31_BID_DOC_LTE and id 31', () => {
      const def = getFormDefinition('FORM_31_BID_DOC_LTE');
      expect(def).toBeDefined();
      expect(def?.id).toBe(31);
      expect(def?.name).toBe('Bid Document - Limited Tender Enquiry (LTE)');
      expect(def?.category).toBe('Pre-Bidding & Tenders');
      expect(def?.phaseId).toBe('phase-1');
      expect(getFormDefinition(31)).toEqual(def);
    });

    it('should have all 14 fields matching specification', () => {
      const def = getFormDefinition(31)!;
      const fieldKeys = def.fields.map((f) => f.key);
      expect(fieldKeys).toEqual([
        'customer_name',
        'tender_title',
        'tender_no',
        'tender_issue_date',
        'total_no_corrigendum_issued',
        'closing_date_time',
        'opening_date_time',
        'bid_submission_date',
        'delivery_terms',
        'delivery_period',
        'bid_validity',
        'payment_terms',
        'warranty_period',
        'gst_pct',
      ]);
    });

    it('should have table configuration for Bid Materials/Services & Pricing', () => {
      const def = getFormDefinition(31)!;
      expect(def.tableConfig).toBeDefined();
      expect(def.tableConfig?.title).toBe('Bid Materials/Services & Pricing');
      expect(def.tableConfig?.autoCalculateTotal).toBe(true);
      expect(def.tableConfig?.quantityKey).toBe('quantity');
      expect(def.tableConfig?.unitPriceKey).toBe('unit_price');
      expect(def.tableConfig?.totalKey).toBe('total_amount');

      const colKeys = def.tableConfig?.columns.map((c) => c.key);
      expect(colKeys).toEqual([
        'sr_no',
        'description',
        'hsn_sac',
        'quantity',
        'unit_price',
        'total_amount',
      ]);
    });

    it('should configure upload for LTE bid document', () => {
      const def = getFormDefinition(31)!;
      expect(def.uploads.length).toBeGreaterThan(0);
      expect(def.uploads[0].key).toBe('upload_bid_document_lte');
    });
  });

  describe('Form 33: SINGLE TENDER ENQUIRY (STE)', () => {
    it('should be registered with code FORM_33_STE and id 33', () => {
      const def = getFormDefinition('FORM_33_STE');
      expect(def).toBeDefined();
      expect(def?.id).toBe(33);
      expect(def?.name).toBe('Single Tender Enquiry (STE)');
      expect(def?.category).toBe('Pre-Bidding & Tenders');
      expect(def?.phaseId).toBe('phase-1');
      expect(getFormDefinition(33)).toEqual(def);
    });

    it('should not resolve legacy aliases FORM_30_STE or FORM_STE', () => {
      expect(getFormDefinition('FORM_33_STE')?.id).toBe(33);
      expect(getFormDefinition('FORM_30_STE')).toBeUndefined();
      expect(getFormDefinition('FORM_STE')).toBeUndefined();
    });

    it('should have all 9 fields matching specification', () => {
      const def = getFormDefinition(33)!;
      const fieldKeys = def.fields.map((f) => f.key);
      expect(fieldKeys).toEqual([
        'pqb_no',
        'tender_title',
        'tender_no',
        'tender_issue_date',
        'bid_submission_due_date_time',
        'bid_opening_date_time',
        'tender_fee',
        'emd',
        'tender_validity',
      ]);

      const tenderFee = def.fields.find((f) => f.key === 'tender_fee');
      expect(tenderFee?.type).toBe('currency');
      expect(tenderFee?.prefix).toBe('₹');

      const emd = def.fields.find((f) => f.key === 'emd');
      expect(emd?.type).toBe('currency');
      expect(emd?.prefix).toBe('₹');
    });

    it('should have table configuration for Requirements', () => {
      const def = getFormDefinition(33)!;
      expect(def.tableConfig).toBeDefined();
      expect(def.tableConfig?.title).toBe('Requirements');

      const colKeys = def.tableConfig?.columns.map((c) => c.key);
      expect(colKeys).toEqual(['sr_no', 'description', 'unit', 'quantity']);
    });

    it('should configure upload for STE document', () => {
      const def = getFormDefinition(33)!;
      expect(def.uploads.length).toBeGreaterThan(0);
      expect(def.uploads[0].key).toBe('upload_ste');
      expect(def.uploads[0].label).toBe('Upload STE');
    });
  });

  describe('Form 34: BID DOCUMENT - SINGLE TENDER ENQUIRY (STE)', () => {
    it('should be registered with code FORM_34_BID_DOC_STE and id 34', () => {
      const def = getFormDefinition('FORM_34_BID_DOC_STE');
      expect(def).toBeDefined();
      expect(def?.id).toBe(34);
      expect(def?.name).toBe('Bid Document - Single Tender Enquiry (STE)');
      expect(def?.category).toBe('Pre-Bidding & Tenders');
      expect(def?.phaseId).toBe('phase-1');
      expect(getFormDefinition(34)).toEqual(def);
    });

    it('should resolve strictly by canonical code, name, or id', () => {
      expect(getFormDefinition('FORM_34_BID_DOC_STE')?.id).toBe(34);
      expect(getFormDefinition('Bid Document - Single Tender Enquiry (STE)')?.id).toBe(34);
      expect(getFormDefinition('34')?.id).toBe(34);
      expect(getFormDefinition('FORM_31_BID_DOC_STE')).toBeUndefined();
      expect(getFormDefinition('FORM_BID_DOC_STE')).toBeUndefined();
    });

    it('should have all 14 fields matching specification', () => {
      const def = getFormDefinition(34)!;
      const fieldKeys = def.fields.map((f) => f.key);
      expect(fieldKeys).toEqual([
        'customer_name',
        'tender_title',
        'tender_no',
        'tender_issue_date',
        'total_no_corrigendum_issued',
        'closing_date_time',
        'opening_date_time',
        'bid_submission_date',
        'delivery_terms',
        'delivery_period',
        'bid_validity',
        'payment_terms',
        'warranty_period',
        'gst_pct',
      ]);
    });

    it('should have table configuration for Bid Materials/Services & Pricing', () => {
      const def = getFormDefinition(34)!;
      expect(def.tableConfig).toBeDefined();
      expect(def.tableConfig?.title).toBe('Bid Materials/Services & Pricing');
      expect(def.tableConfig?.autoCalculateTotal).toBe(true);
      expect(def.tableConfig?.quantityKey).toBe('quantity');
      expect(def.tableConfig?.unitPriceKey).toBe('unit_price');
      expect(def.tableConfig?.totalKey).toBe('total_amount');

      const colKeys = def.tableConfig?.columns.map((c) => c.key);
      expect(colKeys).toEqual([
        'sr_no',
        'description',
        'hsn_sac',
        'quantity',
        'unit_price',
        'total_amount',
      ]);
    });

    it('should configure upload for STE bid document', () => {
      const def = getFormDefinition(34)!;
      expect(def.uploads.length).toBeGreaterThan(0);
      expect(def.uploads[0].key).toBe('upload_bid_document');
      expect(def.uploads[0].label).toBe('Upload Bid Document');
    });
  });

  describe('Form 26: TAX INVOICE TO CUSTOMER', () => {
    it('should be registered with code FORM_26_TAX_INVOICE_CUSTOMER and id 26', () => {
      const def = getFormDefinition('FORM_26_TAX_INVOICE_CUSTOMER');
      expect(def).toBeDefined();
      expect(def?.id).toBe(26);
      expect(def?.name).toBe('Tax Invoice to Customer');
      expect(def?.category).toBe('Customer & Supplier Settlement');
      expect(def?.phaseId).toBe('phase-5');
      expect(getFormDefinition(26)).toEqual(def);
    });

    it('should have GST (%) field configured', () => {
      const def = getFormDefinition(26)!;
      const gstField = def.fields.find((f) => f.key === 'gst_pct');
      expect(gstField).toBeDefined();
      expect(gstField?.label).toBe('GST (%)');
      expect(gstField?.type).toBe('number');
      expect(gstField?.suffix).toBe('%');
    });
  });

  describe('Form 32: E-WAY BILL', () => {
    it('should be registered with code FORM_32_EWAY_BILL and id 32', () => {
      const def = getFormDefinition('FORM_32_EWAY_BILL');
      expect(def).toBeDefined();
      expect(def?.id).toBe(32);
      expect(def?.name).toBe('E-Way Bill');
      expect(def?.category).toBe('Logistics & Customs');
      expect(def?.phaseId).toBe('phase-4');
      expect(getFormDefinition(32)).toEqual(def);
    });

    it('should have all 12 fields matching specification', () => {
      const def = getFormDefinition(32)!;
      const fieldKeys = def.fields.map((f) => f.key);
      expect(fieldKeys).toEqual([
        'eway_bill_no',
        'eway_bill_date',
        'valid_from',
        'valid_until',
        'document_no',
        'document_date',
        'value',
        'place_of_dispatch',
        'place_of_delivery',
        'transporter',
        'mode',
        'vehicle_trans_doc_no',
      ]);

      const ewayNo = def.fields.find((f) => f.key === 'eway_bill_no');
      expect(ewayNo?.required).toBe(true);

      const ewayDate = def.fields.find((f) => f.key === 'eway_bill_date');
      expect(ewayDate?.required).toBe(true);
      expect(ewayDate?.type).toBe('date');

      const valueField = def.fields.find((f) => f.key === 'value');
      expect(valueField?.type).toBe('currency');
      expect(valueField?.prefix).toBe('₹');

      const modeField = def.fields.find((f) => f.key === 'mode');
      expect(modeField?.type).toBe('select');
      expect(modeField?.options).toEqual(['Road', 'Rail', 'Air', 'Ship']);
    });

    it('should configure upload for e-way bill document', () => {
      const def = getFormDefinition(32)!;
      expect(def.uploads.length).toBeGreaterThan(0);
      expect(def.uploads[0].key).toBe('upload_eway_bill');
      expect(def.uploads[0].label).toBe('Upload E-Way Bill');
    });
  });

  describe('Form 35: INTERNATIONAL COMPETITIVE BIDDING (ICB)', () => {
    it('should be registered with code FORM_35_ICB and id 35', () => {
      const def = getFormDefinition('FORM_35_ICB');
      expect(def).toBeDefined();
      expect(def?.id).toBe(35);
      expect(def?.name).toBe('International Competitive Bidding (ICB)');
      expect(def?.category).toBe('Pre-Bidding & Tenders');
      expect(def?.phaseId).toBe('phase-1');
      expect(getFormDefinition(35)).toEqual(def);
    });

    it('should not resolve legacy aliases FORM_ICB or FORM_35_INTERNATIONAL_COMPETITIVE_BIDDING', () => {
      expect(getFormDefinition('FORM_35_ICB')?.id).toBe(35);
      expect(getFormDefinition('FORM_ICB')).toBeUndefined();
      expect(getFormDefinition('FORM_35_INTERNATIONAL_COMPETITIVE_BIDDING')).toBeUndefined();
    });

    it('should have all 9 fields matching specification', () => {
      const def = getFormDefinition(35)!;
      const fieldKeys = def.fields.map((f) => f.key);
      expect(fieldKeys).toEqual([
        'pqb_no',
        'tender_title',
        'tender_no',
        'tender_issue_date',
        'bid_submission_due_date_time',
        'bid_opening_date_time',
        'tender_fee',
        'emd',
        'tender_validity',
      ]);

      const tenderFee = def.fields.find((f) => f.key === 'tender_fee');
      expect(tenderFee?.type).toBe('currency');
      expect(tenderFee?.prefix).toBe('₹');

      const emd = def.fields.find((f) => f.key === 'emd');
      expect(emd?.type).toBe('currency');
      expect(emd?.prefix).toBe('₹');
    });

    it('should have table configuration for Requirements', () => {
      const def = getFormDefinition(35)!;
      expect(def.tableConfig).toBeDefined();
      expect(def.tableConfig?.title).toBe('Requirements');

      const colKeys = def.tableConfig?.columns.map((c) => c.key);
      expect(colKeys).toEqual(['sr_no', 'description', 'unit', 'quantity']);
    });

    it('should configure upload for ICB document', () => {
      const def = getFormDefinition(35)!;
      expect(def.uploads.length).toBeGreaterThan(0);
      expect(def.uploads[0].key).toBe('upload_icb');
      expect(def.uploads[0].label).toBe('Upload ICB Document');
    });
  });

  describe('Form 36: BID DOCUMENT - INTERNATIONAL COMPETITIVE BIDDING (ICB)', () => {
    it('should be registered with code FORM_36_BID_DOC_ICB and id 36', () => {
      const def = getFormDefinition('FORM_36_BID_DOC_ICB');
      expect(def).toBeDefined();
      expect(def?.id).toBe(36);
      expect(def?.name).toBe('Bid Document - International Competitive Bidding (ICB)');
      expect(def?.category).toBe('Pre-Bidding & Tenders');
      expect(def?.phaseId).toBe('phase-1');
      expect(getFormDefinition(36)).toEqual(def);
    });

    it('should not resolve legacy aliases FORM_BID_DOC_ICB or FORM_36_BID_DOCUMENT_ICB', () => {
      expect(getFormDefinition('FORM_36_BID_DOC_ICB')?.id).toBe(36);
      expect(getFormDefinition('FORM_BID_DOC_ICB')).toBeUndefined();
      expect(getFormDefinition('FORM_36_BID_DOCUMENT_ICB')).toBeUndefined();
    });

    it('should have all 14 fields matching specification', () => {
      const def = getFormDefinition(36)!;
      const fieldKeys = def.fields.map((f) => f.key);
      expect(fieldKeys).toEqual([
        'customer_name',
        'tender_title',
        'tender_no',
        'tender_issue_date',
        'total_no_corrigendum_issued',
        'closing_date_time',
        'opening_date_time',
        'bid_submission_date',
        'delivery_terms',
        'delivery_period',
        'bid_validity',
        'payment_terms',
        'warranty_period',
        'gst_pct',
      ]);
    });

    it('should have table configuration for Bid Materials/Services & Pricing', () => {
      const def = getFormDefinition(36)!;
      expect(def.tableConfig).toBeDefined();
      expect(def.tableConfig?.title).toBe('Bid Materials/Services & Pricing');
      expect(def.tableConfig?.autoCalculateTotal).toBe(true);
      expect(def.tableConfig?.quantityKey).toBe('quantity');
      expect(def.tableConfig?.unitPriceKey).toBe('unit_price');
      expect(def.tableConfig?.totalKey).toBe('total_amount');

      const colKeys = def.tableConfig?.columns.map((c) => c.key);
      expect(colKeys).toEqual([
        'sr_no',
        'description',
        'hsn_sac',
        'quantity',
        'unit_price',
        'total_amount',
      ]);
    });

    it('should configure upload for ICB bid document', () => {
      const def = getFormDefinition(36)!;
      expect(def.uploads.length).toBeGreaterThan(0);
      expect(def.uploads[0].key).toBe('upload_bid_document');
      expect(def.uploads[0].label).toBe('Upload Bid Document');
    });
  });

  describe('Form 37: GLOBAL TENDER ENQUIRY (GTE)', () => {
    it('should be registered with code FORM_37_GTE and id 37', () => {
      const def = getFormDefinition('FORM_37_GTE');
      expect(def).toBeDefined();
      expect(def?.id).toBe(37);
      expect(def?.name).toBe('Global Tender Enquiry (GTE)');
      expect(def?.category).toBe('Pre-Bidding & Tenders');
      expect(def?.phaseId).toBe('phase-1');
      expect(def?.apiEndpoint).toBe('/api/v1/global-tender-enquiries');
      expect(def?.latestApiEndpoint).toBe('/api/v1/global-tender-enquiries/latest');
      expect(getFormDefinition(37)).toEqual(def);
    });

    it('should have all 14 fields matching specification including EMD currency dropdown', () => {
      const def = getFormDefinition(37)!;
      const fieldKeys = def.fields.map((f) => f.key);
      expect(fieldKeys).toEqual([
        'customer_name',
        'tender_title',
        'tender_no',
        'tender_issue_date',
        'closing_date_time',
        'opening_date_time',
        'tender_fee',
        'emd',
        'mode_of_submission',
        'validity',
        'delivery_terms',
        'delivery_period',
        'payment_terms',
        'warranty_period',
      ]);

      const customerField = def.fields.find((f) => f.key === 'customer_name');
      expect(customerField?.required).toBe(true);

      const tenderFee = def.fields.find((f) => f.key === 'tender_fee');
      expect(tenderFee?.type).toBe('currency');
      expect(tenderFee?.prefix).toBe('₹');

      const emd = def.fields.find((f) => f.key === 'emd');
      expect(emd?.type).toBe('currency');
      expect(emd?.hasCurrencySelect).toBe(true);

      const modeField = def.fields.find((f) => f.key === 'mode_of_submission');
      expect(modeField?.type).toBe('select');
      expect(modeField?.options).toEqual(['Online Portal', 'Physical Tender Box', 'Email Submission']);
    });

    it('should have table configuration for Requirements', () => {
      const def = getFormDefinition(37)!;
      expect(def.tableConfig).toBeDefined();
      expect(def.tableConfig?.title).toBe('Requirements');

      const colKeys = def.tableConfig?.columns.map((c) => c.key);
      expect(colKeys).toEqual(['sr_no', 'description', 'unit', 'quantity']);
    });

    it('should configure upload for tender document', () => {
      const def = getFormDefinition(37)!;
      expect(def.uploads.length).toBeGreaterThan(0);
      expect(def.uploads[0].key).toBe('upload_tender_document');
      expect(def.uploads[0].label).toBe('Upload Tender Document');
    });
  });

  describe('Form 38: BID DOCUMENT - GLOBAL TENDER ENQUIRY (GTE)', () => {
    it('should be registered with code FORM_38_BID_DOC_GTE and id 38', () => {
      const def = getFormDefinition('FORM_38_BID_DOC_GTE');
      expect(def).toBeDefined();
      expect(def?.id).toBe(38);
      expect(def?.name).toBe('Bid Document - Global Tender Enquiry (GTE)');
      expect(def?.category).toBe('Pre-Bidding & Tenders');
      expect(def?.phaseId).toBe('phase-1');
      expect(def?.apiEndpoint).toBe('/api/v1/bid-document-gte');
      expect(def?.latestApiEndpoint).toBe('/api/v1/bid-document-gte/latest');
      expect(getFormDefinition(38)).toEqual(def);
    });

    it('should have all 14 fields matching specification', () => {
      const def = getFormDefinition(38)!;
      const fieldKeys = def.fields.map((f) => f.key);
      expect(fieldKeys).toEqual([
        'customer_name',
        'tender_title',
        'tender_no',
        'tender_issue_date',
        'total_no_corrigendum_issued',
        'closing_date_time',
        'opening_date_time',
        'bid_submission_date',
        'delivery_terms',
        'delivery_period',
        'bid_validity',
        'payment_terms',
        'warranty_period',
        'gst_pct',
      ]);
    });

    it('should have table configuration for Bid Materials/Services & Pricing', () => {
      const def = getFormDefinition(38)!;
      expect(def.tableConfig).toBeDefined();
      expect(def.tableConfig?.title).toBe('Bid Materials/Services & Pricing');
      expect(def.tableConfig?.autoCalculateTotal).toBe(true);
      expect(def.tableConfig?.hasCurrencySelect).toBe(true);
      expect(def.tableConfig?.quantityKey).toBe('quantity');
      expect(def.tableConfig?.unitPriceKey).toBe('unit_price');
      expect(def.tableConfig?.totalKey).toBe('total_amount');

      const colKeys = def.tableConfig?.columns.map((c) => c.key);
      expect(colKeys).toEqual([
        'sr_no',
        'description',
        'hsn_sac',
        'quantity',
        'unit_price',
        'total_amount',
      ]);
    });

    it('should configure upload for GTE bid document', () => {
      const def = getFormDefinition(38)!;
      expect(def.uploads.length).toBeGreaterThan(0);
      expect(def.uploads[0].key).toBe('upload_bid_document');
      expect(def.uploads[0].label).toBe('Upload Bid Document');
    });
  });

  describe('Form 39: BID DOCUMENT - EOI', () => {
    it('should be registered with code FORM_39_BID_DOC_EOI and id 39', () => {
      const def = getFormDefinition('FORM_39_BID_DOC_EOI');
      expect(def).toBeDefined();
      expect(def?.id).toBe(39);
      expect(def?.name).toBe('Bid Document - EOI');
      expect(def?.category).toBe('Pre-Bidding & Tenders');
      expect(def?.phaseId).toBe('phase-1');
      expect(def?.apiEndpoint).toBe('/api/v1/bid-document-eoi');
      expect(def?.latestApiEndpoint).toBe('/api/v1/bid-document-eoi/latest');
      expect(getFormDefinition(39)).toEqual(def);
    });

    it('should have all 7 fields matching specification', () => {
      const def = getFormDefinition(39)!;
      const fieldKeys = def.fields.map((f) => f.key);
      expect(fieldKeys).toEqual([
        'eoi_title',
        'eoi_no',
        'eoi_date',
        'total_no_corrigendum_issued',
        'eoi_closing_date_time',
        'eoi_opening_date_time',
        'bid_submission_date',
      ]);

      expect(def.fields.find((f) => f.key === 'eoi_title')?.required).toBe(true);
      expect(def.fields.find((f) => f.key === 'eoi_no')?.required).toBe(true);
      expect(def.fields.find((f) => f.key === 'eoi_date')?.type).toBe('date');
      expect(def.fields.find((f) => f.key === 'total_no_corrigendum_issued')?.type).toBe('number');
      expect(def.fields.find((f) => f.key === 'bid_submission_date')?.type).toBe('date');
    });

    it('should have table configuration for Offered Materials/Services & Pricing', () => {
      const def = getFormDefinition(39)!;
      expect(def.tableConfig).toBeDefined();
      expect(def.tableConfig?.title).toBe('Offered Materials/Services & Pricing');
      expect(def.tableConfig?.autoCalculateTotal).toBe(true);
      expect(def.tableConfig?.hasCurrencySelect).toBe(true);
      expect(def.tableConfig?.quantityKey).toBe('quantity');
      expect(def.tableConfig?.unitPriceKey).toBe('unit_price');
      expect(def.tableConfig?.totalKey).toBe('total_amount');

      const colKeys = def.tableConfig?.columns.map((c) => c.key);
      expect(colKeys).toEqual([
        'sr_no',
        'description',
        'hsn_sac',
        'quantity',
        'unit_price',
        'total_amount',
      ]);
    });

    it('should configure upload for EOI bid document', () => {
      const def = getFormDefinition(39)!;
      expect(def.uploads.length).toBeGreaterThan(0);
      expect(def.uploads[0].key).toBe('upload_bid_document_eoi');
      expect(def.uploads[0].label).toBe('Upload Bid Document - EOI');
    });
  });

  describe('Insert Form Popup Six-Tab Categorisation', () => {
    it('should define the 6 specific popup categories in order', () => {
      expect(FORM_POPUP_CATEGORIES).toEqual([
        'ENQUIRY & TENDER',
        'BID PREPARATION & SUBMISSION',
        'RFQ & Commercial',
        'LOGISTICS & SHIPPING',
        'ORDER MANAGEMENT',
        'INVOICING & PAYMENTS',
      ]);
    });

    it('should categorise all 41 forms under the six tabs with 0 unassigned', () => {
      expect(FORM_CATALOG.length).toBe(41);
      for (const form of FORM_CATALOG) {
        expect(form.popupCategory).toBeDefined();
        expect(FORM_POPUP_CATEGORIES).toContain(form.popupCategory);
        expect(form.popupOrder).toBeGreaterThanOrEqual(1);
      }
    });

    describe('Tab A: ENQUIRY & TENDER (10 forms in order)', () => {
      const enquiryTenderForms = FORM_CATALOG.filter(
        (f) => getFormPopupCategory(f) === 'ENQUIRY & TENDER',
      ).sort((a, b) => getFormPopupOrder(a) - getFormPopupOrder(b));

      it('should have exactly 11 forms', () => {
        expect(enquiryTenderForms.length).toBe(11);
      });

      it('should have forms in exact sequence: 1. Customer Query, 2. LTE, 3. STE, 4. PAC, 5. EOI, 6. ICB, 7. PQB, 8. Techno-Commercial, 9. Corrigendum, 10. GTE', () => {
        expect(enquiryTenderForms[0].formCode).toBe('FORM_08_CUSTOMER_QUERY');
        expect(enquiryTenderForms[1].formCode).toBe('FORM_04_LTE');
        expect(enquiryTenderForms[2].formCode).toBe('FORM_33_STE');
        expect(enquiryTenderForms[3].formCode).toBe('FORM_13_PAC_TENDER');
        expect(enquiryTenderForms[4].formCode).toBe('FORM_07_EOI');
        expect(enquiryTenderForms[5].formCode).toBe('FORM_35_ICB');
        expect(enquiryTenderForms[6].formCode).toBe('FORM_01_PQB');
        expect(enquiryTenderForms[7].formCode).toBe('FORM_30_TECHNO_COMMERCIAL_TENDER');
        expect(enquiryTenderForms[8].formCode).toBe('FORM_03_CORRIGENDUM');
        expect(enquiryTenderForms[9].formCode).toBe('FORM_37_GTE');
      });
    });

    describe('Tab B: BID PREPARATION & SUBMISSION (Bid Document forms)', () => {
      const bidPrepForms = FORM_CATALOG.filter(
        (f) => getFormPopupCategory(f) === 'BID PREPARATION & SUBMISSION',
      ).sort((a, b) => getFormPopupOrder(a) - getFormPopupOrder(b));

      it('should contain all bid document forms', () => {
        expect(bidPrepForms.length).toBeGreaterThanOrEqual(7);
        const codes = bidPrepForms.map((f) => f.formCode);
        expect(codes).toContain('FORM_15_BID_DOCUMENT');
        expect(codes).toContain('FORM_29_BID_DOC_TECHNO_COMMERCIAL');
        expect(codes).toContain('FORM_31_BID_DOC_LTE');
        expect(codes).toContain('FORM_34_BID_DOC_STE');
        expect(codes).toContain('FORM_36_BID_DOC_ICB');
        expect(codes).toContain('FORM_38_BID_DOC_GTE');
        expect(codes).toContain('FORM_39_BID_DOC_EOI');
      });
    });

    describe('Tab C: RFQ & Commercial (4 forms in order)', () => {
      const rfqForms = FORM_CATALOG.filter(
        (f) => getFormPopupCategory(f) === 'RFQ & Commercial',
      ).sort((a, b) => getFormPopupOrder(a) - getFormPopupOrder(b));

      it('should have exactly 4 forms', () => {
        expect(rfqForms.length).toBe(4);
      });

      it('should have forms in sequence: 1. RFQ, 2. Quotation from Supplier, 3. Cost Sheet, 4. Quotation to Customer', () => {
        expect(rfqForms[0].formCode).toBe('FORM_09_RFQ');
        expect(rfqForms[1].formCode).toBe('FORM_11_SUPPLIER_QUOTATION');
        expect(rfqForms[2].formCode).toBe('FORM_10_COST_SHEET');
        expect(rfqForms[3].formCode).toBe('FORM_12_CUSTOMER_QUOTATION');
      });

      it('should configure GST (%) field on Quotation to Customer for automatic GST table totals', () => {
        const def = getFormDefinition('FORM_12_CUSTOMER_QUOTATION')!;
        expect(def).toBeDefined();
        const gstField = def.fields.find((f) => f.key === 'gst_pct');
        expect(gstField).toBeDefined();
        expect(gstField?.label).toBe('GST (%)');
        expect(gstField?.type).toBe('number');
        expect(gstField?.suffix).toBe('%');
        expect(def.tableConfig?.autoCalculateTotal).toBe(true);
      });
    });

    describe('Tab D: LOGISTICS & SHIPPING (8 forms in order)', () => {
      const logisticsForms = FORM_CATALOG.filter(
        (f) => getFormPopupCategory(f) === 'LOGISTICS & SHIPPING',
      ).sort((a, b) => getFormPopupOrder(a) - getFormPopupOrder(b));

      it('should have exactly 8 forms', () => {
        expect(logisticsForms.length).toBe(8);
      });

      it('should have forms in sequence: 1. Supplier Packing List, 2. Customer Packing List, 3. Transportation, 4. Freight/CHA, 5. Shipping & Clearance, 6. E-Way Bill, 7. Delivery Challan, 8. Warranty Certificate', () => {
        expect(logisticsForms[0].formCode).toBe('FORM_19_SUPPLIER_PACKING_LIST');
        expect(logisticsForms[1].formCode).toBe('FORM_25_CUSTOMER_PACKING_LIST');
        expect(logisticsForms[2].formCode).toBe('FORM_21_TRANSPORTATION_DETAILS');
        expect(logisticsForms[3].formCode).toBe('FORM_28_FREIGHT_CHA');
        expect(logisticsForms[4].formCode).toBe('FORM_27_SHIPPING_CLEARANCE');
        expect(logisticsForms[5].formCode).toBe('FORM_32_EWAY_BILL');
        expect(logisticsForms[6].formCode).toBe('FORM_24_DELIVERY_CHALLAN');
        expect(logisticsForms[7].formCode).toBe('FORM_23_WARRANTY_CERTIFICATE');
      });
    });

    describe('Tab E: ORDER MANAGEMENT (3 forms in order)', () => {
      const orderMgmtForms = FORM_CATALOG.filter(
        (f) => getFormPopupCategory(f) === 'ORDER MANAGEMENT',
      ).sort((a, b) => getFormPopupOrder(a) - getFormPopupOrder(b));

      it('should have exactly 3 forms', () => {
        expect(orderMgmtForms.length).toBe(3);
      });

      it('should have forms in sequence: 1. NAC, 2. Purchase Order, 3. Order Confirmation to Supplier', () => {
        expect(orderMgmtForms[0].formCode).toBe('FORM_05_NAC');
        expect(orderMgmtForms[1].formCode).toBe('FORM_14_PURCHASE_ORDER');
        expect(orderMgmtForms[2].formCode).toBe('FORM_16_ORDER_CONFIRMATION');
      });
    });

    describe('Tab F: INVOICING & PAYMENTS (6 forms in order)', () => {
      const invoicingForms = FORM_CATALOG.filter(
        (f) => getFormPopupCategory(f) === 'INVOICING & PAYMENTS',
      ).sort((a, b) => getFormPopupOrder(a) - getFormPopupOrder(b));

      it('should have exactly 6 forms', () => {
        expect(invoicingForms.length).toBe(6);
      });

      it('should have forms in sequence: 1. Invoice to Customer, 2. Consultancy Invoice, 3. Payment from Customer, 4. Payment to Supplier, 5. Supplier Proforma Invoice, 6. Supplier Invoice', () => {
        expect(invoicingForms[0].formCode).toBe('FORM_26_TAX_INVOICE_CUSTOMER');
        expect(invoicingForms[1].formCode).toBe('FORM_06_CONSULTANCY_INVOICE');
        expect(invoicingForms[2].formCode).toBe('FORM_22_PAYMENT_FROM_CUSTOMER');
        expect(invoicingForms[3].formCode).toBe('FORM_20_PAYMENT_TO_SUPPLIER');
        expect(invoicingForms[4].formCode).toBe('FORM_17_PROFORMA_INVOICE');
        expect(invoicingForms[5].formCode).toBe('FORM_18_SUPPLIER_INVOICE');
      });
    });

    it('should preserve existing core FormCategory for backwards compatibility', () => {
      // Existing system expects core categories to remain for pipelines & steps
      const pqb = getFormDefinition('FORM_01_PQB');
      expect(pqb?.category).toBe('Pre-Bidding & Tenders');
      expect(pqb?.popupCategory).toBe('ENQUIRY & TENDER');

      const po = getFormDefinition('FORM_14_PURCHASE_ORDER');
      expect(po?.category).toBe('Supplier Orders & Invoices');
      expect(po?.popupCategory).toBe('ORDER MANAGEMENT');
    });

    it('should sort All tab forms in sequential order (id 1 to 39) while keeping category tabs in popupOrder', () => {
      const shuffled = [...FORM_CATALOG].reverse();
      const allOrdered = filterAndSortCatalogForms(shuffled, '', 'All');
      expect(allOrdered.map((f) => f.id)).toEqual(
        Array.from({ length: FORM_CATALOG.length }, (_, idx) => idx + 1),
      );
      expect(allOrdered[0].formCode).toBe('FORM_01_PQB');
      expect(allOrdered[allOrdered.length - 3].formCode).toBe('FORM_39_BID_DOC_EOI');
      expect(allOrdered[allOrdered.length - 2].formCode).toBe('FORM_40_E_TENDER');
      expect(allOrdered[allOrdered.length - 1].formCode).toBe('FORM_41_BID_DOC_E_TENDER');

      const enquiryOrdered = filterAndSortCatalogForms(shuffled, '', 'ENQUIRY & TENDER');
      expect(enquiryOrdered[0].formCode).toBe('FORM_08_CUSTOMER_QUERY');
      expect(enquiryOrdered[enquiryOrdered.length - 1].formCode).toBe('FORM_40_E_TENDER');
    });
  });

  describe('resolveStepFormCode', () => {
    it('should prioritize authoritative form_code over step_name or step_number', () => {
      expect(
        resolveStepFormCode({
          form_code: 'FORM_19_SUPPLIER_PACKING_LIST',
          step_name: "Supplier's Packing List",
          step_number: 6,
        }),
      ).toBe('FORM_19_SUPPLIER_PACKING_LIST');
    });

    it('should never match "packing" as PAC Tender even when form_code is omitted', () => {
      expect(
        resolveStepFormCode({
          step_name: "Supplier's Packing List",
          step_number: 6,
        }),
      ).toBe('FORM_19_SUPPLIER_PACKING_LIST');

      expect(
        resolveStepFormCode({
          step_name: 'Packing List to Customer',
          step_number: 6,
        }),
      ).toBe('FORM_25_CUSTOMER_PACKING_LIST');
    });

    it('should resolve legacy step names using word boundaries when form_code is absent', () => {
      expect(resolveStepFormCode({ step_name: 'Purchase Order (PO)', step_number: 6 })).toBe('FORM_14_PURCHASE_ORDER');
      expect(resolveStepFormCode({ step_name: 'PAC Tender', step_number: 6 })).toBe('FORM_13_PAC_TENDER');
      expect(resolveStepFormCode({ step_name: 'Transportation Details', step_number: 12 })).toBe('FORM_21_TRANSPORTATION_DETAILS');
      expect(resolveStepFormCode({ step_name: 'National PQB' })).toBe('FORM_01_PQB');
      expect(resolveStepFormCode({ step_name: 'Bid Document - Pre-Qualification Bid' })).toBe('FORM_02_PQB_BID_DOCUMENT');
      expect(resolveStepFormCode({ step_name: 'Global Tender Enquiry (GTE)' })).toBe('FORM_37_GTE');
      expect(resolveStepFormCode({ step_name: 'Bid Document - GTE' })).toBe('FORM_38_BID_DOC_GTE');
      expect(resolveStepFormCode({ step_name: 'Bid Document - EOI' })).toBe('FORM_39_BID_DOC_EOI');
      expect(resolveStepFormCode({ step_number: 8 })).toBe('FORM_14_PURCHASE_ORDER');
    });

    it('should enable tableConfig.hasCurrencySelect on Bid Document, NAC, Purchase Order, and Order Confirmation forms', () => {
      const currencyEnabledCodes = [
        'FORM_05_NAC',
        'FORM_14_PURCHASE_ORDER',
        'FORM_15_BID_DOCUMENT',
        'FORM_16_ORDER_CONFIRMATION',
        'FORM_29_BID_DOC_TECHNO_COMMERCIAL',
        'FORM_31_BID_DOC_LTE',
        'FORM_34_BID_DOC_STE',
        'FORM_36_BID_DOC_ICB',
        'FORM_38_BID_DOC_GTE',
        'FORM_39_BID_DOC_EOI',
      ];

      for (const code of currencyEnabledCodes) {
        const def = getFormDefinition(code);
        expect(def?.tableConfig?.hasCurrencySelect, `${code} should enable tableConfig.hasCurrencySelect`).toBe(true);
      }
    });

    it('should configure FORM_16_ORDER_CONFIRMATION Confirmed Materials & Pricing with Description and currency selector', () => {
      const def = getFormDefinition('FORM_16_ORDER_CONFIRMATION')!;
      expect(def).toBeDefined();
      expect(def.tableConfig?.title).toBe('Confirmed Materials & Pricing');
      expect(def.tableConfig?.autoCalculateTotal).toBe(true);
      expect(def.tableConfig?.hasCurrencySelect).toBe(true);
      expect(def.tableConfig?.quantityKey).toBe('quantity');
      expect(def.tableConfig?.unitPriceKey).toBe('unit_price');
      expect(def.tableConfig?.totalKey).toBe('total_amount');
      expect(def.tableConfig?.columns.map((c) => c.key)).toEqual([
        'sr_no',
        'description',
        'hsn_sac',
        'quantity',
        'unit_price',
        'total_amount',
      ]);
    });

    it('should configure FORM_20_PAYMENT_TO_SUPPLIER with currency selector on total_contract_value and dynamic currency fields', () => {
      const def = getFormDefinition('FORM_20_PAYMENT_TO_SUPPLIER')!;
      expect(def).toBeDefined();
      const contractField = def.fields.find((f) => f.key === 'total_contract_value');
      const paymentAmtField = def.fields.find((f) => f.key === 'payment_amount');
      const pendingAmtField = def.fields.find((f) => f.key === 'pending_amount');
      const inrField = def.fields.find((f) => f.key === 'payment_amount_inr');
      expect(contractField?.hasCurrencySelect).toBe(true);
      expect(paymentAmtField?.prefix).toBeUndefined();
      expect(pendingAmtField?.prefix).toBeUndefined();
      expect(inrField?.prefix).toBe('₹');
    });

    it("should configure FORM_19_SUPPLIER_PACKING_LIST Material Details with Quantity and auto-calculated Total Weight (kg)", () => {
      const def = getFormDefinition('FORM_19_SUPPLIER_PACKING_LIST')!;
      expect(def).toBeDefined();
      expect(def.tableConfig?.title).toBe('Material Details');
      expect(def.tableConfig?.autoCalculateTotal).toBe(true);
      expect(def.tableConfig?.quantityKey).toBe('quantity');
      expect(def.tableConfig?.unitPriceKey).toBe('unit_weight');
      expect(def.tableConfig?.totalKey).toBe('total_weight');
      expect(def.tableConfig?.columns.map((c) => c.key)).toEqual([
        'sr_no',
        'description',
        'hsn_sac',
        'quantity',
        'unit_weight',
        'total_weight',
      ]);
    });
  });
});
