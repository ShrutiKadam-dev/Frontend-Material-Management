import { describe, expect, it } from 'vitest';
import { ProjectStep } from '../../../../core/models/project-step.model';
import { buildProjectSummaryRows, getStepSummaryLine } from './project-summary.utils';

function makeStep(overrides: Partial<ProjectStep> = {}): ProjectStep {
  return {
    id: 1,
    project_id: 10,
    step_number: 1,
    step_order: 1,
    step_name: 'Query from Customer',
    description: 'Customer enquiry',
    status: 'pending',
    progress_percentage: 0,
    completed_at: null,
    form_code: 'FORM_08_CUSTOMER_QUERY',
    data: null,
    ...overrides,
  };
}

describe('getStepSummaryLine', () => {
  it('summarizes PQB, Bid, LTE, and PO steps accurately', () => {
    const pqb = makeStep({
      id: 1,
      step_number: 1,
      form_code: 'FORM_01_PQB',
      step_name: 'National Pre-Qualification Bid (PQB)',
      status: 'completed',
      data: {
        pqb_issuing_date: '2025-01-25',
        pqb_closing_date_time: '07-02-2025 11:00',
        pqb_opening_date_time: '07-02-2025 15:00',
      },
    });
    const pqbBid = makeStep({
      id: 2,
      step_number: 2,
      form_code: 'FORM_02_PQB_BID_DOCUMENT',
      step_name: 'Bid Document for PQB',
      status: 'completed',
      data: {
        pqb_issue_date: '2025-01-25',
        pqb_closing_date_time: '07-02-2025 11:00',
      },
    });
    const lteBid = makeStep({
      id: 4,
      step_number: 4,
      form_code: 'FORM_31_BID_DOC_LTE',
      step_name: 'Bid Document for LTE',
      status: 'completed',
      data: {
        tender_issue_date: '2025-09-24',
      },
    });
    const po = makeStep({
      id: 5,
      step_number: 5,
      form_code: 'FORM_14_PURCHASE_ORDER',
      step_name: 'Purchase Order (PO)',
      status: 'completed',
      data: {
        po_date: '2025-10-09',
        delivery_date: '2026-04-10',
      },
    });
    const allSteps = [pqb, pqbBid, lteBid, po];

    const pqbLine = getStepSummaryLine(pqb, 0, allSteps);
    expect(pqbLine.summaryText).toBe('Issued 25 Jan 2025. Closed 7 Feb, 11 AM; opened 3 PM.');
    expect(pqbLine.rightText).toBe('7 Feb 2025');

    const pqbBidLine = getStepSummaryLine(pqbBid, 1, allSteps);
    expect(pqbBidLine.summaryText).toBe('For the PQB of 25 Jan 2025. Due 7 Feb, 11 AM.');

    const lteBidLine = getStepSummaryLine(lteBid, 2, allSteps);
    expect(lteBidLine.rightText).toBe('Submission date not entered');
    expect(lteBidLine.rightIsWarning).toBe(true);

    const poLine = getStepSummaryLine(po, 3, allSteps);
    expect(poLine.summaryText).toBe('Ordered 9 Oct 2025. Delivery due 10 Apr 2026.');
  });

  it('dynamically summarizes non-tender steps (Query, Quotation, Shipping)', () => {
    const query = makeStep({
      id: 10,
      step_number: 1,
      form_code: 'FORM_08_CUSTOMER_QUERY',
      step_name: 'Query from Customer',
      status: 'completed',
      data: { query_date: '2026-01-10', customer_name: 'Metro Rail' },
    });
    const quote = makeStep({
      id: 11,
      step_number: 2,
      form_code: 'FORM_11_SUPPLIER_QUOTATION',
      step_name: 'Quotation from Supplier',
      status: 'completed',
      data: { quotation_date: '2026-01-18', quotation_no: 'QT-88', quotation_value: 250000 },
    });
    const shipping = makeStep({
      id: 12,
      step_number: 3,
      form_code: 'FORM_27_SHIPPING_CLEARANCE',
      step_name: 'Shipping & Clearance',
      status: 'in_progress',
      data: { boe_filing_date: '2026-02-05', duty_paid_date: '2026-02-08' },
    });
    const allSteps = [query, quote, shipping];

    const queryLine = getStepSummaryLine(query, 0, allSteps);
    expect(queryLine.summaryText).toContain('Queried 10 Jan 2026.');
    expect(queryLine.summaryText).toContain('Metro Rail.');

    const quoteLine = getStepSummaryLine(quote, 1, allSteps);
    expect(quoteLine.summaryText).toContain('Quoted 18 Jan 2026.');
    expect(quoteLine.summaryText).toContain('QT-88');

    const shippingLine = getStepSummaryLine(shipping, 2, allSteps);
    expect(shippingLine.summaryText).toBe('BOE filed 5 Feb 2026. Duty paid 8 Feb 2026.');
  });
});

describe('buildProjectSummaryRows', () => {
  it('maps commercial, order, invoice, and payment forms with GST and validity dates', () => {
    const query = makeStep({
      id: 1,
      form_code: 'FORM_08_CUSTOMER_QUERY',
      step_name: 'Query from Customer',
      data: { query_date: '2026-01-10' },
    });
    const suppQuote = makeStep({
      id: 2,
      form_code: 'FORM_11_SUPPLIER_QUOTATION',
      step_name: 'Quotation from Supplier',
      data: {
        quotation_date: '2026-01-15',
        quotation_value: 250000,
        currency: 'INR',
        quotation_validity: 30,
      },
    });
    const custQuote = makeStep({
      id: 3,
      form_code: 'FORM_12_CUSTOMER_QUOTATION',
      step_name: 'Quotation to Customer',
      data: {
        quotation_date: '2026-01-20',
        quotation_value: 300000,
        currency: 'INR',
        quotation_validity: 60,
      },
    });
    const po = makeStep({
      id: 4,
      form_code: 'FORM_14_PURCHASE_ORDER',
      step_name: 'Purchase Order (PO)',
      data: {
        po_date: '2026-02-01',
        gst_rate_pct: 18,
        items: [{ quantity: 2, unit_price: 50000, total_price: 100000, delivery_date: '2026-04-15' }],
      },
    });
    const oc = makeStep({
      id: 5,
      form_code: 'FORM_16_ORDER_CONFIRMATION',
      step_name: 'Order Confirmation to Supplier',
      data: {
        order_confirmation_date: '2026-02-05',
        total_amount: 80000,
        delivery_period: '8',
      },
    });
    const suppInv = makeStep({
      id: 6,
      form_code: 'FORM_18_SUPPLIER_INVOICE',
      step_name: "Supplier's Invoice",
      data: {
        invoice_date: '2026-03-01',
        items: [{ quantity: 1, unit_price: 80000, total_amount: 80000 }],
      },
    });
    const custPay = makeStep({
      id: 7,
      form_code: 'FORM_22_PAYMENT_FROM_CUSTOMER',
      step_name: 'Payment from Customer',
      data: { payment_received_date: '2026-03-20', payment_received: 118000 },
    });
    const suppPay = makeStep({
      id: 8,
      form_code: 'FORM_20_PAYMENT_TO_SUPPLIER',
      step_name: 'Payment to Supplier',
      data: { payment_date: '2026-03-25', payment_amount: 50000, pending_amount: 30000 },
    });

    const rows = buildProjectSummaryRows([
      query,
      suppQuote,
      custQuote,
      po,
      oc,
      suppInv,
      custPay,
      suppPay,
    ]);

    expect(rows[0].fields.map((f) => [f.label, f.value])).toEqual([
      ['Customer Query Date', '10 Jan 2026'],
    ]);
    expect(rows[1].fields.map((f) => f.value)).toEqual(['15 Jan 2026', '₹2,50,000', '14 Feb 2026']);
    expect(rows[2].fields.map((f) => f.value)).toEqual(['20 Jan 2026', '₹3,00,000', '21 Mar 2026']);
    expect(rows[3].fields.map((f) => f.value)).toEqual(['1 Feb 2026', '₹1,18,000', '15 Apr 2026']);
    expect(rows[3].fields[1].note).toBe('Incl. 18% GST');
    expect(rows[4].fields.map((f) => f.value)).toEqual(['5 Feb 2026', '₹80,000', '8 Weeks']);
    expect(rows[5].fields.map((f) => f.value)).toEqual(['1 Mar 2026', '₹80,000']);
    expect(rows[6].fields.map((f) => f.value)).toEqual(['20 Mar 2026', '₹1,18,000']);
    expect(rows[7].fields.map((f) => f.value)).toEqual(['25 Mar 2026', '₹50,000', '₹30,000']);
  });

  it('reflects Corrigendum amendments directly onto matching tender rows and computes bid validity', () => {
    const lte = makeStep({
      id: 10,
      form_code: 'FORM_04_LTE',
      step_name: 'Limited Tender Enquiry (LTE)',
      data: {
        tender_enquiry_no: 'LTE-2026-01',
        tender_issue_date: '2026-01-05',
        bid_submission_due_date_time: '2026-01-20T11:00',
        bid_opening_date_time: '2026-01-20T15:00',
        emd: 25000,
      },
    });
    const corrigendum = makeStep({
      id: 11,
      form_code: 'FORM_03_CORRIGENDUM',
      step_name: 'Corrigendum',
      data: {
        corrigendum_no: '01',
        against_ref_no: 'LTE-2026-01',
        issue_date: '2026-01-12',
        items: [
          {
            sr_no: 1,
            as_per_tender_doc: '20-01-2026 11:00',
            as_per_corrigendum: '28-01-2026 14:00',
          },
          {
            sr_no: 5,
            as_per_tender_doc: '25000',
            as_per_corrigendum: '40000',
          },
        ],
      },
    });
    const lteBid = makeStep({
      id: 12,
      form_code: 'FORM_31_BID_DOC_LTE',
      step_name: 'Bid Document - Limited Tender Enquiry (LTE)',
      data: {
        opening_date_time: '2026-01-20T15:00',
        bid_submission_date: '2026-01-27',
        bid_validity: 90,
        gst_pct: 18,
        items: [{ quantity: 1, unit_price: 200000, total_amount: 200000 }],
      },
    });

    const rows = buildProjectSummaryRows([lte, corrigendum, lteBid]);
    expect(rows[0].hasAmendment).toBe(true);
    expect(rows[0].fields[1].value).toBe('28 Jan 2026, 2 PM');
    expect(rows[0].fields[1].originalValue).toBe('20 Jan 2026, 11 AM');
    expect(rows[0].fields[1].amendedBy).toBe('Corrigendum #01');
    expect(rows[0].fields[3].value).toBe('₹40,000');
    expect(rows[0].fields[3].amendedBy).toBe('Corrigendum #01');

    // Bid Document calculates validity strictly from its own opening date (20 Jan + 90d = 20 Apr)
    expect(rows[2].fields[0].value).toBe('27 Jan 2026');
    expect(rows[2].fields[1].value).toBe('20 Apr 2026');
    expect(rows[2].fields[2].value).toBe('₹2,36,000');
  });

  it('maps RFQ, Freight/CHA, NAC, Tax Invoice, and Consultancy Invoice', () => {
    const rfq = makeStep({
      id: 20,
      form_code: 'FORM_09_RFQ',
      step_name: 'Request for Quotation (RFQ)',
      data: { request_date: '2026-01-12' },
    });
    const cha = makeStep({
      id: 21,
      form_code: 'FORM_28_FREIGHT_CHA',
      step_name: 'Freight Forwarder / CHA Details',
      data: { freight_forwarder_name: 'DHL Global', cha_name: 'Prime Customs' },
    });
    const nac = makeStep({
      id: 22,
      form_code: 'FORM_05_NAC',
      step_name: 'Notification of Award of Contract (NAC)',
      data: { nac_date: '2026-02-02' },
    });
    const taxInv = makeStep({
      id: 23,
      form_code: 'FORM_26_TAX_INVOICE_CUSTOMER',
      step_name: 'Tax Invoice to Customer',
      data: {
        invoice_date: '2026-03-10',
        gst_pct: 18,
        items: [{ quantity: 1, unit_price: 100000, total_amount: 100000 }],
      },
    });
    const consInv = makeStep({
      id: 24,
      form_code: 'FORM_06_CONSULTANCY_INVOICE',
      step_name: 'Consultancy Invoice',
      data: { invoice_date: '2026-03-12', total_value_eur: 1500 },
    });

    const rows = buildProjectSummaryRows([rfq, cha, nac, taxInv, consInv]);
    expect(rows[0].fields.map((f) => f.value)).toEqual(['12 Jan 2026']);
    expect(rows[1].fields.map((f) => f.value)).toEqual(['DHL Global', 'Prime Customs']);
    expect(rows[2].fields.map((f) => f.value)).toEqual(['2 Feb 2026']);
    expect(rows[3].fields.map((f) => f.value)).toEqual(['10 Mar 2026', '₹1,18,000']);
    expect(rows[4].fields.map((f) => f.value)).toEqual(['12 Mar 2026', '€1,500']);
  });

  it('handles PQB Bid Document catalog fields, empty-string fallbacks, and alternate item arrays', () => {
    const pqbBid = makeStep({
      id: 30,
      form_code: 'FORM_02_PQB_BID_DOCUMENT',
      step_name: 'Bid Document for PQB',
      data: {
        pqb_issue_date: '2026-01-02',
        pqb_closing_date_time: '2026-01-15T11:00',
        pqb_opening_date_time: '2026-01-15T15:00',
      },
    });
    const suppPayFallback = makeStep({
      id: 31,
      form_code: 'FORM_20_PAYMENT_TO_SUPPLIER',
      step_name: 'Payment to Supplier',
      data: {
        payment_date: '2026-02-10',
        payment_amount: '',
        payment_amount_inr: 75000,
        pending_amount: 0,
      },
    });
    const poAltItems = makeStep({
      id: 32,
      form_code: 'FORM_14_PURCHASE_ORDER',
      step_name: 'Purchase Order (PO)',
      data: {
        po_date: '2026-02-12',
        gst_rate_pct: 18,
        table_items: [{ quantity: 1, unit_price: 10000, total_price: 10000, delivery_date: '2026-03-30' }],
      },
    });

    const rows = buildProjectSummaryRows([pqbBid, suppPayFallback, poAltItems]);
    expect(rows[0].fields.map((f) => f.value)).toEqual([
      '2 Jan 2026',
      '15 Jan 2026, 11 AM',
      '15 Jan 2026, 3 PM',
    ]);
    expect(rows[1].fields.map((f) => f.value)).toEqual(['10 Feb 2026', '₹75,000', '₹0']);
    expect(rows[2].fields.map((f) => f.value)).toEqual(['12 Feb 2026', '₹11,800', '30 Mar 2026']);
  });

  it('recalculates tender and bid validity from Corrigendum-amended opening date', () => {
    const lte = makeStep({
      id: 40,
      form_code: 'FORM_04_LTE',
      step_name: 'Limited Tender Enquiry (LTE)',
      data: {
        tender_enquiry_no: 'LTE-2026-05',
        tender_issue_date: '2026-01-01',
        bid_submission_due_date_time: '2026-01-15T11:00',
        bid_opening_date_time: '2026-01-15T15:00',
        tender_validity: 30,
        emd: 10000,
      },
    });
    const corrigendum = makeStep({
      id: 41,
      form_code: 'FORM_03_CORRIGENDUM',
      step_name: 'Corrigendum',
      data: {
        corrigendum_no: '02',
        against_ref_no: 'LTE-2026-05',
        issue_date: '2026-01-10',
        items: [
          {
            sr_no: 2,
            as_per_tender_doc: '15-01-2026 15:00',
            as_per_corrigendum: '25-01-2026 15:00',
          },
        ],
      },
    });
    const lteBid = makeStep({
      id: 42,
      form_code: 'FORM_31_BID_DOC_LTE',
      step_name: 'Bid Document - Limited Tender Enquiry (LTE)',
      data: {
        tender_no: 'LTE-2026-05',
        opening_date_time: '2026-01-25T15:00',
        bid_submission_date: '2026-01-24',
        bid_validity: 60,
      },
    });

    const rows = buildProjectSummaryRows([lte, corrigendum, lteBid]);
    // Tender validity: amended opening 25 Jan 2026 + 30 days = 24 Feb 2026
    const tenderValidityField = rows[0].fields.find((f) => f.key === 'tender_validity_date');
    expect(tenderValidityField?.value).toBe('24 Feb 2026');
    expect(tenderValidityField?.note).toBe('30 days');

    // Bid validity: Bid's own opening date 25 Jan 2026 + 60 days = 26 Mar 2026
    const bidValidityField = rows[2].fields.find((f) => f.key === 'bid_validity_date');
    expect(bidValidityField?.value).toBe('26 Mar 2026');
    expect(bidValidityField?.note).toBe('60 days');
  });

  it('builds Cost Sheet Key Information with Total Amount (Including GST), Profit Margin, and Total Cost Without GST', () => {
    const costSheet = makeStep({
      id: 21,
      form_code: 'FORM_10_COST_SHEET',
      step_name: 'Cost Sheet',
      data: {
        grandTotalInclGst: 146974372.3546437,
        gst_pct: 18,
        margin_amount: 16246246.022989357,
        margin_pct: 15,
        totalSellingPriceExclGst: 124554552.8429184,
        cumulativeProjectCostInr: 126918798.71589549,
        globalParams: {
          gstRate: 18,
          marginRate: 15,
        },
        output: {
          columnTotals: {
            lessIgstInr: 108308306.81992905,
            marginInr: 16246246.022989357,
            sellingPriceExclGst: 124554552.8429184,
            sellingPriceInclGst: 146974372.3546437,
            totalCostInr: 126918798.71589549,
          },
          grandTotalInclGst: 146974372.3546437,
          totalSellingPriceExclGst: 124554552.8429184,
        },
      },
    });

    const rows = buildProjectSummaryRows([costSheet]);
    expect(rows.length).toBe(1);
    expect(rows[0].fields.map((f) => f.label)).toEqual([
      'Total Amount (Including GST)',
      'Profit Margin',
      'Total Cost Without GST',
    ]);
    expect(rows[0].fields[0].value).toBe('₹14,69,74,372.35');
    expect(rows[0].fields[0].note).toBe('Incl. 18% GST');
    expect(rows[0].fields[1].value).toBe('₹1,62,46,246.02');
    expect(rows[0].fields[1].note).toBe('15%');
    expect(rows[0].fields[2].value).toBe('₹10,83,08,306.82');
  });

  it('builds Bid Document - EOI Key Information with EOI Date, EOI Opening Date and Time, and Bid Submission Date', () => {
    const eoiBid = makeStep({
      id: 3,
      form_code: 'FORM_39_BID_DOC_EOI',
      step_name: 'Bid Document - EOI',
      data: {
        eoi_no: 'EOI-2026-01',
        eoi_date: '2026-03-01',
        eoi_opening_date_time: '2026-03-15T14:30',
        bid_submission_date: '2026-03-14',
      },
    });

    const rows = buildProjectSummaryRows([eoiBid]);
    expect(rows.length).toBe(1);
    expect(rows[0].fields.map((f) => f.label)).toEqual([
      'EOI Date',
      'EOI Opening Date and Time',
      'Bid Submission Date',
    ]);
    expect(rows[0].fields.map((f) => f.value)).toEqual([
      '1 Mar 2026',
      '15 Mar 2026, 2:30 PM',
      '14 Mar 2026',
    ]);
  });
});
