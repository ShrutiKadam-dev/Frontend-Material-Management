import {
  FormFieldDefinition,
  getFormDefinition,
  resolveStepFormCode,
} from '../../../../core/constants/form-catalog';
import {
  getCurrencySymbol,
  parseCurrencyAmount,
} from '../../../../core/constants/dropdown-options.constant';
import { ProjectStep, StepStatus } from '../../../../core/models/project-step.model';
import {
  calculateTableTotalsWithGst,
  extractGstRate,
  extractStepCurrencyCode,
} from '../../../../core/utils/form.utils';
import { calculateValidityExpiry } from '../../../../core/utils/validity.utils';
import {
  CORRIGENDUM_SOURCE_FORM_CODES,
  sortCorrigendumsChronologically,
  stripCorrigendumRowPrefix,
} from '../project-form-entries/corrigendum-comparison.utils';

export interface SummaryStepLine {
  key: string;
  orderNumber: number;
  title: string;
  summaryText: string;
  rightText: string;
  rightIsWarning: boolean;
  status: StepStatus;
  step: ProjectStep;
}

export interface SummaryFieldItem {
  key: string;
  label: string;
  value: string;
  isEmpty: boolean;
  isCurrency?: boolean;
  amendedBy?: string;
  originalValue?: string;
  note?: string;
}

export interface ProjectSummaryTableRow {
  key: string;
  orderNumber: number;
  formCode: string;
  formTitle: string;
  referenceNo?: string;
  status: StepStatus;
  fields: SummaryFieldItem[];
  hasAmendment: boolean;
  step: ProjectStep;
}

interface ParsedDateInfo {
  date: Date;
  hasTime: boolean;
}

interface DynamicDateFact {
  key: string;
  label: string;
  info: ParsedDateInfo;
}

interface CorrigendumAmendmentEntry {
  sourceLabel: string;
  againstRefNo: string;
  closingDateTime?: string;
  openingDateTime?: string;
  openingDate?: Date;
  emd?: string;
  tenderFee?: string;
}

interface AmendedValue {
  value: string;
  source: string;
}

interface AmendedOpeningValue extends AmendedValue {
  date?: Date;
}

interface TenderScheduleConfig {
  issueKey: string;
  issueLabel: string;
  closingKey: string;
  closingLabel: string;
  openingKey: string;
  openingLabel: string;
  includeEmd?: boolean;
  validityKey?: string;
  validityLabel?: string;
}

const MONTHS_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

const DATE_ACTION_LABELS: Readonly<Record<string, string>> = {
  query_date: 'Queried',
  request_date: 'Requested',
  eoi_date: 'Issued',
  pqb_issuing_date: 'Issued',
  pqb_issue_date: 'Issued',
  tender_issue_date: 'Issued',
  issue_date: 'Issued',
  quotation_date: 'Quoted',
  bid_submission_date: 'Submitted',
  bid_submission_due_date_time: 'Due',
  pqb_closing_date_time: 'Closed',
  eoi_closing_date_time: 'Closed',
  closing_date_time: 'Closed',
  pqb_opening_date_time: 'Opened',
  eoi_opening_date_time: 'Opened',
  bid_opening_date_time: 'Opened',
  opening_date_time: 'Opened',
  nac_date: 'Awarded',
  po_date: 'Ordered',
  order_confirmation_date: 'Confirmed',
  proforma_invoice_date: 'PI issued',
  invoice_date: 'Invoiced',
  packing_list_date: 'Packed',
  shipment_date: 'Shipped',
  lr_rr_awb_date: 'Dispatched',
  boe_filing_date: 'BOE filed',
  duty_paid_date: 'Duty paid',
  eway_bill_date: 'E-Way issued',
  valid_from: 'Valid from',
  valid_until: 'Valid until',
  delivery_challan_date: 'Challan',
  delivery_date: 'Delivery due',
  certificate_date: 'Certified',
  payment_date: 'Paid',
  payment_received_date: 'Received',
  cost_sheet_date: 'Prepared',
  effective_date: 'Effective',
  date: 'Date',
};

const REFERENCE_KEYS: readonly string[] = [
  'po_no',
  'tender_enquiry_no',
  'tender_no',
  'pqb_no',
  'eoi_no',
  'corrigendum_no',
  'quotation_no',
  'nac_no',
  'order_confirmation_no',
  'proforma_invoice_no',
  'invoice_no',
  'bill_of_entry_no',
  'delivery_challan_no',
  'eway_bill_no',
  'lr_rr_awb_no',
];

const TENDER_REF_KEYS: readonly string[] = [
  'tender_enquiry_no',
  'tender_no',
  'pqb_no',
  'eoi_no',
  'icb_no',
  'gte_no',
  'ste_no',
  'lte_no',
  'pac_no',
  'techno_no',
];

const PARTY_KEYS: readonly string[] = [
  'customer_name',
  'supplier_name',
  'party_name',
  'freight_forwarder_name',
  'cha_name',
];

const AMOUNT_KEYS: readonly string[] = [
  'quotation_value',
  'invoice_amount',
  'invoice_value',
  'payment_received',
  'payment_amount_inr',
  'payment_amount',
  'total_contract_value',
  'total_value_eur',
  'total_amount_eur',
];

const ITEM_ARRAY_KEYS: readonly string[] = ['items', 'table_items', 'materials', 'requirements'];

const CORRIGENDUM_ROW_LABELS: Readonly<Record<number, string>> = {
  1: 'Closing Date & Time',
  2: 'Opening Date & Time',
  3: 'Quantity / Items',
  4: 'Payment Terms',
  5: 'EMD',
  6: 'Delivery Schedule',
  7: 'Tender Fee',
  8: 'Technical Specification',
};

const BID_REF_TAGS: ReadonlyArray<readonly [string, string]> = [
  ['PQB', 'PQB'],
  ['LTE', 'LTE'],
  ['STE', 'STE'],
  ['ICB', 'ICB'],
  ['GTE', 'GTE'],
  ['EOI', 'EOI'],
];

const TENDER_SCHEDULE_CONFIGS: Readonly<Record<string, TenderScheduleConfig>> = {
  FORM_04_LTE: {
    issueKey: 'tender_issue_date',
    issueLabel: 'Tender Issue Date',
    closingKey: 'bid_submission_due_date_time',
    closingLabel: 'Bid Submission Due Date & Time',
    openingKey: 'bid_opening_date_time',
    openingLabel: 'Bid Opening Date & Time',
    includeEmd: true,
    validityKey: 'tender_validity',
    validityLabel: 'Tender Validity Date',
  },
  FORM_13_PAC_TENDER: {
    issueKey: 'tender_issue_date',
    issueLabel: 'Tender Issue Date',
    closingKey: 'closing_date_time',
    closingLabel: 'Tender Closing Date & Time',
    openingKey: 'opening_date_time',
    openingLabel: 'Tender Opening Date & Time',
    validityKey: 'validity',
    validityLabel: 'Tender Validity Date',
  },
  FORM_37_GTE: {
    issueKey: 'tender_issue_date',
    issueLabel: 'Tender Issue Date',
    closingKey: 'closing_date_time',
    closingLabel: 'Tender Closing Date & Time',
    openingKey: 'opening_date_time',
    openingLabel: 'Tender Opening Date & Time',
    includeEmd: true,
    validityKey: 'validity',
    validityLabel: 'Tender Validity Date',
  },
  FORM_40_E_TENDER: {
    issueKey: 'tender_issue_date',
    issueLabel: 'Tender Issue Date',
    closingKey: 'closing_date_time',
    closingLabel: 'Tender Closing Date & Time',
    openingKey: 'opening_date_time',
    openingLabel: 'Tender Opening Date & Time',
    includeEmd: true,
  },
  FORM_07_EOI: {
    issueKey: 'eoi_date',
    issueLabel: 'EOI Issue Date',
    closingKey: 'eoi_closing_date_time',
    closingLabel: 'EOI Closing Date & Time',
    openingKey: 'eoi_opening_date_time',
    openingLabel: 'EOI Opening Date & Time',
  },
  FORM_01_PQB: {
    issueKey: 'pqb_issuing_date',
    issueLabel: 'PQB Issue Date',
    closingKey: 'pqb_closing_date_time',
    closingLabel: 'PQB Closing Date & Time',
    openingKey: 'pqb_opening_date_time',
    openingLabel: 'PQB Opening Date & Time',
  },
  FORM_02_PQB_BID_DOCUMENT: {
    issueKey: 'pqb_issue_date',
    issueLabel: 'PQB Issue Date',
    closingKey: 'pqb_closing_date_time',
    closingLabel: 'PQB Closing Date & Time',
    openingKey: 'pqb_opening_date_time',
    openingLabel: 'PQB Opening Date & Time',
  },
};

// Share identical schedule layouts for tender variants
const TENDER_CONFIG_ALIASES: Readonly<Record<string, string>> = {
  FORM_33_STE: 'FORM_04_LTE',
  FORM_35_ICB: 'FORM_04_LTE',
  FORM_30_TECHNO_COMMERCIAL_TENDER: 'FORM_04_LTE',
};

const BID_DOCUMENT_COMMON_CODES = new Set([
  'FORM_15_BID_DOCUMENT',
  'FORM_29_BID_DOC_TECHNO_COMMERCIAL',
  'FORM_31_BID_DOC_LTE',
  'FORM_34_BID_DOC_STE',
  'FORM_36_BID_DOC_ICB',
  'FORM_38_BID_DOC_GTE',
  'FORM_41_BID_DOC_E_TENDER',
]);

/* ══════════════════════════════════════════════════════════════════════
   SHARED DATA / DATE / CURRENCY HELPERS
   ══════════════════════════════════════════════════════════════════════ */

/** Safely parses a step `data` value (object or JSON string) into a plain record. */
export function parseDataRecord(raw: unknown): Record<string, unknown> {
  if (!raw) return {};
  if (typeof raw === 'object' && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  if (typeof raw === 'string') {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return {};
    }
  }
  return {};
}

function extractNormalizedData(step: ProjectStep): Record<string, unknown> {
  const root = step as unknown as Record<string, unknown>;
  const nested = parseDataRecord(step.data);
  return { ...root, ...nested };
}

function asCleanString(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  return text.length > 0 && text !== '—' && text !== 'null' && text !== 'undefined' ? text : null;
}

function parseDateValue(raw: unknown): ParsedDateInfo | null {
  if (!raw) return null;
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return { date: raw, hasTime: raw.getHours() !== 0 || raw.getMinutes() !== 0 };
  }
  if (typeof raw !== 'string' && typeof raw !== 'number') return null;

  const text = String(raw).trim();
  if (!text || /^\d{1,4}$/.test(text)) return null;

  const dmy = text.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:[ T](\d{1,2}):(\d{2}))?/);
  if (dmy) {
    const hour = dmy[4] !== undefined ? Number(dmy[4]) : 0;
    const min = dmy[5] !== undefined ? Number(dmy[5]) : 0;
    const d = new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]), hour, min);
    if (!Number.isNaN(d.getTime())) {
      return { date: d, hasTime: dmy[4] !== undefined && (hour !== 0 || min !== 0) };
    }
  }

  const isoDateOnly = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoDateOnly) {
    const d = new Date(Number(isoDateOnly[1]), Number(isoDateOnly[2]) - 1, Number(isoDateOnly[3]));
    return Number.isNaN(d.getTime()) ? null : { date: d, hasTime: false };
  }

  const parsed = new Date(text);
  if (Number.isNaN(parsed.getTime())) return null;
  const hasTime =
    /T\d{2}:\d{2}|\s\d{1,2}:\d{2}/.test(text) &&
    (parsed.getHours() !== 0 || parsed.getMinutes() !== 0);
  return { date: parsed, hasTime };
}

function formatDayMonth(d: Date): string {
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

function formatFullDate(d: Date): string {
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`;
}

function formatTime12h(d: Date): string {
  const h24 = d.getHours();
  const m = d.getMinutes();
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 || 12;
  return m === 0 ? `${h12} ${suffix}` : `${h12}:${m < 10 ? '0' + m : m} ${suffix}`;
}

function formatShortDateWithOptionalTime(info: ParsedDateInfo): string {
  const base = formatDayMonth(info.date);
  return info.hasTime ? `${base}, ${formatTime12h(info.date)}` : base;
}

function formatSummaryDateOnly(raw: unknown): string | null {
  const info = parseDateValue(raw);
  return info ? formatFullDate(info.date) : null;
}

function formatSummaryDateTime(raw: unknown): string | null {
  const info = parseDateValue(raw);
  if (!info) return null;
  const base = formatFullDate(info.date);
  return info.hasTime ? `${base}, ${formatTime12h(info.date)}` : base;
}

function isSameCalendarDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function formatAmount(key: string, raw: unknown): string | null {
  const text = asCleanString(raw);
  if (!text) return null;
  const num = Number(text.replace(/[^0-9.-]/g, ''));
  if (Number.isNaN(num)) return text;
  const symbol = key.includes('eur') ? '€' : '₹';
  return `${symbol}${num.toLocaleString('en-IN', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatNumericCurrency(num: number, currencyCode: string | null): string {
  const code = (currencyCode || 'INR').toUpperCase();
  const symbol = getCurrencySymbol(code);
  const locale = code === 'INR' ? 'en-IN' : 'en-US';
  return `${symbol}${num.toLocaleString(locale, {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatCurrencyValue(
  raw: unknown,
  data: Record<string, unknown>,
  preferredCurrency?: string | null,
): string | null {
  const text = asCleanString(raw);
  if (!text) return null;

  const fallbackCurrency = preferredCurrency || extractStepCurrencyCode(data) || 'INR';
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return formatNumericCurrency(raw, fallbackCurrency);
  }

  const parsed = parseCurrencyAmount(text, fallbackCurrency);
  const num = Number(parsed.amount.replace(/,/g, ''));
  if (parsed.amount && Number.isFinite(num)) {
    return formatNumericCurrency(num, parsed.currency || fallbackCurrency);
  }

  const plainNum = Number(text.replace(/[^0-9.-]/g, ''));
  if (Number.isFinite(plainNum) && /\d/.test(text)) {
    return formatNumericCurrency(plainNum, fallbackCurrency);
  }

  return text;
}

function parseNumericAmount(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  const text = asCleanString(raw);
  if (!text) return null;
  const cleaned = text.replace(/[^0-9.-]/g, '');
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function pickFirstPresent(data: Record<string, unknown>, keys: readonly string[]): unknown {
  for (const key of keys) {
    const val = data[key];
    if (val === null || val === undefined) continue;
    if (typeof val === 'string' && val.trim() === '') continue;
    return val;
  }
  return undefined;
}

function findFirstString(data: Record<string, unknown>, keys: readonly string[]): string | null {
  for (const key of keys) {
    const val = asCleanString(data[key]);
    if (val) return val;
  }
  return null;
}

function findFirstAmount(data: Record<string, unknown>): string | null {
  for (const key of AMOUNT_KEYS) {
    const formatted = formatAmount(key, data[key]);
    if (formatted) return formatted;
  }
  return null;
}

function getStepItemRows(data: Record<string, unknown>): unknown[] {
  for (const key of ITEM_ARRAY_KEYS) {
    const val = data[key];
    if (Array.isArray(val) && val.length > 0) return val;
  }
  return [];
}

function extractEarliestDeliveryDate(data: Record<string, unknown>): ParsedDateInfo | null {
  const top = parseDateValue(data['delivery_date']);
  if (top) return top;

  let earliest: ParsedDateInfo | null = null;
  for (const item of getStepItemRows(data)) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const info = parseDateValue((item as Record<string, unknown>)['delivery_date']);
    if (info && (!earliest || info.date.getTime() < earliest.date.getTime())) {
      earliest = info;
    }
  }
  return earliest;
}

/* ══════════════════════════════════════════════════════════════════════
   COMPACT STEP SUMMARY LINE (Used in Pipeline Cards)
   ══════════════════════════════════════════════════════════════════════ */

function humanizeDateKey(key: string, fieldDef?: FormFieldDefinition): string {
  if (DATE_ACTION_LABELS[key]) return DATE_ACTION_LABELS[key];
  if (fieldDef?.label) return fieldDef.label.replace(/\s*Date.*$/i, '').trim() || fieldDef.label;
  return key.replace(/_date.*$/i, '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function collectDateFacts(code: string, data: Record<string, unknown>): DynamicDateFact[] {
  const def = code ? getFormDefinition(code) : undefined;
  const fieldMap = new Map<string, FormFieldDefinition>();
  const candidateKeys: string[] = [];

  if (def?.fields) {
    for (const f of def.fields) {
      fieldMap.set(f.key, f);
      if (f.type === 'date' || f.type === 'datetime' || f.key in DATE_ACTION_LABELS) {
        candidateKeys.push(f.key);
      }
    }
  }
  for (const key of Object.keys(DATE_ACTION_LABELS)) {
    if (!candidateKeys.includes(key)) candidateKeys.push(key);
  }

  const facts: DynamicDateFact[] = [];
  const usedLabels = new Set<string>();

  for (const key of candidateKeys) {
    const info = parseDateValue(data[key]);
    if (!info) continue;
    const label = humanizeDateKey(key, fieldMap.get(key));
    if (usedLabels.has(label)) continue;
    usedLabels.add(label);
    facts.push({ key, label, info });
  }

  if (!usedLabels.has('Delivery due')) {
    const itemDel = extractEarliestDeliveryDate(data);
    if (itemDel) facts.push({ key: 'delivery_date', label: 'Delivery due', info: itemDel });
  }

  return facts;
}

function buildClosedOpenedSentence(
  closed: ParsedDateInfo | null,
  opened: ParsedDateInfo | null,
  closedLabel: string,
): string | null {
  if (closed && opened) {
    if (isSameCalendarDay(closed.date, opened.date)) {
      const closedPart = closed.hasTime
        ? `${closedLabel} ${formatDayMonth(closed.date)}, ${formatTime12h(closed.date)}`
        : `${closedLabel} ${formatDayMonth(closed.date)}`;
      const openedPart = opened.hasTime ? `opened ${formatTime12h(opened.date)}` : 'opened same day';
      return `${closedPart}; ${openedPart}.`;
    }
    return `${closedLabel} ${formatShortDateWithOptionalTime(closed)}. Opened ${formatShortDateWithOptionalTime(opened)}.`;
  }
  if (closed) return `${closedLabel} ${formatShortDateWithOptionalTime(closed)}.`;
  if (opened) return `Opened ${formatShortDateWithOptionalTime(opened)}.`;
  return null;
}

/** Generates a concise one-line summary for a pipeline step card. */
export function getStepSummaryLine(
  step: ProjectStep,
  index = 0,
  _siblingSteps?: readonly ProjectStep[],
): SummaryStepLine {
  const data = extractNormalizedData(step);
  const code = resolveStepFormCode(step) ?? '';
  const dateFacts = collectDateFacts(code, data);
  const byLabel = new Map(dateFacts.map((f) => [f.label, f.info]));

  const issued = byLabel.get('Issued') ?? null;
  const closed = byLabel.get('Closed') ?? byLabel.get('Due') ?? null;
  const opened = byLabel.get('Opened') ?? null;
  const submitted = byLabel.get('Submitted') ?? null;
  const ordered = byLabel.get('Ordered') ?? null;

  const parts: string[] = [];
  let rightText = '—';
  let rightIsWarning = false;

  if (code.includes('BID_DOC')) {
    const refTag = BID_REF_TAGS.find(([token]) => code.includes(token))?.[1] ?? 'tender';
    if (issued) parts.push(`For the ${refTag} of ${formatFullDate(issued.date)}.`);
    if (submitted) {
      parts.push(`Submitted ${formatFullDate(submitted.date)}.`);
      rightText = formatFullDate(submitted.date);
    } else if (closed) {
      parts.push(`Due ${formatShortDateWithOptionalTime(closed)}.`);
      rightText = formatFullDate(closed.date);
    } else {
      rightText = 'Submission date not entered';
      rightIsWarning = true;
    }
  } else if (closed || opened) {
    if (issued) parts.push(`Issued ${formatFullDate(issued.date)}.`);
    const co = buildClosedOpenedSentence(closed, opened, byLabel.has('Due') ? 'Bids due' : 'Closed');
    if (co) parts.push(co);
    rightText = closed ? formatFullDate(closed.date) : issued ? formatFullDate(issued.date) : '—';
  } else if (dateFacts.length > 0) {
    for (const fact of dateFacts.slice(0, 3)) {
      parts.push(`${fact.label} ${formatFullDate(fact.info.date)}.`);
    }
    const primaryRight = ordered ?? issued ?? dateFacts[dateFacts.length - 1].info;
    rightText = formatFullDate(primaryRight.date);
  }

  const validity = calculateValidityExpiry(code, data);
  if (validity) {
    parts.push(`Valid until ${formatFullDate(validity.validUntilDate)} (${validity.days} days).`);
  }

  if (parts.length < 2) {
    const refNo = findFirstString(data, REFERENCE_KEYS);
    if (refNo) parts.push(`Ref #${refNo}.`);
    const party = findFirstString(data, PARTY_KEYS);
    if (party) parts.push(`${party}.`);
    const amt = findFirstAmount(data);
    if (amt) parts.push(`Amount ${amt}.`);
  }

  const items = data['items'];
  if (parts.length === 0 && Array.isArray(items) && items.length > 0) {
    parts.push(`${items.length} item${items.length === 1 ? '' : 's'} recorded.`);
  }

  if (parts.length === 0) {
    const completed = parseDateValue(step.completed_at);
    if (completed) {
      parts.push(`Completed ${formatFullDate(completed.date)}.`);
      rightText = formatFullDate(completed.date);
    } else if (step.description?.trim()) {
      parts.push(step.description.trim());
    } else {
      parts.push('No details entered yet.');
    }
  } else if (rightText === '—' && !rightIsWarning) {
    const completed = parseDateValue(step.completed_at);
    if (completed) rightText = formatFullDate(completed.date);
  }

  return {
    key: String(step.id ?? `${index + 1}-${step.step_name}`),
    orderNumber: index + 1,
    title: step.step_name,
    summaryText: parts.join(' '),
    rightText,
    rightIsWarning,
    status: step.status,
    step,
  };
}

/* ══════════════════════════════════════════════════════════════════════
   STRUCTURED PROJECT SUMMARY TABLE
   ══════════════════════════════════════════════════════════════════════ */

function computeItemsTotal(data: Record<string, unknown>): number | null {
  let sum = 0;
  let foundAny = false;

  for (const rawItem of getStepItemRows(data)) {
    if (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem)) continue;
    const item = rawItem as Record<string, unknown>;
    const rowTotal =
      parseNumericAmount(item['total_amount']) ??
      parseNumericAmount(item['total_price']) ??
      parseNumericAmount(item['amount']);
    if (rowTotal !== null) {
      sum += rowTotal;
      foundAny = true;
      continue;
    }
    const qty = parseNumericAmount(item['quantity']);
    const unitPrice =
      parseNumericAmount(item['unit_price']) ??
      parseNumericAmount(item['rate']) ??
      parseNumericAmount(item['per_unit_price']);
    if (qty !== null && unitPrice !== null) {
      sum += qty * unitPrice;
      foundAny = true;
    }
  }

  return foundAny ? Math.round(sum * 100) / 100 : null;
}

function computeTotalWithGst(
  data: Record<string, unknown>,
  directGrossKeys: readonly string[],
  directNetKeys: readonly string[],
  includeGstByDefault = true,
  preferredCurrency?: string | null,
): { value: string | null; note?: string } {
  const currency = preferredCurrency || extractStepCurrencyCode(data) || 'INR';

  for (const key of directGrossKeys) {
    const val = parseNumericAmount(data[key]);
    if (val !== null && val > 0) {
      const gstRate = extractGstRate(data);
      return {
        value: formatNumericCurrency(val, currency),
        note: gstRate && gstRate > 0 ? `Incl. ${gstRate}% GST` : undefined,
      };
    }
  }

  let netTotal: number | null = null;
  for (const key of directNetKeys) {
    const val = parseNumericAmount(data[key]);
    if (val !== null && val > 0) {
      netTotal = val;
      break;
    }
  }
  netTotal ??= computeItemsTotal(data);
  if (netTotal === null) return { value: null };

  const gstRate = extractGstRate(data);
  const explicitGstAmt = parseNumericAmount(data['gst_amount']);
  if (
    includeGstByDefault &&
    ((gstRate !== null && gstRate > 0) || (explicitGstAmt !== null && explicitGstAmt > 0))
  ) {
    const totals = calculateTableTotalsWithGst(netTotal, gstRate, explicitGstAmt);
    return {
      value: formatNumericCurrency(totals.total_gross_amount, currency),
      note: totals.gst_rate > 0 ? `Incl. ${totals.gst_rate}% GST` : 'Incl. GST',
    };
  }

  return { value: formatNumericCurrency(netTotal, currency) };
}

function formatDeliveryPeriodValue(raw: unknown): string | null {
  const text = asCleanString(raw);
  if (!text) return null;
  if (/^\d+(?:\.\d+)?$/.test(text)) {
    return `${text} ${Number(text) === 1 ? 'Week' : 'Weeks'}`;
  }
  return text;
}

function resolveValidityDisplay(
  formCode: string,
  data: Record<string, unknown>,
  validityKey: string,
): { value: string | null; note?: string } {
  const computedValidity = calculateValidityExpiry(formCode, data);
  if (computedValidity) {
    return {
      value: formatFullDate(computedValidity.validUntilDate),
      note: `${computedValidity.days} days`,
    };
  }

  const raw = asCleanString(data[validityKey]);
  if (raw) {
    const asDate = formatSummaryDateOnly(raw);
    if (asDate) return { value: asDate };
    return { value: /^\d+$/.test(raw) ? `${raw} days` : raw, note: 'Validity period' };
  }

  return { value: null };
}

function makeField(
  key: string,
  label: string,
  value: string | null | undefined,
  options?: { isCurrency?: boolean; note?: string },
): SummaryFieldItem {
  const clean = value ? String(value).trim() : '';
  return {
    key,
    label,
    value: clean || '—',
    isEmpty: !clean,
    isCurrency: options?.isCurrency,
    note: clean ? options?.note : undefined,
  };
}

function extractTenderRefNumbers(data: Record<string, unknown>): string[] {
  return TENDER_REF_KEYS.map((k) => asCleanString(data[k]))
    .filter((v): v is string => v !== null)
    .map((v) => v.toLowerCase());
}

function isAmendableTenderCode(code: string): boolean {
  return (
    CORRIGENDUM_SOURCE_FORM_CODES.has(code) ||
    code === 'FORM_40_E_TENDER' ||
    code === 'FORM_41_BID_DOC_E_TENDER'
  );
}

function extractCorrigendumRowText(data: Record<string, unknown>, srNo: number): string | null {
  const rawItems = data['items'];
  if (!Array.isArray(rawItems)) return null;
  const row = rawItems.find(
    (r) =>
      r &&
      typeof r === 'object' &&
      Number((r as Record<string, unknown>)['sr_no']) === srNo &&
      ('as_per_corrigendum' in r || 'as_per_tender_doc' in r),
  ) as Record<string, unknown> | undefined;
  return row ? stripCorrigendumRowPrefix(srNo, row['as_per_corrigendum']) || null : null;
}

function collectCorrigendumAmendments(steps: readonly ProjectStep[]): CorrigendumAmendmentEntry[] {
  const corrSteps = steps.filter((s) => resolveStepFormCode(s) === 'FORM_03_CORRIGENDUM');
  if (corrSteps.length === 0) return [];

  const amendments: CorrigendumAmendmentEntry[] = [];
  for (const step of sortCorrigendumsChronologically(corrSteps)) {
    const data = extractNormalizedData(step);
    const corrNo = asCleanString(data['corrigendum_no']);
    const sourceLabel = corrNo ? `Corrigendum #${corrNo}` : 'Corrigendum';
    const againstRefNo = (asCleanString(data['against_ref_no']) || '').toLowerCase();

    const rawClosing =
      data['closing_date_time'] ??
      data['bid_submission_due_date_time'] ??
      extractCorrigendumRowText(data, 1);
    const rawOpening =
      data['opening_date_time'] ??
      data['bid_opening_date_time'] ??
      extractCorrigendumRowText(data, 2);
    const rawEmd = data['emd'] ?? data['emd_amount'] ?? extractCorrigendumRowText(data, 5);
    const rawTenderFee = data['tender_fee'] ?? extractCorrigendumRowText(data, 7);

    const closingDateTime = formatSummaryDateTime(rawClosing) ?? asCleanString(rawClosing) ?? undefined;
    const openingDateTime = formatSummaryDateTime(rawOpening) ?? asCleanString(rawOpening) ?? undefined;
    const openingDate = parseDateValue(rawOpening)?.date;
    const emd = formatCurrencyValue(rawEmd, data) ?? asCleanString(rawEmd) ?? undefined;
    const tenderFee = formatCurrencyValue(rawTenderFee, data) ?? asCleanString(rawTenderFee) ?? undefined;

    if (closingDateTime || openingDateTime || emd || tenderFee) {
      amendments.push({
        sourceLabel,
        againstRefNo,
        closingDateTime,
        openingDateTime,
        openingDate,
        emd,
        tenderFee,
      });
    }
  }
  return amendments;
}

function getAmendedSummaryValues(
  stepCode: string,
  data: Record<string, unknown>,
  amendments: readonly CorrigendumAmendmentEntry[],
  allTenderStepCount: number,
): {
  closing?: AmendedValue;
  opening?: AmendedOpeningValue;
  emd?: AmendedValue;
  tenderFee?: AmendedValue;
} {
  if (amendments.length === 0 || !isAmendableTenderCode(stepCode)) return {};

  const refs = extractTenderRefNumbers(data);
  const matching = amendments.filter((a) =>
    a.againstRefNo && refs.length > 0
      ? refs.includes(a.againstRefNo)
      : !a.againstRefNo && allTenderStepCount === 1,
  );
  if (matching.length === 0) return {};

  const result: {
    closing?: AmendedValue;
    opening?: AmendedOpeningValue;
    emd?: AmendedValue;
    tenderFee?: AmendedValue;
  } = {};
  for (const m of matching) {
    if (m.closingDateTime) result.closing = { value: m.closingDateTime, source: m.sourceLabel };
    if (m.openingDateTime) {
      result.opening = { value: m.openingDateTime, source: m.sourceLabel, date: m.openingDate };
    }
    if (m.emd) result.emd = { value: m.emd, source: m.sourceLabel };
    if (m.tenderFee) result.tenderFee = { value: m.tenderFee, source: m.sourceLabel };
  }
  return result;
}

function applyAmendment(field: SummaryFieldItem, amendment?: AmendedValue): SummaryFieldItem {
  if (!amendment?.value) return field;
  if (!field.isEmpty && field.value.trim().toLowerCase() === amendment.value.trim().toLowerCase()) {
    return field;
  }
  return {
    ...field,
    originalValue: field.isEmpty ? undefined : field.value,
    value: amendment.value,
    isEmpty: false,
    amendedBy: amendment.source,
  };
}

function formatCorrigendumValueForSummary(
  srNo: number,
  raw: string,
  data: Record<string, unknown>,
): string {
  if (srNo === 1 || srNo === 2) {
    return formatSummaryDateTime(raw) ?? raw;
  }
  if (srNo === 5 || srNo === 7) {
    return formatCurrencyValue(raw, data) ?? raw;
  }
  return raw;
}

function buildCorrigendumSummaryFields(data: Record<string, unknown>): SummaryFieldItem[] {
  const fields: SummaryFieldItem[] = [
    makeField('issue_date', 'Corrigendum Issue Date', formatSummaryDateOnly(data['issue_date'])),
    makeField('against_ref_no', 'Against Ref No.', asCleanString(data['against_ref_no'])),
  ];

  const changedFields: SummaryFieldItem[] = [];
  const coveredSrNos = new Set<number>();

  const rawItems = data['items'];
  if (Array.isArray(rawItems)) {
    for (const raw of rawItems) {
      if (!raw || typeof raw !== 'object') continue;
      const r = raw as Record<string, unknown>;
      const sr = Number(r['sr_no']);
      const label = CORRIGENDUM_ROW_LABELS[sr];
      if (!label) continue;

      const updatedRaw = stripCorrigendumRowPrefix(sr, r['as_per_corrigendum']);
      if (!updatedRaw) continue;

      const originalRaw = stripCorrigendumRowPrefix(sr, r['as_per_tender_doc']);
      const updatedVal = formatCorrigendumValueForSummary(sr, updatedRaw, data);
      const originalVal = originalRaw
        ? formatCorrigendumValueForSummary(sr, originalRaw, data)
        : undefined;
      const showOriginal =
        originalVal && originalVal.trim().toLowerCase() !== updatedVal.trim().toLowerCase()
          ? originalVal
          : undefined;

      coveredSrNos.add(sr);
      changedFields.push({
        key: `corr_field_${sr}`,
        label,
        value: updatedVal,
        isEmpty: false,
        isCurrency: sr === 5 || sr === 7,
        originalValue: showOriginal,
      });
    }
  }

  const scalarFallbacks: ReadonlyArray<{ sr: number; keys: readonly string[] }> = [
    { sr: 1, keys: ['closing_date_time', 'bid_submission_due_date_time'] },
    { sr: 2, keys: ['opening_date_time', 'bid_opening_date_time'] },
    { sr: 4, keys: ['payment_terms'] },
    { sr: 5, keys: ['emd', 'emd_amount'] },
    { sr: 6, keys: ['delivery_schedule'] },
    { sr: 7, keys: ['tender_fee'] },
    { sr: 8, keys: ['technical_specifications', 'technical_specification'] },
  ];

  for (const fallback of scalarFallbacks) {
    if (coveredSrNos.has(fallback.sr)) continue;
    const rawVal = findFirstString(data, fallback.keys);
    if (!rawVal) continue;
    changedFields.push({
      key: `corr_field_${fallback.sr}`,
      label: CORRIGENDUM_ROW_LABELS[fallback.sr],
      value: formatCorrigendumValueForSummary(fallback.sr, rawVal, data),
      isEmpty: false,
      isCurrency: fallback.sr === 5 || fallback.sr === 7,
    });
  }

  if (changedFields.length > 0) {
    fields.push(...changedFields);
  } else {
    fields.push(makeField('amended_fields', 'Fields Updated', null));
  }

  return fields;
}

function buildEffectiveDataWithAmendment(
  data: Record<string, unknown>,
  openingKey: string,
  amendedOpening?: AmendedOpeningValue,
): Record<string, unknown> {
  const openingSource = amendedOpening?.date ?? amendedOpening?.value;
  if (!openingSource) return data;
  return { ...data, [openingKey]: openingSource };
}

function buildQuotationFields(
  code: string,
  data: Record<string, unknown>,
  partyLabel: 'Supplier' | 'Customer',
): SummaryFieldItem[] {
  const validity = resolveValidityDisplay(code, data, 'quotation_validity');
  return [
    makeField('quotation_date', `${partyLabel} Quotation Date`, formatSummaryDateOnly(data['quotation_date'])),
    makeField('quotation_value', `${partyLabel} Quotation Value`, formatCurrencyValue(data['quotation_value'], data), {
      isCurrency: true,
    }),
    makeField('quotation_validity_date', `${partyLabel} Quotation Validity Date`, validity.value, {
      note: validity.note,
    }),
  ];
}

function buildTenderScheduleFields(
  code: string,
  data: Record<string, unknown>,
  config: TenderScheduleConfig,
  amendments: readonly CorrigendumAmendmentEntry[],
  allTenderStepCount: number,
): SummaryFieldItem[] {
  const amended = getAmendedSummaryValues(code, data, amendments, allTenderStepCount);

  const fields: SummaryFieldItem[] = [
    makeField(config.issueKey, config.issueLabel, formatSummaryDateOnly(data[config.issueKey])),
    applyAmendment(
      makeField(config.closingKey, config.closingLabel, formatSummaryDateTime(data[config.closingKey])),
      amended.closing,
    ),
    applyAmendment(
      makeField(config.openingKey, config.openingLabel, formatSummaryDateTime(data[config.openingKey])),
      amended.opening,
    ),
  ];

  if (config.includeEmd) {
    fields.push(
      applyAmendment(
        makeField('emd', 'EMD', formatCurrencyValue(data['emd'], data), { isCurrency: true }),
        amended.emd,
      ),
    );
  }

  if (amended.tenderFee) {
    fields.push(
      applyAmendment(
        makeField('tender_fee', 'Tender Fee', formatCurrencyValue(data['tender_fee'], data), {
          isCurrency: true,
        }),
        amended.tenderFee,
      ),
    );
  }

  if (config.validityKey && config.validityLabel) {
    const effectiveData = buildEffectiveDataWithAmendment(data, config.openingKey, amended.opening);
    const validity = resolveValidityDisplay(code, effectiveData, config.validityKey);
    if (validity.value) {
      fields.push(
        makeField(`${config.validityKey}_date`, config.validityLabel, validity.value, { note: validity.note }),
      );
    }
  }

  return fields;
}

function buildRowFieldsForStep(
  code: string,
  data: Record<string, unknown>,
  amendments: readonly CorrigendumAmendmentEntry[],
  allTenderStepCount: number,
): SummaryFieldItem[] {
  const tenderConfigKey = TENDER_CONFIG_ALIASES[code] ?? code;
  const tenderConfig = TENDER_SCHEDULE_CONFIGS[tenderConfigKey];
  if (tenderConfig) {
    return buildTenderScheduleFields(code, data, tenderConfig, amendments, allTenderStepCount);
  }

  if (code === 'FORM_39_BID_DOC_EOI') {
    const amended = getAmendedSummaryValues(code, data, amendments, allTenderStepCount);
    return [
      makeField('eoi_date', 'EOI Date', formatSummaryDateOnly(data['eoi_date'])),
      applyAmendment(
        makeField(
          'eoi_opening_date_time',
          'EOI Opening Date and Time',
          formatSummaryDateTime(data['eoi_opening_date_time']),
        ),
        amended.opening,
      ),
      makeField(
        'bid_submission_date',
        'Bid Submission Date',
        formatSummaryDateOnly(data['bid_submission_date']),
      ),
    ];
  }

  if (BID_DOCUMENT_COMMON_CODES.has(code)) {
    const amended = getAmendedSummaryValues(code, data, amendments, allTenderStepCount);
    const openingKey = code === 'FORM_39_BID_DOC_EOI' ? 'eoi_opening_date_time' : 'opening_date_time';
    const effectiveData = buildEffectiveDataWithAmendment(data, openingKey, amended.opening);
    const validity = resolveValidityDisplay(code, effectiveData, 'bid_validity');
    const total = computeTotalWithGst(
      data,
      ['total_gross_amount', 'total_bid_value'],
      ['total_net_amount', 'total_amount'],
      true,
    );
    return [
      makeField('bid_submission_date', 'Bid Submission Date', formatSummaryDateOnly(data['bid_submission_date'])),
      makeField('bid_validity_date', 'Bid Validity Date', validity.value, { note: validity.note }),
      makeField(
        'total_bid_value',
        code === 'FORM_15_BID_DOCUMENT' ? 'Total Bid Value (Including GST)' : 'Total Bid Value',
        total.value,
        { isCurrency: true, note: total.note },
      ),
    ];
  }

  switch (code) {
    case 'FORM_08_CUSTOMER_QUERY':
      return [makeField('query_date', 'Customer Query Date', formatSummaryDateOnly(data['query_date']))];

    case 'FORM_11_SUPPLIER_QUOTATION':
      return buildQuotationFields(code, data, 'Supplier');

    case 'FORM_12_CUSTOMER_QUOTATION':
      return buildQuotationFields(code, data, 'Customer');

    case 'FORM_03_CORRIGENDUM':
      return buildCorrigendumSummaryFields(data);

    case 'FORM_14_PURCHASE_ORDER': {
      const total = computeTotalWithGst(
        data,
        ['total_gross_amount', 'total_po_value'],
        ['total_net_amount', 'total_amount', 'total_price'],
        true,
      );
      const delivery = extractEarliestDeliveryDate(data);
      return [
        makeField('po_date', 'PO Date', formatSummaryDateOnly(data['po_date'])),
        makeField('total_po_value', 'Total PO Value (Including GST)', total.value, {
          isCurrency: true,
          note: total.note,
        }),
        makeField('delivery_date', 'Delivery Date (As per PO)', delivery ? formatFullDate(delivery.date) : null),
      ];
    }

    case 'FORM_16_ORDER_CONFIRMATION': {
      const total = computeTotalWithGst(
        data,
        ['total_gross_amount', 'total_confirmed_order_value'],
        ['total_net_amount', 'total_amount'],
        true,
      );
      return [
        makeField(
          'order_confirmation_date',
          'Order Confirmation Date',
          formatSummaryDateOnly(data['order_confirmation_date']),
        ),
        makeField('total_confirmed_order_value', 'Total Confirmed Order Value', total.value, {
          isCurrency: true,
          note: total.note,
        }),
        makeField(
          'delivery_period',
          'Delivery Period (As per Order Confirmation)',
          formatDeliveryPeriodValue(data['delivery_period']),
        ),
      ];
    }

    case 'FORM_18_SUPPLIER_INVOICE': {
      const total = computeTotalWithGst(
        data,
        ['total_gross_amount', 'invoice_value'],
        ['total_net_amount', 'total_amount'],
        true,
      );
      return [
        makeField('invoice_date', 'Supplier Invoice Date', formatSummaryDateOnly(data['invoice_date'])),
        makeField('invoice_value', 'Supplier Invoice Value', total.value, {
          isCurrency: true,
          note: total.note,
        }),
      ];
    }

    case 'FORM_10_COST_SHEET': {
      const out = (data['output'] && typeof data['output'] === 'object'
        ? data['output']
        : {}) as Record<string, unknown>;
      const ct = (out['columnTotals'] && typeof out['columnTotals'] === 'object'
        ? out['columnTotals']
        : {}) as Record<string, unknown>;
      const gp = (
        data['globalParams'] && typeof data['globalParams'] === 'object'
          ? data['globalParams']
          : out['globalParams'] && typeof out['globalParams'] === 'object'
            ? out['globalParams']
            : {}
      ) as Record<string, unknown>;

      const totalInclGst = parseNumericAmount(
        data['grandTotalInclGst'] ??
          out['grandTotalInclGst'] ??
          ct['sellingPriceInclGst'] ??
          data['grand_total_incl_gst'],
      );
      const gstPct = parseNumericAmount(data['gst_pct'] ?? gp['gstRate']);

      const marginAmount = parseNumericAmount(
        data['margin_amount'] ?? ct['marginInr'] ?? data['marginInr'],
      );
      const marginPct = parseNumericAmount(data['margin_pct'] ?? gp['marginRate']);

      const totalExclGst = parseNumericAmount(
        data['totalSellingPriceExclGst'] ??
          out['totalSellingPriceExclGst'] ??
          ct['sellingPriceExclGst'] ??
          data['selling_price_excl_gst'],
      );

      return [
        makeField(
          'grand_total_incl_gst',
          'Total Amount (Including GST)',
          totalInclGst !== null ? formatNumericCurrency(totalInclGst, 'INR') : null,
          {
            isCurrency: true,
            note: gstPct !== null && gstPct > 0 ? `Incl. ${gstPct}% GST` : undefined,
          },
        ),
        makeField(
          'margin_amount',
          'Profit Margin',
          marginAmount !== null ? formatNumericCurrency(marginAmount, 'INR') : null,
          {
            isCurrency: true,
            note: marginPct !== null && marginPct >= 0 ? `${marginPct}%` : undefined,
          },
        ),
        makeField(
          'total_cost_without_gst',
          'Total Cost Without GST',
          totalExclGst !== null ? formatNumericCurrency(totalExclGst, 'INR') : null,
          { isCurrency: true },
        ),
      ];
    }

    case 'FORM_09_RFQ':
      return [makeField('request_date', 'Request for Quotation Date', formatSummaryDateOnly(data['request_date']))];

    case 'FORM_28_FREIGHT_CHA':
      return [
        makeField('freight_forwarder_name', 'Freight Forwarder Name', asCleanString(data['freight_forwarder_name'])),
        makeField('cha_name', 'CHA Name', asCleanString(data['cha_name'])),
      ];

    case 'FORM_05_NAC':
      return [makeField('nac_date', 'NAC Date', formatSummaryDateOnly(data['nac_date']))];

    case 'FORM_26_TAX_INVOICE_CUSTOMER': {
      const total = computeTotalWithGst(
        data,
        ['total_gross_amount', 'invoice_value'],
        ['total_net_amount', 'total_amount'],
        true,
        'INR',
      );
      return [
        makeField('invoice_date', 'Customer Invoice Date', formatSummaryDateOnly(data['invoice_date'])),
        makeField('total_invoice_value', 'Total Invoice Value', total.value, {
          isCurrency: true,
          note: total.note,
        }),
      ];
    }

    case 'FORM_06_CONSULTANCY_INVOICE':
      return [
        makeField('invoice_date', 'Consultancy Invoice Date', formatSummaryDateOnly(data['invoice_date'])),
        makeField(
          'total_value_eur',
          'Total Consultancy Invoice Value',
          formatCurrencyValue(
            pickFirstPresent(data, ['total_value_eur', 'invoice_value', 'total_value', 'total_amount']),
            data,
            'EUR',
          ),
          { isCurrency: true },
        ),
      ];

    case 'FORM_22_PAYMENT_FROM_CUSTOMER':
      return [
        makeField(
          'payment_received_date',
          'Customer Payment Received Date',
          formatSummaryDateOnly(data['payment_received_date']),
        ),
        makeField(
          'payment_received',
          'Payment Amount Received',
          formatCurrencyValue(data['payment_received'], data, 'INR'),
          { isCurrency: true },
        ),
      ];

    case 'FORM_20_PAYMENT_TO_SUPPLIER': {
      const directPayAmt = pickFirstPresent(data, ['payment_amount']);
      const payAmt = directPayAmt !== undefined ? directPayAmt : pickFirstPresent(data, ['payment_amount_inr']);
      const payCurr = directPayAmt !== undefined ? extractStepCurrencyCode(data) || 'INR' : 'INR';
      return [
        makeField('payment_date', 'Supplier Payment Date', formatSummaryDateOnly(data['payment_date'])),
        makeField('payment_amount', 'Payment Amount', formatCurrencyValue(payAmt, data, payCurr), {
          isCurrency: true,
        }),
        makeField(
          'pending_amount',
          'Supplier Pending Amount',
          formatCurrencyValue(data['pending_amount'], data, extractStepCurrencyCode(data) || 'INR'),
          { isCurrency: true },
        ),
      ];
    }

    default: {
      const fallbackFields: SummaryFieldItem[] = collectDateFacts(code, data)
        .slice(0, 3)
        .map((fact) => makeField(fact.key, fact.label, formatFullDate(fact.info.date)));
      const amt = findFirstAmount(data);
      if (amt) fallbackFields.push(makeField('amount', 'Amount', amt, { isCurrency: true }));
      return fallbackFields.length > 0
        ? fallbackFields
        : [makeField('summary', 'Details', 'No summary fields recorded yet')];
    }
  }
}

/**
 * Builds the structured Project Summary table rows from the project's pipeline steps.
 * Automatically calculates validity dates, GST-inclusive totals, and applies any
 * Corrigendum amendments onto the matching tender row.
 */
export function buildProjectSummaryRows(steps: readonly ProjectStep[]): ProjectSummaryTableRow[] {
  if (!steps || steps.length === 0) return [];

  const amendments = collectCorrigendumAmendments(steps);
  const allTenderStepCount = steps.filter((s) => {
    const c = resolveStepFormCode(s) ?? '';
    return CORRIGENDUM_SOURCE_FORM_CODES.has(c) || c === 'FORM_40_E_TENDER';
  }).length;

  return steps.map((step, index) => {
    const code = resolveStepFormCode(step) ?? '';
    const data = extractNormalizedData(step);
    const fields = buildRowFieldsForStep(code, data, amendments, allTenderStepCount);

    return {
      key: String(step.id ?? `${index + 1}-${step.step_name}`),
      orderNumber: index + 1,
      formCode: code,
      formTitle: step.step_name,
      referenceNo: findFirstString(data, REFERENCE_KEYS) ?? undefined,
      status: step.status,
      fields,
      hasAmendment: fields.some((f) => Boolean(f.amendedBy)),
      step,
    };
  });
}
