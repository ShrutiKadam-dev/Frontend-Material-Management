import { describe, expect, it } from 'vitest';
import { getFormDefinition } from '../constants/form-catalog';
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

  it('calculates Bid form validity strictly from the Bid record Opening Date (no fallback)', () => {
    const missingOpening = calculateValidityExpiry('FORM_31_BID_DOC_LTE', {
      bid_validity: '60 days',
    });
    expect(missingOpening).toBeNull();

    const bid = calculateValidityExpiry('FORM_31_BID_DOC_LTE', {
      opening_date_time: '2025-10-07T15:00:00',
      bid_validity: '60 days',
    });
    expect(bid?.baseLabel).toBe('Opening Date');
    expect(bid?.days).toBe(60);
    expect(bid?.validUntilIso).toBe('2025-12-06');
  });

  it('ensures all 9 Tender and 9 Bid forms in FORM_CATALOG have Closing Date and Opening Date fields', () => {
    const allCodes = [
      'FORM_01_PQB',
      'FORM_04_LTE',
      'FORM_07_EOI',
      'FORM_13_PAC_TENDER',
      'FORM_30_TECHNO_COMMERCIAL_TENDER',
      'FORM_33_STE',
      'FORM_35_ICB',
      'FORM_37_GTE',
      'FORM_40_E_TENDER',
      'FORM_02_PQB_BID_DOCUMENT',
      'FORM_15_BID_DOCUMENT',
      'FORM_29_BID_DOC_TECHNO_COMMERCIAL',
      'FORM_31_BID_DOC_LTE',
      'FORM_34_BID_DOC_STE',
      'FORM_36_BID_DOC_ICB',
      'FORM_38_BID_DOC_GTE',
      'FORM_39_BID_DOC_EOI',
      'FORM_41_BID_DOC_E_TENDER',
    ];
    for (const code of allCodes) {
      const def = getFormDefinition(code);
      expect(def, `${code} should exist`).toBeDefined();
      const keys = def!.fields.map((f) => f.key);
      expect(
        keys.some((k) => k.includes('closing') || k.includes('submission_due')),
        `${code} missing closing date field`,
      ).toBe(true);
      expect(
        keys.some((k) => k.includes('opening')),
        `${code} missing opening date field`,
      ).toBe(true);
    }
  });

  it('calculates validity from opening date across all tender and bid form codes', () => {
    const tenderCodes = [
      'FORM_01_PQB',
      'FORM_04_LTE',
      'FORM_07_EOI',
      'FORM_13_PAC_TENDER',
      'FORM_30_TECHNO_COMMERCIAL_TENDER',
      'FORM_33_STE',
      'FORM_35_ICB',
      'FORM_37_GTE',
      'FORM_40_E_TENDER',
    ];
    for (const code of tenderCodes) {
      const res = calculateValidityExpiry(code, {
        opening_date_time: '2026-04-01T11:00:00',
        validity: 30,
      });
      expect(res?.baseLabel).toBe('Opening Date');
      expect(res?.validUntilIso).toBe('2026-05-01');
    }

    const bidCodes = [
      'FORM_02_PQB_BID_DOCUMENT',
      'FORM_15_BID_DOCUMENT',
      'FORM_29_BID_DOC_TECHNO_COMMERCIAL',
      'FORM_31_BID_DOC_LTE',
      'FORM_34_BID_DOC_STE',
      'FORM_36_BID_DOC_ICB',
      'FORM_38_BID_DOC_GTE',
      'FORM_39_BID_DOC_EOI',
      'FORM_41_BID_DOC_E_TENDER',
    ];
    for (const code of bidCodes) {
      const res = calculateValidityExpiry(code, {
        opening_date: '2026-04-01',
        bid_validity: 60,
      });
      expect(res?.baseLabel).toBe('Opening Date');
      expect(res?.validUntilIso).toBe('2026-05-31');
    }
  });
});
