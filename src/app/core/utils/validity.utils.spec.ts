import { describe, expect, it } from 'vitest';
import { ProjectStep } from '../models/project-step.model';
import { calculateValidityExpiry, parseValidityDays } from './validity.utils';

describe('validity.utils', () => {
  it('parses validity day counts and ignores calendar date strings', () => {
    expect(parseValidityDays(30)).toBe(30);
    expect(parseValidityDays('60')).toBe(60);
    expect(parseValidityDays('90 days')).toBe(90);
    expect(parseValidityDays('45 Days from opening')).toBe(45);
    expect(parseValidityDays('2026-04-10')).toBeNull();
    expect(parseValidityDays('10-04-2026')).toBeNull();
    expect(parseValidityDays('')).toBeNull();
    expect(parseValidityDays(null)).toBeNull();
  });

  it('calculates Supplier and Customer Quotation validity from Quotation Date', () => {
    const supplier = calculateValidityExpiry('FORM_11_SUPPLIER_QUOTATION', {
      quotation_date: '2026-01-01',
      quotation_validity: '30 days',
    });
    expect(supplier?.baseLabel).toBe('Quotation Date');
    expect(supplier?.days).toBe(30);
    expect(supplier?.validUntilIso).toBe('2026-01-31');
    expect(supplier?.validUntilDisplay).toBe('31-01-2026');

    const customer = calculateValidityExpiry('FORM_12_CUSTOMER_QUOTATION', {
      quotation_date: '2026-03-01',
      quotation_validity: 60,
    });
    expect(customer?.baseLabel).toBe('Quotation Date');
    expect(customer?.validUntilIso).toBe('2026-04-30');
  });

  it('calculates Tender form validity from Opening Date', () => {
    const lte = calculateValidityExpiry('FORM_04_LTE', {
      tender_issue_date: '2025-09-24',
      bid_opening_date_time: '2025-10-07T15:00:00',
      tender_validity: '90 days',
    });
    expect(lte?.baseLabel).toBe('Opening Date');
    expect(lte?.validUntilIso).toBe('2026-01-05');

    const pac = calculateValidityExpiry('FORM_13_PAC_TENDER', {
      opening_date_time: '2026-02-01T11:00:00',
      validity: '30',
    });
    expect(pac?.validUntilIso).toBe('2026-03-03');
  });

  it('calculates Bid form validity from Opening Date with parent tender fallback', () => {
    const parentLte = {
      id: 1,
      project_id: 21,
      step_number: 1,
      step_name: 'Limited Tender Enquiry (LTE)',
      description: '',
      status: 'completed',
      progress_percentage: 100,
      completed_at: null,
      form_code: 'FORM_04_LTE',
      bid_opening_date_time: '2025-10-07T15:00:00',
      data: null,
    } as ProjectStep;

    const bid = calculateValidityExpiry(
      'FORM_31_BID_DOC_LTE',
      { bid_validity: '60 days' },
      [parentLte],
    );
    expect(bid?.baseLabel).toBe('Opening Date');
    expect(bid?.days).toBe(60);
    expect(bid?.validUntilIso).toBe('2025-12-06');
  });
});
