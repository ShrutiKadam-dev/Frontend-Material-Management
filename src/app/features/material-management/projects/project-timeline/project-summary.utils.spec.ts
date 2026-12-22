import { describe, expect, it } from 'vitest';
import { ProjectStep } from '../../../../core/models/project-step.model';
import { buildProjectExecutiveSummary } from './project-summary.utils';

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

describe('buildProjectExecutiveSummary', () => {
  it('returns an empty-state headline when no steps exist', () => {
    const summary = buildProjectExecutiveSummary([], new Date(2026, 11, 22));

    expect(summary.totalSteps).toBe(0);
    expect(summary.completedCount).toBe(0);
    expect(summary.headline).toBe('No steps added yet');
    expect(summary.milestones).toEqual([]);
    expect(summary.stepLines).toEqual([]);
  });

  it('builds the exact narrative summary and overdue delivery milestone from steps', () => {
    const steps: ProjectStep[] = [
      makeStep({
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
      }),
      makeStep({
        id: 2,
        step_number: 2,
        form_code: 'FORM_02_PQB_BID_DOCUMENT',
        step_name: 'Bid Document for PQB',
        status: 'completed',
        data: {
          pqb_issue_date: '2025-01-25',
          pqb_closing_date_time: '07-02-2025 11:00',
        },
      }),
      makeStep({
        id: 3,
        step_number: 3,
        form_code: 'FORM_04_LTE',
        step_name: 'Limited Tender Enquiry (LTE)',
        status: 'completed',
        data: {
          tender_issue_date: '2025-09-24',
          bid_submission_due_date_time: '07-10-2025 15:00',
          bid_opening_date_time: '07-10-2025 15:00',
        },
      }),
      makeStep({
        id: 4,
        step_number: 4,
        form_code: 'FORM_31_BID_DOC_LTE',
        step_name: 'Bid Document for LTE',
        status: 'completed',
        data: {
          tender_issue_date: '2025-09-24',
        },
      }),
      makeStep({
        id: 5,
        step_number: 5,
        form_code: 'FORM_14_PURCHASE_ORDER',
        step_name: 'Purchase Order (PO)',
        status: 'completed',
        data: {
          po_date: '2025-10-09',
          delivery_date: '2026-04-10',
        },
      }),
    ];

    const summary = buildProjectExecutiveSummary(steps, new Date(2026, 11, 22));

    expect(summary.headline).toBe('PO issued, delivery date passed');
    expect(summary.subheadline).toBe('Due 256 days ago (as of 22 Dec 2026). No delivery step is recorded.');
    expect(summary.subheadlineIsWarning).toBe(true);
    expect(summary.listTitle).toBe('All 5 added steps completed');

    expect(summary.milestones.map((m) => m.label)).toEqual([
      'Pre-qualification',
      'Limited tender',
      'Purchase order',
      'Delivery',
    ]);
    expect(summary.milestones[0].dateText).toBe('25 Jan – 7 Feb 2025');
    expect(summary.milestones[2].dateText).toBe('9 Oct 2025');
    expect(summary.milestones[3].statusLabel).toBe('! Check');
    expect(summary.milestones[3].isDashed).toBe(true);

    expect(summary.stepLines[0].summaryText).toBe('Issued 25 Jan 2025. Closed 7 Feb, 11 AM; opened 3 PM.');
    expect(summary.stepLines[0].rightText).toBe('7 Feb 2025');
    expect(summary.stepLines[1].summaryText).toBe('For the PQB of 25 Jan 2025. Due 7 Feb, 11 AM.');
    expect(summary.stepLines[3].rightText).toBe('Submission date not entered');
    expect(summary.stepLines[3].rightIsWarning).toBe(true);
    expect(summary.stepLines[4].summaryText).toBe('Ordered 9 Oct 2025. Delivery due 10 Apr 2026.');
  });

  it('dynamically summarizes non-tender projects (Query, RFQ, Quote, Shipping, Payment)', () => {
    const steps: ProjectStep[] = [
      makeStep({
        id: 10,
        step_number: 1,
        form_code: 'FORM_08_CUSTOMER_QUERY',
        step_name: 'Query from Customer',
        status: 'completed',
        data: { query_date: '2026-01-10', customer_name: 'Metro Rail' },
      }),
      makeStep({
        id: 11,
        step_number: 2,
        form_code: 'FORM_11_SUPPLIER_QUOTATION',
        step_name: 'Quotation from Supplier',
        status: 'completed',
        data: { quotation_date: '2026-01-18', quotation_no: 'QT-88', quotation_value: 250000 },
      }),
      makeStep({
        id: 12,
        step_number: 3,
        form_code: 'FORM_27_SHIPPING_CLEARANCE',
        step_name: 'Shipping & Clearance',
        status: 'in_progress',
        data: { boe_filing_date: '2026-02-05', duty_paid_date: '2026-02-08' },
      }),
      makeStep({
        id: 13,
        step_number: 4,
        form_code: 'FORM_22_PAYMENT_FROM_CUSTOMER',
        step_name: 'Payment from Customer',
        status: 'pending',
        data: {},
      }),
    ];

    const summary = buildProjectExecutiveSummary(steps, new Date(2026, 11, 22));

    expect(summary.headline).toBe('2 of 4 steps completed');
    expect(summary.subheadline).toBe('Currently at Shipping & Clearance.');
    expect(summary.milestones.map((m) => m.label)).toEqual([
      'Enquiry & tender',
      'RFQ & commercial',
      'Logistics & delivery',
      'Invoicing & payment',
    ]);
    expect(summary.stepLines[0].summaryText).toContain('Queried 10 Jan 2026.');
    expect(summary.stepLines[0].summaryText).toContain('Metro Rail.');
    expect(summary.stepLines[1].summaryText).toContain('Quoted 18 Jan 2026.');
    expect(summary.stepLines[1].summaryText).toContain('QT-88');
    expect(summary.stepLines[2].summaryText).toBe('BOE filed 5 Feb 2026. Duty paid 8 Feb 2026.');
  });
});
