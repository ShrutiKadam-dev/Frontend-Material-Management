import {
  FormFieldDefinition,
  getFormDefinition,
  resolveStepFormCode,
} from '../../../../core/constants/form-catalog';
import { ProjectStep, StepStatus } from '../../../../core/models/project-step.model';
import { calculateValidityExpiry } from '../../../../core/utils/validity.utils';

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

interface ParsedDateInfo {
  date: Date;
  hasTime: boolean;
}

interface DynamicDateFact {
  key: string;
  label: string;
  info: ParsedDateInfo;
}

function extractNormalizedData(step: ProjectStep): Record<string, unknown> {
  const root: Record<string, unknown> = { ...(step as unknown as Record<string, unknown>) };
  let nested: Record<string, unknown> = {};

  if (step.data) {
    if (typeof step.data === 'object' && !Array.isArray(step.data)) {
      nested = step.data as Record<string, unknown>;
    } else if (typeof step.data === 'string') {
      try {
        const parsed: unknown = JSON.parse(step.data);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          nested = parsed as Record<string, unknown>;
        }
      } catch {
        nested = {};
      }
    }
  }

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
    const hasTime = raw.getHours() !== 0 || raw.getMinutes() !== 0;
    return { date: raw, hasTime };
  }
  if (typeof raw !== 'string' && typeof raw !== 'number') return null;

  const text = String(raw).trim();
  if (!text || /^\d{1,4}$/.test(text)) return null;

  const dmy = text.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:[ T](\d{1,2}):(\d{2}))?/);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]) - 1;
    const year = Number(dmy[3]);
    const hour = dmy[4] !== undefined ? Number(dmy[4]) : 0;
    const min = dmy[5] !== undefined ? Number(dmy[5]) : 0;
    const d = new Date(year, month, day, hour, min);
    if (!Number.isNaN(d.getTime())) {
      return { date: d, hasTime: dmy[4] !== undefined && (hour !== 0 || min !== 0) };
    }
  }

  const isoDateOnly = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoDateOnly) {
    const d = new Date(Number(isoDateOnly[1]), Number(isoDateOnly[2]) - 1, Number(isoDateOnly[3]));
    if (!Number.isNaN(d.getTime())) {
      return { date: d, hasTime: false };
    }
  }

  const parsed = new Date(text);
  if (!Number.isNaN(parsed.getTime())) {
    const hasTime =
      /T\d{2}:\d{2}|\s\d{1,2}:\d{2}/.test(text) &&
      (parsed.getHours() !== 0 || parsed.getMinutes() !== 0);
    return { date: parsed, hasTime };
  }

  return null;
}

function getDateFromKeys(data: Record<string, unknown>, keys: readonly string[]): ParsedDateInfo | null {
  for (const key of keys) {
    const info = parseDateValue(data[key]);
    if (info) return info;
  }
  return null;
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

function isSameCalendarDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function formatDateRange(start: ParsedDateInfo | null, end: ParsedDateInfo | null): string {
  if (start && end) {
    if (isSameCalendarDay(start.date, end.date)) {
      return formatFullDate(start.date);
    }
    if (start.date.getFullYear() === end.date.getFullYear()) {
      return `${formatDayMonth(start.date)} – ${formatFullDate(end.date)}`;
    }
    return `${formatFullDate(start.date)} – ${formatFullDate(end.date)}`;
  }
  if (start) return formatFullDate(start.date);
  if (end) return formatFullDate(end.date);
  return 'Date not set';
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

function extractEarliestDeliveryDate(data: Record<string, unknown>): ParsedDateInfo | null {
  const top = getDateFromKeys(data, ['delivery_date']);
  if (top) return top;

  const items = data['items'];
  if (Array.isArray(items)) {
    let earliest: ParsedDateInfo | null = null;
    for (const item of items) {
      if (item && typeof item === 'object' && !Array.isArray(item)) {
        const info = parseDateValue((item as Record<string, unknown>)['delivery_date']);
        if (info && (!earliest || info.date.getTime() < earliest.date.getTime())) {
          earliest = info;
        }
      }
    }
    return earliest;
  }
  return null;
}

function diffDays(later: Date, earlier: Date): number {
  const msPerDay = 86_400_000;
  const a = new Date(later.getFullYear(), later.getMonth(), later.getDate()).getTime();
  const b = new Date(earlier.getFullYear(), earlier.getMonth(), earlier.getDate()).getTime();
  return Math.round((a - b) / msPerDay);
}

function humanizeDateKey(key: string, fieldDef?: FormFieldDefinition): string {
  if (DATE_ACTION_LABELS[key]) return DATE_ACTION_LABELS[key];
  if (fieldDef?.label) return fieldDef.label.replace(/\s*Date.*$/i, '').trim() || fieldDef.label;
  return key.replace(/_date.*$/i, '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Dynamically collects all date facts present on a step using the form's catalog definition
 * plus any populated keys inside `step.data` (including item-level delivery dates).
 */
function collectDateFacts(step: ProjectStep, data: Record<string, unknown>): DynamicDateFact[] {
  const code = resolveStepFormCode(step);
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
  const usedKeys = new Set<string>();
  const usedLabels = new Set<string>();

  for (const key of candidateKeys) {
    if (usedKeys.has(key)) continue;
    const info = parseDateValue(data[key]);
    if (!info) continue;
    const label = humanizeDateKey(key, fieldMap.get(key));
    if (usedLabels.has(label)) continue;
    usedKeys.add(key);
    usedLabels.add(label);
    facts.push({ key, label, info });
  }

  if (!usedLabels.has('Delivery due')) {
    const itemDel = extractEarliestDeliveryDate(data);
    if (itemDel) {
      facts.push({ key: 'delivery_date', label: 'Delivery due', info: itemDel });
    }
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

export function getStepSummaryLine(
  step: ProjectStep,
  index = 0,
  siblingSteps: readonly ProjectStep[] = [],
): SummaryStepLine {
  return buildStepLine(step, index, siblingSteps);
}

function buildStepLine(
  step: ProjectStep,
  index: number,
  siblingSteps: readonly ProjectStep[] = [],
): SummaryStepLine {
  const data = extractNormalizedData(step);
  const code = resolveStepFormCode(step) ?? '';
  const dateFacts = collectDateFacts(step, data);
  const byLabel = new Map(dateFacts.map((f) => [f.label, f.info]));

  const issued = byLabel.get('Issued') ?? null;
  const closed = byLabel.get('Closed') ?? byLabel.get('Due') ?? null;
  const opened = byLabel.get('Opened') ?? null;
  const submitted = byLabel.get('Submitted') ?? null;
  const ordered = byLabel.get('Ordered') ?? null;

  const isBidDoc = code.includes('BID_DOC');
  const parts: string[] = [];
  let rightText = '—';
  let rightIsWarning = false;

  if (isBidDoc) {
    const refTag = code.includes('PQB')
      ? 'PQB'
      : code.includes('LTE')
        ? 'LTE'
        : code.includes('STE')
          ? 'STE'
          : code.includes('ICB')
            ? 'ICB'
            : code.includes('GTE')
              ? 'GTE'
              : code.includes('EOI')
                ? 'EOI'
                : 'tender';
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
    const closedLabel = byLabel.has('Due') ? 'Bids due' : 'Closed';
    const co = buildClosedOpenedSentence(closed, opened, closedLabel);
    if (co) parts.push(co);
    rightText = closed ? formatFullDate(closed.date) : issued ? formatFullDate(issued.date) : '—';
  } else if (dateFacts.length > 0) {
    // Fully dynamic sentence from whatever date fields exist on this form
    for (const fact of dateFacts.slice(0, 3)) {
      parts.push(`${fact.label} ${formatFullDate(fact.info.date)}.`);
    }
    const primaryRight = ordered ?? issued ?? dateFacts[dateFacts.length - 1].info;
    rightText = formatFullDate(primaryRight.date);
  }

  // Append automatically calculated validity expiry date (Quotation Date / Opening Date + days)
  const validity = calculateValidityExpiry(code, data, siblingSteps);
  if (validity) {
    parts.push(`Valid until ${formatFullDate(validity.validUntilDate)} (${validity.days} days).`);
  }

  // Enrich dynamically with key reference, party, or amount when helpful
  if (parts.length < 2) {
    const refNo = findFirstString(data, REFERENCE_KEYS);
    if (refNo) parts.push(`Ref #${refNo}.`);
    const party = findFirstString(data, PARTY_KEYS);
    if (party) parts.push(`${party}.`);
    const amt = findFirstAmount(data);
    if (amt) parts.push(`Amount ${amt}.`);
  }

  // Line-item count if no dates/refs yet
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
