import { describe, expect, it } from 'vitest';
import { ProjectStep } from '../../../../core/models/project-step.model';
import { getStepSummaryLine } from './project-summary.utils';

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
