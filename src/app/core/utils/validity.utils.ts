import { resolveStepFormCode } from '../constants/form-catalog';
import { ProjectStep } from '../models/project-step.model';
import { formatDisplayDate, formatLocalDate, parseLocalDate } from './date.utils';

export interface ValidityExpiryResult {
  days: number;
  baseDate: Date;
  baseLabel: 'Quotation Date' | 'Opening Date';
  validUntilDate: Date;
  /** Local ISO date string (YYYY-MM-DD) */
  validUntilIso: string;
  /** Display date string (DD-MM-YYYY) */
  validUntilDisplay: string;
}

const QUOTATION_FORM_CODES = new Set([
  'FORM_11_SUPPLIER_QUOTATION',
  'FORM_12_CUSTOMER_QUOTATION',
]);

const TENDER_FORM_CODES = new Set([
  'FORM_01_PQB',
  'FORM_04_LTE',
  'FORM_07_EOI',
  'FORM_13_PAC_TENDER',
  'FORM_30_TECHNO_COMMERCIAL_TENDER',
  'FORM_33_STE',
  'FORM_35_ICB',
  'FORM_37_GTE',
  'FORM_40_E_TENDER',
]);

const BID_FORM_CODES = new Set([
  'FORM_02_PQB_BID_DOCUMENT',
  'FORM_15_BID_DOCUMENT',
  'FORM_29_BID_DOC_TECHNO_COMMERCIAL',
  'FORM_31_BID_DOC_LTE',
  'FORM_34_BID_DOC_STE',
  'FORM_36_BID_DOC_ICB',
  'FORM_38_BID_DOC_GTE',
  'FORM_39_BID_DOC_EOI',
  'FORM_41_BID_DOC_E_TENDER',
]);

/** Maps each Bid Document form code to its corresponding Tender form code for opening-date fallback. */
const BID_TO_TENDER_CODE: Readonly<Record<string, string>> = {
  FORM_02_PQB_BID_DOCUMENT: 'FORM_01_PQB',
  FORM_31_BID_DOC_LTE: 'FORM_04_LTE',
  FORM_34_BID_DOC_STE: 'FORM_33_STE',
  FORM_36_BID_DOC_ICB: 'FORM_35_ICB',
  FORM_38_BID_DOC_GTE: 'FORM_37_GTE',
  FORM_39_BID_DOC_EOI: 'FORM_07_EOI',
  FORM_29_BID_DOC_TECHNO_COMMERCIAL: 'FORM_30_TECHNO_COMMERCIAL_TENDER',
  FORM_41_BID_DOC_E_TENDER: 'FORM_40_E_TENDER',
  FORM_15_BID_DOCUMENT: 'FORM_13_PAC_TENDER',
};

const VALIDITY_FIELD_KEYS = [
  'quotation_validity',
  'tender_validity',
  'bid_validity',
  'validity',
] as const;

const OPENING_DATE_KEYS = [
  'pqb_opening_date_time',
  'eoi_opening_date_time',
  'bid_opening_date_time',
  'opening_date_time',
] as const;

function extractStepFields(step: ProjectStep): Record<string, unknown> {
  const root: Record<string, unknown> = { ...(step as unknown as Record<string, unknown>) };
  if (step.data && typeof step.data === 'object' && !Array.isArray(step.data)) {
    return { ...root, ...(step.data as Record<string, unknown>) };
  }
  return root;
}

/**
 * Extracts a positive validity period in days from values like:
 * `30`, `"60"`, `"90 days"`, `"45 Days from opening"`.
 * Returns `null` for empty values or values that already look like a calendar date.
 */
export function parseValidityDays(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0 ? Math.round(raw) : null;
  }

  const text = String(raw).trim();
  if (!text) return null;

  // Ignore actual date strings like "2026-04-10" or "10/04/2026"
  if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}/.test(text) || /^\d{1,2}[-/]\d{1,2}[-/]\d{4}/.test(text)) {
    return null;
  }

  // Match "90", "90 days", "90 day(s)", "30d", etc.
  const daysMatch = text.match(/^(\d{1,4})(?:\s*(?:days?|d\b).*)?$/i);
  if (daysMatch) {
    const n = Number(daysMatch[1]);
    return n > 0 ? n : null;
  }

  const embeddedDaysMatch = text.match(/(\d{1,4})\s*days?\b/i);
  if (embeddedDaysMatch) {
    const n = Number(embeddedDaysMatch[1]);
    return n > 0 ? n : null;
  }

  return null;
}

function findFirstParsedDate(
  data: Record<string, unknown>,
  keys: readonly string[],
): Date | null {
  for (const key of keys) {
    const raw = data[key];
    if (typeof raw === 'string' || raw instanceof Date) {
      const parsed = parseLocalDate(raw);
      if (parsed) return parsed;
    }
  }
  return null;
}

function findFirstValidityDays(data: Record<string, unknown>): number | null {
  for (const key of VALIDITY_FIELD_KEYS) {
    const days = parseValidityDays(data[key]);
    if (days !== null) return days;
  }
  return null;
}

function addLocalCalendarDays(base: Date, days: number): Date {
  return new Date(base.getFullYear(), base.getMonth(), base.getDate() + days);
}

/**
 * Calculates the actual validity expiry date for Quotations, Tenders, and Bid forms:
 * - Supplier / Customer Quotation: Quotation Date + validity days
 * - All Tender Forms & All Bid Forms: Opening Date + validity days
 *   (for Bid Forms without their own opening date, falls back to the matching Tender step in `siblingSteps`)
 */
export function calculateValidityExpiry(
  formCode: string | null | undefined,
  data: Record<string, unknown>,
  siblingSteps: readonly ProjectStep[] = [],
): ValidityExpiryResult | null {
  const normalizedCode = (formCode ?? '').trim().toUpperCase();
  const isQuotation = QUOTATION_FORM_CODES.has(normalizedCode);
  const isTender = TENDER_FORM_CODES.has(normalizedCode);
  const isBid = BID_FORM_CODES.has(normalizedCode);

  if (!isQuotation && !isTender && !isBid) {
    return null;
  }

  const days = findFirstValidityDays(data);
  if (days === null) {
    return null;
  }

  let baseDate: Date | null = null;
  let baseLabel: 'Quotation Date' | 'Opening Date';

  if (isQuotation) {
    baseLabel = 'Quotation Date';
    baseDate = findFirstParsedDate(data, ['quotation_date']);
  } else {
    baseLabel = 'Opening Date';
    baseDate = findFirstParsedDate(data, OPENING_DATE_KEYS);

    // For Bid forms without an opening date on the bid record itself, look up the parent tender step
    if (!baseDate && isBid && siblingSteps.length > 0) {
      const parentCode = BID_TO_TENDER_CODE[normalizedCode];
      if (parentCode) {
        const parentStep = siblingSteps.find((s) => resolveStepFormCode(s) === parentCode);
        if (parentStep) {
          baseDate = findFirstParsedDate(extractStepFields(parentStep), OPENING_DATE_KEYS);
        }
      }
    }
  }

  if (!baseDate) {
    return null;
  }

  const validUntilDate = addLocalCalendarDays(baseDate, days);
  const validUntilIso = formatLocalDate(validUntilDate);
  const validUntilDisplay = formatDisplayDate(validUntilDate);

  return {
    days,
    baseDate,
    baseLabel,
    validUntilDate,
    validUntilIso,
    validUntilDisplay,
  };
}
