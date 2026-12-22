import { getFormDefinition, resolveStepFormCode } from '../../../../core/constants/form-catalog';
import { getCurrencySymbol, parseCurrencyAmount } from '../../../../core/constants/dropdown-options.constant';
import { ProjectStep } from '../../../../core/models/project-step.model';
import { formatDisplayDate, parseLocalDate, parseLocalDateTime } from '../../../../core/utils/date.utils';
import { extractStepCurrencyCode, isTableRowEmpty } from '../../../../core/utils/form.utils';
import { isSameProjectStep } from '../../../../core/utils/project-step.utils';

export interface CorrigendumCardQuantityRow {
  sr_no: number;
  description: string;
  unit: string;
  quantity: number | null;
  isModified?: boolean;
  isNew?: boolean;
}

export interface CorrigendumFieldSnapshotValue {
  value: string;
  sourceLabel: string;
}

export interface CorrigendumMaterialItemSnapshot {
  sr_no: number;
  description: string;
  unit: string;
  quantity: number | null;
  sourceLabel: string;
}

export interface CorrigendumBaselineSnapshot {
  closing_date_time: CorrigendumFieldSnapshotValue;
  opening_date_time: CorrigendumFieldSnapshotValue;
  payment_terms: CorrigendumFieldSnapshotValue;
  emd: CorrigendumFieldSnapshotValue;
  delivery_schedule: CorrigendumFieldSnapshotValue;
  tender_fee: CorrigendumFieldSnapshotValue;
  technical_specifications: CorrigendumFieldSnapshotValue;
  items: CorrigendumMaterialItemSnapshot[];
}

export const CORRIGENDUM_SOURCE_FORM_CODES = new Set<string>([
  'FORM_37_GTE',
  'FORM_38_BID_DOC_GTE',
  'FORM_39_BID_DOC_EOI',
  'FORM_35_ICB',
  'FORM_36_BID_DOC_ICB',
  'FORM_30_TECHNO_COMMERCIAL_TENDER',
  'FORM_29_BID_DOC_TECHNO_COMMERCIAL',
  'FORM_13_PAC_TENDER',
  'FORM_07_EOI',
  'FORM_01_PQB',
  'FORM_02_PQB_BID_DOCUMENT',
  'FORM_04_LTE',
  'FORM_31_BID_DOC_LTE',
  'FORM_33_STE',
  'FORM_34_BID_DOC_STE',
]);

const TENDER_SOURCE_WEIGHTS: Readonly<Record<string, number>> = {
  FORM_38_BID_DOC_GTE: 65,
  FORM_37_GTE: 60,
  FORM_36_BID_DOC_ICB: 55,
  FORM_35_ICB: 50,
  FORM_29_BID_DOC_TECHNO_COMMERCIAL: 45,
  FORM_30_TECHNO_COMMERCIAL_TENDER: 40,
  FORM_34_BID_DOC_STE: 35,
  FORM_33_STE: 30,
  FORM_31_BID_DOC_LTE: 25,
  FORM_04_LTE: 20,
  FORM_13_PAC_TENDER: 18,
  FORM_39_BID_DOC_EOI: 17,
  FORM_07_EOI: 15,
  FORM_02_PQB_BID_DOCUMENT: 12,
  FORM_01_PQB: 10,
};

const TENDER_SHORT_LABELS: Readonly<Record<string, string>> = {
  FORM_38_BID_DOC_GTE: 'Bid Doc GTE',
  FORM_37_GTE: 'GTE',
  FORM_39_BID_DOC_EOI: 'Bid Doc EOI',
  FORM_36_BID_DOC_ICB: 'Bid Doc ICB',
  FORM_35_ICB: 'ICB',
  FORM_29_BID_DOC_TECHNO_COMMERCIAL: 'Bid Doc Techno Commercial',
  FORM_30_TECHNO_COMMERCIAL_TENDER: 'Techno Commercial',
  FORM_13_PAC_TENDER: 'PAC Tender',
  FORM_07_EOI: 'EOI',
  FORM_02_PQB_BID_DOCUMENT: 'Bid Doc PQB',
  FORM_01_PQB: 'PQB',
  FORM_31_BID_DOC_LTE: 'Bid Doc LTE',
  FORM_04_LTE: 'LTE',
  FORM_34_BID_DOC_STE: 'Bid Doc STE',
  FORM_33_STE: 'STE',
};

export interface CorrigendumParameterDescriptor {
  sr_no: number;
  fieldKey: keyof Omit<CorrigendumBaselineSnapshot, 'items'>;
  label: string;
  prefixRegex: RegExp;
  isDateTime?: boolean;
  isCurrency?: boolean;
}

export const CORRIGENDUM_PARAMETER_DESCRIPTORS: ReadonlyArray<CorrigendumParameterDescriptor> = [
  {
    sr_no: 1,
    fieldKey: 'closing_date_time',
    label: 'Closing Date & Time',
    prefixRegex: /^CLOSING\s*DATE\s*(?:&|AND)?\s*TIME\s*:?\s*/i,
    isDateTime: true,
  },
  {
    sr_no: 2,
    fieldKey: 'opening_date_time',
    label: 'Opening Date & Time',
    prefixRegex: /^OPENING\s*DATE\s*(?:&|AND)?\s*TIME\s*:?\s*/i,
    isDateTime: true,
  },
  {
    sr_no: 4,
    fieldKey: 'payment_terms',
    label: 'Payment Terms',
    prefixRegex: /^PAYMENT\s*TERMS\s*:?\s*/i,
  },
  {
    sr_no: 5,
    fieldKey: 'emd',
    label: 'Earnest Money Deposit (EMD)',
    prefixRegex: /^(?:EMD|EARNEST\s*MONEY\s*DEPOSIT\s*\(EMD\))\s*:?\s*/i,
    isCurrency: true,
  },
  {
    sr_no: 6,
    fieldKey: 'delivery_schedule',
    label: 'Delivery Schedule',
    prefixRegex: /^DELIVERY\s*SCHEDULE\s*:?\s*/i,
  },
  {
    sr_no: 7,
    fieldKey: 'tender_fee',
    label: 'Tender Fee',
    prefixRegex: /^TENDER\s*FEE\s*:?\s*/i,
    isCurrency: true,
  },
  {
    sr_no: 8,
    fieldKey: 'technical_specifications',
    label: 'Technical Specification',
    prefixRegex: /^TECHNICAL\s*SPECIFICATIONS?\s*:?\s*/i,
  },
];

export const CORRIGENDUM_ROW_LABELS: Readonly<Record<number, string>> = {
  1: 'Closing Date & Time',
  2: 'Opening Date & Time',
  3: 'Quantity / Material Items',
  4: 'Payment Terms',
  5: 'Earnest Money Deposit (EMD)',
  6: 'Delivery Schedule',
  7: 'Tender Fee',
  8: 'Technical Specification',
};

const BARE_CORRIGENDUM_HEADERS = new Set<string>([
  'CLOSING DATE & TIME',
  'OPENING DATE & TIME',
  'QUANTITY: (TABLE)',
  'QUANTITY',
  'PAYMENT TERMS',
  'EMD',
  'EARNEST MONEY DEPOSIT (EMD)',
  'DELIVERY SCHEDULE',
  'TENDER FEE',
  'TECHNICAL SPECIFICATION',
  'TECHNICAL SPECIFICATIONS',
]);

export const CORRIGENDUM_DOC_QTY_KEY = '_corrDocQtyRows';
export const CORRIGENDUM_CURR_QTY_KEY = '_corrCurrQtyRows';
export const CORRIGENDUM_BASELINE_SOURCE_KEY = '_corrBaselineSource';
export const CORRIGENDUM_PARAM_LABEL_KEY = '_corrParamLabel';

export function getNormalizedStepData(step: ProjectStep | null | undefined): Record<string, unknown> {
  if (!step) return {};
  if (step.data && typeof step.data === 'object' && !Array.isArray(step.data)) {
    return step.data as Record<string, unknown>;
  }
  if (typeof step.data === 'string') {
    try {
      const parsed = JSON.parse(step.data);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return {};
    }
  }
  return {};
}

export function toQuantityNumberOrNull(val: unknown): number | null {
  if (val === undefined || val === null || val === '') return null;
  const num = typeof val === 'number' ? val : Number(String(val).replace(/,/g, '').trim());
  return !isNaN(num) ? num : null;
}

export function stripCorrigendumRowPrefix(srNo: number, raw: unknown): string {
  if (raw === undefined || raw === null) return '';
  const trimmed = String(raw).trim();
  if (!trimmed) return '';
  const desc = CORRIGENDUM_PARAMETER_DESCRIPTORS.find((d) => d.sr_no === srNo);
  const cleaned = desc ? trimmed.replace(desc.prefixRegex, '').trim() : trimmed;
  if (!cleaned) return '';
  const normalized = cleaned.replace(/:+$/, '').trim().toUpperCase();
  if (BARE_CORRIGENDUM_HEADERS.has(normalized)) return '';
  return cleaned;
}

function formatDateTimeDisplay(raw: unknown): string {
  if (raw === undefined || raw === null || raw === '') return '';
  const str = String(raw).trim();
  if (!str) return '';
  const dt = parseLocalDateTime(str) || parseLocalDate(str);
  if (!dt) return str;
  const hasTime = str.includes('T') || str.includes(':');
  return hasTime
    ? formatDisplayDate(dt, 'dd-MM-yyyy, hh:mm a')
    : formatDisplayDate(dt);
}

function formatCurrencyFieldDisplay(raw: unknown, data: Record<string, unknown>, rec: Record<string, unknown>): string {
  if (raw === undefined || raw === null || raw === '') return '';
  const str = String(raw).trim();
  if (!str) return '';

  const currencyCode = extractStepCurrencyCode({ ...rec, ...data });
  const sym = currencyCode ? getCurrencySymbol(currencyCode) : '₹';
  const locale = sym === '₹' ? 'en-IN' : 'en-US';
  const num = Number(str);
  if (!isNaN(num)) {
    return `${sym} ${num.toLocaleString(locale)}`;
  }

  const parsed = parseCurrencyAmount(str, currencyCode || 'INR');
  const parsedNum = Number(parsed.amount.replace(/,/g, ''));
  if (parsed.amount && !isNaN(parsedNum)) {
    const parsedSym = getCurrencySymbol(parsed.currency);
    const parsedLocale = parsedSym === '₹' ? 'en-IN' : 'en-US';
    return `${parsedSym} ${parsedNum.toLocaleString(parsedLocale)}`;
  }
  return str;
}

function extractClosingDateTime(data: Record<string, unknown>, rec: Record<string, unknown>): string {
  const raw =
    data['closing_date_time'] ??
    data['pqb_closing_date_time'] ??
    data['bid_submission_due_date_time'] ??
    data['eoi_closing_date_time'] ??
    data['bid_submission_date'] ??
    rec['closing_date_time'] ??
    rec['pqb_closing_date_time'] ??
    rec['bid_submission_due_date_time'] ??
    rec['eoi_closing_date_time'] ??
    rec['bid_submission_date'];
  if (raw !== undefined && raw !== null && String(raw).trim() !== '') {
    return formatDateTimeDisplay(raw);
  }
  return extractRowValue(data, rec, 1, 'as_per_corrigendum') || extractRowValue(data, rec, 1, 'as_per_tender_doc');
}

function extractOpeningDateTime(data: Record<string, unknown>, rec: Record<string, unknown>): string {
  const raw =
    data['opening_date_time'] ??
    data['pqb_opening_date_time'] ??
    data['bid_opening_date_time'] ??
    data['eoi_opening_date_time'] ??
    rec['opening_date_time'] ??
    rec['pqb_opening_date_time'] ??
    rec['bid_opening_date_time'] ??
    rec['eoi_opening_date_time'];
  if (raw !== undefined && raw !== null && String(raw).trim() !== '') {
    return formatDateTimeDisplay(raw);
  }
  return extractRowValue(data, rec, 2, 'as_per_corrigendum') || extractRowValue(data, rec, 2, 'as_per_tender_doc');
}

function extractDeliverySchedule(data: Record<string, unknown>, rec: Record<string, unknown>): string {
  const rawSchedule = String(data['delivery_schedule'] ?? rec['delivery_schedule'] ?? '').trim();
  if (rawSchedule) return rawSchedule;
  const rawPeriod = String(data['delivery_period'] ?? rec['delivery_period'] ?? '').trim();
  const period = /^\d+$/.test(rawPeriod)
    ? `${rawPeriod} ${Number(rawPeriod) === 1 ? 'Week' : 'Weeks'}`
    : rawPeriod;
  const terms = String(data['delivery_terms'] ?? rec['delivery_terms'] ?? '').trim();
  if (period && terms) return `${period} (${terms})`;
  if (period || terms) return period || terms;
  return extractRowValue(data, rec, 6, 'as_per_corrigendum') || extractRowValue(data, rec, 6, 'as_per_tender_doc');
}

function extractRowValue(
  data: Record<string, unknown>,
  rec: Record<string, unknown>,
  srNo: number,
  colKey: 'as_per_corrigendum' | 'as_per_tender_doc',
): string {
  const rawRows = (Array.isArray(data['items']) ? data['items'] : Array.isArray(rec['items']) ? rec['items'] : []) as Array<
    Record<string, unknown>
  >;
  const row = rawRows.find((r) => r && Number(r['sr_no']) === srNo && ('as_per_tender_doc' in r || 'as_per_corrigendum' in r));
  if (!row) return '';
  const cleaned = stripCorrigendumRowPrefix(srNo, row[colKey]);
  if (!cleaned) return '';
  if (srNo === 1 || srNo === 2) {
    return formatDateTimeDisplay(cleaned);
  }
  return cleaned;
}

function extractScalarFieldFromStep(
  step: ProjectStep,
  descriptor: CorrigendumParameterDescriptor,
  preferCorrigendumRowsOnly: boolean,
): string {
  const data = getNormalizedStepData(step);
  const rec = step as unknown as Record<string, unknown>;

  if (descriptor.sr_no === 1) {
    if (preferCorrigendumRowsOnly) {
      const direct = data['closing_date_time'] ?? rec['closing_date_time'];
      if (direct !== undefined && direct !== null && String(direct).trim() !== '') {
        return formatDateTimeDisplay(direct);
      }
      return extractRowValue(data, rec, 1, 'as_per_corrigendum');
    }
    return extractClosingDateTime(data, rec);
  }

  if (descriptor.sr_no === 2) {
    if (preferCorrigendumRowsOnly) {
      const direct = data['opening_date_time'] ?? rec['opening_date_time'];
      if (direct !== undefined && direct !== null && String(direct).trim() !== '') {
        return formatDateTimeDisplay(direct);
      }
      return extractRowValue(data, rec, 2, 'as_per_corrigendum');
    }
    return extractOpeningDateTime(data, rec);
  }

  if (descriptor.sr_no === 6) {
    if (preferCorrigendumRowsOnly) {
      const direct = String(data['delivery_schedule'] ?? rec['delivery_schedule'] ?? '').trim();
      if (direct) return direct;
      return extractRowValue(data, rec, 6, 'as_per_corrigendum');
    }
    return extractDeliverySchedule(data, rec);
  }

  const candidateKeys: Record<number, string[]> = {
    4: ['payment_terms'],
    5: ['emd', 'emd_amount', 'earnest_money_deposit'],
    7: ['tender_fee'],
    8: ['technical_specifications', 'technical_specification', 'specification', 'specifications'],
  };

  const keys = candidateKeys[descriptor.sr_no] || [descriptor.fieldKey];
  for (const key of keys) {
    const val = data[key] ?? rec[key];
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      return descriptor.isCurrency
        ? formatCurrencyFieldDisplay(val, data, rec)
        : String(val).trim();
    }
  }

  const fromCorr = extractRowValue(data, rec, descriptor.sr_no, 'as_per_corrigendum');
  if (fromCorr) {
    return descriptor.isCurrency ? formatCurrencyFieldDisplay(fromCorr, data, rec) : fromCorr;
  }
  if (!preferCorrigendumRowsOnly) {
    const fromDoc = extractRowValue(data, rec, descriptor.sr_no, 'as_per_tender_doc');
    if (fromDoc) {
      return descriptor.isCurrency ? formatCurrencyFieldDisplay(fromDoc, data, rec) : fromDoc;
    }
  }
  return '';
}

export function parseCorrigendumQuantityText(
  rawText: string,
): Array<CorrigendumCardQuantityRow & { hasModifiedTag: boolean }> {
  const stripped = rawText.replace(/^QUANTITY:\s*(?:\(TABLE\)\s*)?/i, '').trim();
  if (!stripped) return [];

  const parts = stripped.includes('\n')
    ? stripped.split('\n').map((p) => p.trim()).filter(Boolean)
    : stripped.split(/,\s*(?=\d+\.\s*)/).map((p) => p.trim()).filter(Boolean);

  return parts.map((part, idx) => {
    const hasModifiedTag = /\[MODIFIED\]/i.test(part);
    const withoutTag = part.replace(/\[MODIFIED\]/gi, '').trim();
    const srMatch = withoutTag.match(/^(\d+)\.\s*(.*)$/);
    const srNo = srMatch ? Number(srMatch[1]) : idx + 1;
    const clean = (srMatch ? srMatch[2] : withoutTag).trim();

    const qtyMatch = clean.match(/^(.*?)\s*-\s*Qty:\s*([\d,]+(?:\.\d+)?)\s*(.*)$/i);
    if (qtyMatch) {
      return {
        sr_no: srNo,
        description: qtyMatch[1].trim() || '—',
        quantity: toQuantityNumberOrNull(qtyMatch[2]),
        unit: qtyMatch[3].trim(),
        hasModifiedTag,
      };
    }

    return {
      sr_no: srNo,
      description: clean || '—',
      quantity: null,
      unit: '',
      hasModifiedTag,
    };
  });
}

function extractMaterialItemsFromStep(
  step: ProjectStep,
  sourceLabel: string,
): CorrigendumMaterialItemSnapshot[] {
  const data = getNormalizedStepData(step);
  const rec = step as unknown as Record<string, unknown>;

  const rawStructured = (data['corrigendum_quantity_items'] ??
    data['quantity_items'] ??
    rec['corrigendum_quantity_items'] ??
    rec['quantity_items']) as unknown;

  if (Array.isArray(rawStructured) && rawStructured.length > 0) {
    return (rawStructured as Array<Record<string, unknown>>)
      .filter((it) => it && typeof it === 'object')
      .map((it, idx) => ({
        sr_no: Number(it['sr_no']) || idx + 1,
        description: String(
          it['corrigendum_description'] ?? it['description'] ?? it['original_description'] ?? '',
        ).trim(),
        unit: String(it['corrigendum_unit'] ?? it['unit'] ?? it['original_unit'] ?? '').trim(),
        quantity: toQuantityNumberOrNull(
          it['corrigendum_quantity'] ?? it['quantity'] ?? it['original_quantity'],
        ),
        sourceLabel,
      }))
      .filter((it) => it.description !== '' || it.quantity !== null || it.unit !== '');
  }

  const rawItems = (data['items'] ??
    data['requirements'] ??
    data['table_items'] ??
    data['materials'] ??
    rec['items'] ??
    rec['requirements'] ??
    []) as unknown;

  if (!Array.isArray(rawItems)) return [];

  const typedItems = rawItems as Array<Record<string, unknown>>;
  const hasComparisonRows = typedItems.some(
    (r) => r && ('as_per_tender_doc' in r || 'as_per_corrigendum' in r),
  );

  if (hasComparisonRows) {
    const row3 = typedItems.find((r) => r && Number(r['sr_no']) === 3);
    if (!row3) return [];
    const corrParsed = parseCorrigendumQuantityText(String(row3['as_per_corrigendum'] ?? ''));
    const docParsed = parseCorrigendumQuantityText(String(row3['as_per_tender_doc'] ?? ''));
    const chosen = corrParsed.length > 0 ? corrParsed : docParsed;
    return chosen.map((it, idx) => ({
      sr_no: it.sr_no || idx + 1,
      description: it.description === '—' ? '' : it.description,
      unit: it.unit,
      quantity: it.quantity,
      sourceLabel,
    }));
  }

  return typedItems
    .filter((r) => r && typeof r === 'object' && !isTableRowEmpty(r))
    .map((it, idx) => ({
      sr_no: Number(it['sr_no']) || idx + 1,
      description: String(it['description'] ?? it['item_description'] ?? it['name'] ?? '').trim(),
      unit: String(it['unit'] ?? '').trim(),
      quantity: toQuantityNumberOrNull(it['quantity'] ?? it['qty']),
      sourceLabel,
    }))
    .filter((it) => it.description !== '' || it.quantity !== null || it.unit !== '');
}

function getTenderStepSourceLabel(step: ProjectStep | null | undefined): string {
  if (!step) return 'Tender Baseline';
  const code = resolveStepFormCode(step);
  if (code && TENDER_SHORT_LABELS[code]) return TENDER_SHORT_LABELS[code];
  return step.step_name || 'Tender Baseline';
}

function getCorrigendumStepSourceLabel(step: ProjectStep): string {
  const data = getNormalizedStepData(step);
  const rec = step as unknown as Record<string, unknown>;
  const no = String(data['corrigendum_no'] ?? rec['corrigendum_no'] ?? '').trim();
  return no ? `Corrigendum #${no}` : 'Previous Corrigendum';
}

function hasAnyTenderBaselineData(step: ProjectStep | null | undefined): boolean {
  if (!step) return false;
  const data = getNormalizedStepData(step);
  const rec = step as unknown as Record<string, unknown>;
  return Boolean(
    data['closing_date_time'] ||
    data['pqb_closing_date_time'] ||
    data['bid_submission_due_date_time'] ||
    data['eoi_closing_date_time'] ||
    data['opening_date_time'] ||
    data['pqb_opening_date_time'] ||
    data['bid_opening_date_time'] ||
    data['eoi_opening_date_time'] ||
    data['payment_terms'] ||
    data['emd'] ||
    data['emd_amount'] ||
    data['delivery_schedule'] ||
    data['delivery_period'] ||
    data['delivery_terms'] ||
    data['tender_fee'] ||
    data['technical_specifications'] ||
    data['technical_specification'] ||
    rec['closing_date_time'] ||
    rec['opening_date_time'] ||
    rec['payment_terms'] ||
    rec['emd'] ||
    rec['tender_fee'] ||
    (Array.isArray(data['items']) && data['items'].length > 0) ||
    (Array.isArray(rec['items']) && rec['items'].length > 0) ||
    (Array.isArray(data['requirements']) && data['requirements'].length > 0),
  );
}

function extractStepRefNumbers(step: ProjectStep): string[] {
  const data = getNormalizedStepData(step);
  const rec = step as unknown as Record<string, unknown>;
  const keys = [
    'tender_enquiry_no',
    'tender_no',
    'icb_no',
    'gte_no',
    'techno_no',
    'ste_no',
    'lte_no',
    'pac_no',
    'eoi_no',
    'pqb_no',
    'against_ref_no',
  ];
  return keys
    .flatMap((k) => [data[k], rec[k]])
    .filter((v) => v !== undefined && v !== null && String(v).trim() !== '')
    .map((v) => String(v).trim().toLowerCase());
}

export function resolveBaseTenderStep(
  pipelineSteps: ReadonlyArray<ProjectStep>,
  latestTenderStep: ProjectStep | null | undefined,
  targetEntry?: ProjectStep | null,
): ProjectStep | null {
  const targetData = getNormalizedStepData(targetEntry);
  const targetRef = String(
    targetData['against_ref_no'] ?? (targetEntry as unknown as Record<string, unknown> | null)?.['against_ref_no'] ?? '',
  )
    .trim()
    .toLowerCase();

  const tenderCandidates = (pipelineSteps || []).filter((s) => {
    const code = resolveStepFormCode(s);
    if (!code || code === 'FORM_03_CORRIGENDUM') return false;
    return CORRIGENDUM_SOURCE_FORM_CODES.has(code);
  });

  const scoped =
    targetRef && tenderCandidates.some((s) => extractStepRefNumbers(s).includes(targetRef))
      ? tenderCandidates.filter((s) => extractStepRefNumbers(s).includes(targetRef))
      : tenderCandidates;

  const getStepTime = (s: ProjectStep): number => {
    const dtStr = s.updated_at || s.created_at || s.completed_at;
    if (!dtStr) return 0;
    const t = new Date(dtStr).getTime();
    return !isNaN(t) && t > 0 ? t : 0;
  };

  const sortedPipeline = [...scoped].sort((a, b) => {
    const hasA = hasAnyTenderBaselineData(a) ? 1 : 0;
    const hasB = hasAnyTenderBaselineData(b) ? 1 : 0;
    if (hasA !== hasB) return hasB - hasA;

    const orderA = a.step_order ?? a.step_number ?? 0;
    const orderB = b.step_order ?? b.step_number ?? 0;
    if (orderA !== orderB) return orderB - orderA;

    const timeDiff = getStepTime(b) - getStepTime(a);
    if (timeDiff !== 0) return timeDiff;

    const wA = TENDER_SOURCE_WEIGHTS[resolveStepFormCode(a) || ''] || 1;
    const wB = TENDER_SOURCE_WEIGHTS[resolveStepFormCode(b) || ''] || 1;
    if (wA !== wB) return wB - wA;

    return (Number(b.id) || 0) - (Number(a.id) || 0);
  });

  const bestPipeline = sortedPipeline[0] ?? null;

  if (latestTenderStep && hasAnyTenderBaselineData(latestTenderStep)) {
    if (!bestPipeline) return latestTenderStep;
    const latestCode = resolveStepFormCode(latestTenderStep);
    const pipelineCode = resolveStepFormCode(bestPipeline);
    if (!latestCode || !pipelineCode || latestCode === pipelineCode) {
      return {
        ...bestPipeline,
        ...latestTenderStep,
        data: {
          ...getNormalizedStepData(bestPipeline),
          ...getNormalizedStepData(latestTenderStep),
        },
      };
    }
    return latestTenderStep;
  }

  return bestPipeline && hasAnyTenderBaselineData(bestPipeline) ? bestPipeline : null;
}

function extractCorrigendumSequence(step: ProjectStep): number {
  const data = getNormalizedStepData(step);
  const rec = step as unknown as Record<string, unknown>;
  const rawNo = data['corrigendum_no'] ?? rec['corrigendum_no'];
  if (rawNo === undefined || rawNo === null || rawNo === '') return 0;
  const trimmed = String(rawNo).trim();
  if (/^\d+$/.test(trimmed)) return Number(trimmed);
  const m = trimmed.match(/(\d+)\s*$/);
  return m ? Number(m[1]) : 0;
}

function getEntryTimestamp(step: ProjectStep): number {
  const data = getNormalizedStepData(step);
  const rec = step as unknown as Record<string, unknown>;
  const raw = step.created_at || (data['created_at'] as string) || (rec['createdAt'] as string);
  if (!raw) return 0;
  const ts = new Date(raw).getTime();
  return !isNaN(ts) && ts > 0 ? ts : 0;
}

export function sortCorrigendumsChronologically(
  entries: ReadonlyArray<ProjectStep>,
): ProjectStep[] {
  const list = entries || [];
  const total = list.length;
  return list
    .map((entry, idx) => ({ entry, idx }))
    .sort((a, b) => {
      const seqA = extractCorrigendumSequence(a.entry);
      const seqB = extractCorrigendumSequence(b.entry);
      if (seqA > 0 && seqB > 0 && seqA !== seqB) {
        return seqA - seqB;
      }

      const tsA = getEntryTimestamp(a.entry);
      const tsB = getEntryTimestamp(b.entry);
      if (tsA > 0 && tsB > 0 && tsA !== tsB) {
        return tsA - tsB;
      }

      const idA = typeof a.entry.id === 'number' && a.entry.id > 0 ? a.entry.id : 0;
      const idB = typeof b.entry.id === 'number' && b.entry.id > 0 ? b.entry.id : 0;
      if (idA > 0 && idB > 0 && idA !== idB) {
        return idA - idB;
      }

      // `entries` is newest-first, so larger original index is older
      return (total - a.idx) - (total - b.idx);
    })
    .map(({ entry }) => entry);
}

function emptyBaselineSnapshot(): CorrigendumBaselineSnapshot {
  const emptyVal = (): CorrigendumFieldSnapshotValue => ({ value: '', sourceLabel: '' });
  return {
    closing_date_time: emptyVal(),
    opening_date_time: emptyVal(),
    payment_terms: emptyVal(),
    emd: emptyVal(),
    delivery_schedule: emptyVal(),
    tender_fee: emptyVal(),
    technical_specifications: emptyVal(),
    items: [],
  };
}

function applyStepToBaselineSnapshot(
  snapshot: CorrigendumBaselineSnapshot,
  step: ProjectStep,
  isCorrigendum: boolean,
): void {
  const sourceLabel = isCorrigendum
    ? getCorrigendumStepSourceLabel(step)
    : getTenderStepSourceLabel(step);

  for (const desc of CORRIGENDUM_PARAMETER_DESCRIPTORS) {
    const val = extractScalarFieldFromStep(step, desc, isCorrigendum);
    if (val) {
      snapshot[descriptorField(desc)] = { value: val, sourceLabel };
    }
  }

  const stepItems = extractMaterialItemsFromStep(step, sourceLabel);
  if (stepItems.length > 0) {
    if (!isCorrigendum && snapshot.items.length === 0) {
      snapshot.items = stepItems;
    } else {
      for (const item of stepItems) {
        const key = item.description.trim().toLowerCase();
        const matchIdx = key
          ? snapshot.items.findIndex((existing) => existing.description.trim().toLowerCase() === key)
          : -1;
        if (matchIdx >= 0) {
          snapshot.items[matchIdx] = {
            ...snapshot.items[matchIdx],
            description: item.description || snapshot.items[matchIdx].description,
            unit: item.unit || snapshot.items[matchIdx].unit,
            quantity: item.quantity !== null ? item.quantity : snapshot.items[matchIdx].quantity,
            sourceLabel,
          };
        } else {
          snapshot.items.push({
            ...item,
            sr_no: snapshot.items.length + 1,
            sourceLabel,
          });
        }
      }
    }
  }
}

function descriptorField(
  desc: CorrigendumParameterDescriptor,
): keyof Omit<CorrigendumBaselineSnapshot, 'items'> {
  return desc.fieldKey;
}

export function buildCorrigendumBaselineBeforeEntry(
  targetEntry: ProjectStep,
  allCorrigendumEntries: ReadonlyArray<ProjectStep>,
  pipelineSteps: ReadonlyArray<ProjectStep>,
  latestTenderStep: ProjectStep | null | undefined,
): CorrigendumBaselineSnapshot {
  const snapshot = emptyBaselineSnapshot();

  const baseTender = resolveBaseTenderStep(pipelineSteps, latestTenderStep, targetEntry);
  if (baseTender) {
    applyStepToBaselineSnapshot(snapshot, baseTender, false);
  }

  const chronologicalCorrs = sortCorrigendumsChronologically(allCorrigendumEntries);
  for (const corr of chronologicalCorrs) {
    if (
      isSameProjectStep(corr, targetEntry) ||
      (corr.id && targetEntry.id && corr.id === targetEntry.id)
    ) {
      break;
    }
    applyStepToBaselineSnapshot(snapshot, corr, true);
  }

  return snapshot;
}

function normalizeComparableText(val: string): string {
  return val.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function buildCorrigendumComparisonRowsForEntry(
  entry: ProjectStep,
  baseline: CorrigendumBaselineSnapshot,
): Array<Record<string, unknown>> {
  const rows: Array<Record<string, unknown>> = [];

  for (const desc of CORRIGENDUM_PARAMETER_DESCRIPTORS) {
    const corrVal = extractScalarFieldFromStep(entry, desc, true);
    if (!corrVal) continue;

    const prevSnap = baseline[desc.fieldKey];
    const prevVal = prevSnap.value;
    if (normalizeComparableText(corrVal) === normalizeComparableText(prevVal)) {
      continue;
    }

    rows.push({
      sr_no: desc.sr_no,
      as_per_tender_doc: prevVal,
      as_per_corrigendum: corrVal,
      [CORRIGENDUM_PARAM_LABEL_KEY]: desc.label,
      [CORRIGENDUM_BASELINE_SOURCE_KEY]: prevSnap.sourceLabel,
    });
  }

  const corrMaterialItems = extractMaterialItemsFromStep(entry, 'Corrigendum');
  if (corrMaterialItems.length > 0) {
    const docQtyRows: CorrigendumCardQuantityRow[] = [];
    const currQtyRows: CorrigendumCardQuantityRow[] = [];
    const usedBaselineIndexes = new Set<number>();

    corrMaterialItems.forEach((corrItem, idx) => {
      const srNo = corrItem.sr_no || idx + 1;
      const corrDesc = corrItem.description.trim();
      const corrKey = corrDesc.toLowerCase();

      let baseMatchIdx = -1;
      if (corrKey) {
        baseMatchIdx = baseline.items.findIndex(
          (b, bIdx) => !usedBaselineIndexes.has(bIdx) && b.description.trim().toLowerCase() === corrKey,
        );
      }
      if (baseMatchIdx < 0 && srNo > 0) {
        baseMatchIdx = baseline.items.findIndex(
          (b, bIdx) => !usedBaselineIndexes.has(bIdx) && b.sr_no === srNo,
        );
      }
      if (baseMatchIdx < 0 && idx < baseline.items.length && !usedBaselineIndexes.has(idx)) {
        baseMatchIdx = idx;
      }

      if (baseMatchIdx >= 0) {
        usedBaselineIndexes.add(baseMatchIdx);
        const baseItem = baseline.items[baseMatchIdx];
        const descChanged = baseItem.description.trim() !== corrDesc;
        const unitChanged = baseItem.unit.trim().toLowerCase() !== corrItem.unit.trim().toLowerCase();
        const qtyChanged = baseItem.quantity !== corrItem.quantity;
        const isModified = descChanged || unitChanged || qtyChanged;
        if (!isModified) return;

        docQtyRows.push({
          sr_no: srNo,
          description: baseItem.description || '—',
          unit: baseItem.unit,
          quantity: baseItem.quantity,
          isNew: false,
          isModified: false,
        });
        currQtyRows.push({
          sr_no: srNo,
          description: corrDesc || '—',
          unit: corrItem.unit,
          quantity: corrItem.quantity,
          isNew: false,
          isModified: true,
        });
      } else {
        docQtyRows.push({
          sr_no: srNo,
          description: '—',
          unit: '',
          quantity: null,
          isNew: true,
          isModified: false,
        });
        currQtyRows.push({
          sr_no: srNo,
          description: corrDesc || '—',
          unit: corrItem.unit,
          quantity: corrItem.quantity,
          isNew: true,
          isModified: true,
        });
      }
    });

    if (currQtyRows.length > 0) {
      const firstMatchedSource = baseline.items.find((_, i) => usedBaselineIndexes.has(i))?.sourceLabel || '';
      rows.push({
        sr_no: 3,
        as_per_tender_doc: 'QUANTITY: (TABLE)',
        as_per_corrigendum: 'QUANTITY: (TABLE)',
        [CORRIGENDUM_PARAM_LABEL_KEY]: CORRIGENDUM_ROW_LABELS[3],
        [CORRIGENDUM_BASELINE_SOURCE_KEY]: firstMatchedSource,
        [CORRIGENDUM_DOC_QTY_KEY]: docQtyRows,
        [CORRIGENDUM_CURR_QTY_KEY]: currQtyRows,
      });
    }
  }

  return rows.sort((a, b) => Number(a['sr_no']) - Number(b['sr_no']));
}

export function getFormDefinitionShortName(formCode: string | undefined): string {
  if (!formCode) return '';
  return TENDER_SHORT_LABELS[formCode] || getFormDefinition(formCode)?.name || '';
}
