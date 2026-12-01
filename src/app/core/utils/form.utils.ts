/**
 * Form and line-item table utility functions.
 */
import { parseLocalDate, parseLocalDateTime } from './date.utils';

/**
 * Extracts a canonical column value from a table row object.
 */
export function getTableRowCellValue(
  row: Record<string, unknown> | null | undefined,
  colKey: string,
): unknown {
  if (!row || typeof row !== 'object') return undefined;
  return row[colKey];
}

/**
 * Normalizes a single Cost Sheet line item by merging backend `output.items`
 * (camelCase calculated columns) with input `items` (snake_case model columns).
 */
export function normalizeCostSheetItemRow(
  outIt: Record<string, unknown>,
  match: Record<string, unknown> = {},
  idx = 0,
): Record<string, unknown> {
  return {
    ...match,
    ...outIt,
    sr_no: match['sr_no'] ?? outIt['sr_no'] ?? idx + 1,
    description:
      outIt['itemDescription'] ||
      outIt['description'] ||
      match['description'] ||
      match['itemDescription'] ||
      '',
    item_code:
      outIt['itemCode'] ||
      outIt['item_code'] ||
      match['item_code'] ||
      match['itemCode'] ||
      '',
    price_per_unit_eur:
      outIt['pricePerUnitEur'] ??
      outIt['price_per_unit_eur'] ??
      match['price_per_unit_eur'] ??
      match['pricePerUnitEur'],
    quantity: outIt['quantity'] ?? match['quantity'],
    total_price_eur:
      outIt['totalPriceEur'] ??
      outIt['total_price_eur'] ??
      match['total_price_eur'] ??
      match['totalPriceEur'],
    insurance_freight_eur:
      outIt['insuranceFreightEur'] ??
      outIt['insurance_freight_eur'] ??
      match['insurance_freight_eur'] ??
      match['insuranceFreightEur'],
    landed_cost_eur:
      outIt['landedCostEur'] ??
      outIt['landed_cost_eur'] ??
      match['landed_cost_eur'] ??
      match['landedCostEur'],
    landed_cost_inr:
      outIt['landedCostInr'] ??
      outIt['landed_cost_inr'] ??
      match['landed_cost_inr'] ??
      match['landedCostInr'],
    customs_duty_inr:
      outIt['customsDutyInr'] ??
      outIt['customs_duty_inr'] ??
      match['customs_duty_inr'] ??
      match['customsDutyInr'],
    igst_inr:
      outIt['igstInr'] ??
      outIt['igst_inr'] ??
      match['igst_inr'] ??
      match['igstInr'],
    transportation_inr:
      outIt['transportationInr'] ??
      outIt['transportation_inr'] ??
      match['transportation_inr'] ??
      match['transportationInr'],
    financing_charges_inr:
      outIt['financingChargesInr'] ??
      outIt['financing_charges_inr'] ??
      match['financing_charges_inr'] ??
      match['financingChargesInr'],
    total_cost_inr:
      outIt['totalCostInr'] ??
      outIt['total_cost_inr'] ??
      match['total_cost_inr'] ??
      match['totalCostInr'],
    less_igst_inr:
      outIt['lessIgstInr'] ??
      outIt['less_igst_inr'] ??
      match['less_igst_inr'] ??
      match['lessIgstInr'],
    margin_inr:
      outIt['marginInr'] ??
      outIt['margin_inr'] ??
      match['margin_inr'] ??
      match['marginInr'],
    selling_price_excl_gst:
      outIt['sellingPriceExclGst'] ??
      outIt['selling_price_excl_gst'] ??
      match['selling_price_excl_gst'] ??
      match['sellingPriceExclGst'],
    selling_price_incl_gst:
      outIt['sellingPriceInclGst'] ??
      outIt['selling_price_incl_gst'] ??
      match['selling_price_incl_gst'] ??
      match['sellingPriceInclGst'],
  };
}

/**
 * Merges Cost Sheet `output.items` and model `items` into canonical snake_case rows.
 */
export function mergeCostSheetItems(
  outputItems: Array<Record<string, unknown>> | null | undefined,
  modelItems: Array<Record<string, unknown>> | null | undefined,
): Array<Record<string, unknown>> {
  const outArr = Array.isArray(outputItems) ? outputItems : [];
  const modArr = Array.isArray(modelItems) ? modelItems : [];

  if (outArr.length > 0) {
    return outArr.map((outIt, idx) => {
      const match =
        modArr.find(
          (m) =>
            (m['itemCode'] && (m['itemCode'] === outIt['itemCode'] || m['itemCode'] === outIt['item_code'])) ||
            (m['item_code'] && (m['item_code'] === outIt['itemCode'] || m['item_code'] === outIt['item_code'])),
        ) ||
        modArr[idx] ||
        {};
      return normalizeCostSheetItemRow(outIt, match, idx);
    });
  }

  return modArr.map((m, idx) => normalizeCostSheetItemRow(m, m, idx));
}

/**
 * Checks if a dynamic form line-item table row is empty (i.e. contains no actual user input).
 * Ignores metadata/sequence keys like 'sr_no' or 'id'.
 */
export function isTableRowEmpty(row: Record<string, unknown> | null | undefined): boolean {
  if (!row || typeof row !== 'object') return true;

  for (const [key, value] of Object.entries(row)) {
    if (key === 'sr_no' || key === 'id' || key === '_id') continue;

    if (value !== null && value !== undefined) {
      if (typeof value === 'string' && value.trim() !== '') {
        return false;
      }
      if (typeof value === 'number' && !isNaN(value) && value !== 0) {
        return false;
      }
      if (typeof value === 'boolean') {
        return false;
      }
      if (Array.isArray(value) && value.length > 0) {
        return false;
      }
      if (value instanceof Date) {
        return false;
      }
    }
  }

  return true;
}

/**
 * Filters out empty table rows from line-item arrays and re-sequences sr_no.
 */
export function cleanTableItems(
  items: Array<Record<string, unknown>> | null | undefined,
): Array<Record<string, unknown>> {
  if (!Array.isArray(items)) return [];

  return items
    .filter((item) => !isTableRowEmpty(item))
    .map((item, index) => ({
      ...item,
      sr_no: index + 1,
    }));
}

/**
 * Canonical keys for GST rate percentages across FORM_CATALOG forms.
 */
export const GST_RATE_KEYS = ['gst_pct', 'gst_rate_pct'] as const;

/**
 * Extracts a numeric GST rate percentage (e.g. 18 for 18%) from an object (formData or step.data)
 * or checks matching fields in the form definition.
 */
export function extractGstRate(
  data: Record<string, unknown> | null | undefined,
  fields?: Array<{ key: string; label?: string }> | null,
): number | null {
  if (!data && !fields) return null;

  // 1. Check data keys directly
  if (data) {
    for (const key of GST_RATE_KEYS) {
      const val = data[key];
      if (val !== undefined && val !== null && val !== '') {
        const num = Number(val);
        if (!isNaN(num) && num >= 0) {
          return num;
        }
      }
    }

    // Check nested globalParams (e.g. in Cost Sheet)
    if (data['globalParams'] && typeof data['globalParams'] === 'object') {
      const gp = data['globalParams'] as Record<string, unknown>;
      const gpRate = Number(gp['gstRate'] ?? gp['igstRate']);
      if (!isNaN(gpRate) && gpRate >= 0) {
        return gpRate;
      }
    }
  }

  // 2. Check form definition fields
  if (fields && data) {
    for (const f of fields) {
      const k = f.key.toLowerCase();
      if (
        (k.includes('gst') || k.includes('tax')) &&
        (k.includes('rate') || k.includes('pct') || k.includes('%') || (f.label || '').includes('%'))
      ) {
        const val = data[f.key];
        if (val !== undefined && val !== null && val !== '') {
          const num = Number(val);
          if (!isNaN(num) && num >= 0) {
            return num;
          }
        }
      }
    }
  }

  return null;
}

/**
 * Checks whether GST is configured or present for a form definition and data.
 */
export function hasGstConfigured(
  fields?: Array<{ key: string; label?: string }> | null,
  data?: Record<string, unknown> | null,
): boolean {
  if (fields) {
    const hasField = fields.some((f) => {
      const k = f.key.toLowerCase();
      const l = (f.label || '').toLowerCase();
      return (
        (k.includes('gst') || k.includes('igst')) &&
        (k.includes('rate') || k.includes('pct') || l.includes('gst') || l.includes('igst'))
      );
    });
    if (hasField) return true;
  }
  if (data) {
    return (
      extractGstRate(data, fields) !== null ||
      data['gst_amount'] !== undefined ||
      data['total_gross_amount'] !== undefined
    );
  }
  return false;
}

export interface TableTotalsCalculation {
  total_net_amount: number;
  gst_rate: number;
  gst_amount: number;
  total_gross_amount: number;
  has_gst: boolean;
}

/**
 * Computes total_net_amount (excl. GST), gst_amount, and total_gross_amount (incl. GST).
 */
export function calculateTableTotalsWithGst(
  netTotal: number,
  gstRate: number | null | undefined,
  explicitGstAmount?: number | null,
): TableTotalsCalculation {
  const safeNet = Math.max(0, netTotal || 0);
  const rate = gstRate !== null && gstRate !== undefined ? Number(gstRate) : 0;
  let gstAmount = 0;

  if (
    explicitGstAmount !== undefined &&
    explicitGstAmount !== null &&
    !isNaN(Number(explicitGstAmount)) &&
    Number(explicitGstAmount) > 0
  ) {
    gstAmount = Number(explicitGstAmount);
  } else if (rate > 0) {
    gstAmount = Math.round(((safeNet * rate) / 100) * 100) / 100;
  }

  const grossTotal = Math.round((safeNet + gstAmount) * 100) / 100;
  const hasGst = rate > 0 || gstAmount > 0;

  return {
    total_net_amount: safeNet,
    gst_rate: rate,
    gst_amount: gstAmount,
    total_gross_amount: grossTotal,
    has_gst: hasGst,
  };
}

/**
 * Checks whether a given field key represents a customer field.
 */
export function isCustomerField(key?: string | null): boolean {
  if (!key) return false;
  const k = key.toLowerCase();
  return k === 'customer_name' || k === 'customer' || k === 'client_name';
}

/**
 * Checks whether a given field key represents a supplier field.
 */
export function isSupplierField(key?: string | null): boolean {
  if (!key) return false;
  const k = key.toLowerCase();
  return k === 'supplier_name' || k === 'supplier' || k === 'vendor_name';
}

/**
 * Checks whether a given field key represents a project title field.
 */
export function isProjectTitleField(key?: string | null): boolean {
  if (!key) return false;
  const k = key.toLowerCase();
  return k === 'project_title' || k === 'project_name';
}

/**
 * Map of opening/subsequent date field keys to their corresponding closing/preceding date field keys.
 */
export const CLOSING_OPENING_DATE_PAIRS: Record<string, string> = {
  opening_date_time: 'closing_date_time',
  opening_date: 'closing_date',
  pqb_opening_date_time: 'pqb_closing_date_time',
  pqb_opening_date: 'pqb_closing_date',
  eoi_opening_date_time: 'eoi_closing_date_time',
  eoi_opening_date: 'eoi_closing_date',
  bid_opening_date_time: 'bid_submission_due_date_time',
  bid_opening_date: 'bid_submission_due_date_time',
  valid_until: 'valid_from',
};

/**
 * Finds the corresponding closing/preceding date field key for a given opening/following field key.
 */
export function getClosingDateKeyForField(
  openingKey: string,
  availableKeys?: string[],
): string | null {
  if (!openingKey) return null;
  const direct = CLOSING_OPENING_DATE_PAIRS[openingKey];
  if (direct) {
    if (!availableKeys || availableKeys.includes(direct)) {
      return direct;
    }
  }

  if (!availableKeys || availableKeys.length === 0) return direct ?? null;

  const lower = openingKey.toLowerCase();
  if (lower.includes('opening')) {
    const prefix = lower.split('opening')[0];
    const match = availableKeys.find((k) => {
      const kl = k.toLowerCase();
      if (kl === openingKey) return false;
      if (prefix && kl.startsWith(prefix) && kl.includes('closing')) return true;
      if (kl.includes('closing')) return true;
      if (kl.includes('submission_due') || (kl.includes('bid_submission') && kl.includes('due'))) return true;
      return false;
    });
    if (match) return match;
  }

  return null;
}

/**
 * Finds the corresponding opening/following date field key for a given closing/preceding field key.
 */
export function getOpeningDateKeyForField(
  closingKey: string,
  availableKeys?: string[],
): string | null {
  if (!closingKey) return null;
  for (const [openKey, closeKey] of Object.entries(CLOSING_OPENING_DATE_PAIRS)) {
    if (closeKey === closingKey) {
      if (!availableKeys || availableKeys.includes(openKey)) {
        return openKey;
      }
    }
  }

  if (!availableKeys || availableKeys.length === 0) return null;

  const lower = closingKey.toLowerCase();
  if (lower.includes('closing') || lower.includes('submission_due') || lower.includes('submission')) {
    const prefix = lower.split(/closing|submission/)[0];
    const match = availableKeys.find((k) => {
      const kl = k.toLowerCase();
      if (kl === closingKey) return false;
      if (prefix && kl.startsWith(prefix) && kl.includes('opening')) return true;
      if (kl.includes('opening')) return true;
      return false;
    });
    if (match) return match;
  }

  return null;
}

/**
 * Converts a string, Date, or unknown value into a valid Date object.
 */
export function toValidDate(val: unknown): Date | null {
  if (!val) return null;
  if (val instanceof Date) {
    return isNaN(val.getTime()) ? null : val;
  }
  if (typeof val === 'string' && val.trim()) {
    return parseLocalDateTime(val) || parseLocalDate(val);
  }
  return null;
}

/**
 * Returns true if dateA is strictly before dateB.
 * If either field is date-only (not datetime), compares calendar days (ignoring hours/minutes).
 * If both are datetime, compares full millisecond timestamps.
 */
export function isDateBefore(
  dateA: Date,
  dateB: Date,
  isDateTimeA = false,
  isDateTimeB = false,
): boolean {
  if (!dateA || !dateB || isNaN(dateA.getTime()) || isNaN(dateB.getTime())) {
    return false;
  }
  if (isDateTimeA && isDateTimeB) {
    return dateA.getTime() < dateB.getTime();
  }
  const dayA = new Date(dateA.getFullYear(), dateA.getMonth(), dateA.getDate()).getTime();
  const dayB = new Date(dateB.getFullYear(), dateB.getMonth(), dateB.getDate()).getTime();
  return dayA < dayB;
}

export interface FormLikeGroup {
  get(key: string): {
    value: unknown;
    errors?: Record<string, unknown> | null;
    setErrors?(errors: Record<string, unknown> | null, opts?: { emitEvent?: boolean }): void;
    hasError?(errorCode: string): boolean;
  } | null;
  updateValueAndValidity?(opts?: { emitEvent?: boolean; onlySelf?: boolean }): void;
  controls?: Record<string, unknown>;
}

/**
 * Returns true if the form definition supports selectable currency (via a field
 * with `hasCurrencySelect` / `quotation_value` or `tableConfig.hasCurrencySelect`).
 */
export function supportsCurrencySelect(
  def:
    | {
        fields?: Array<{ key: string; hasCurrencySelect?: boolean }>;
        tableConfig?: { hasCurrencySelect?: boolean };
      }
    | null
    | undefined,
): boolean {
  if (!def) return false;
  return Boolean(
    def.tableConfig?.hasCurrencySelect ||
      def.fields?.some((f) => Boolean(f.hasCurrencySelect || f.key === 'quotation_value')),
  );
}

/**
 * Returns true when a table's auto-calculated total column is a non-currency quantity
 * (e.g. `total_weight` in kg) rather than a monetary currency amount.
 */
export function isNonCurrencyTableTotal(
  tableConfig?: { totalKey?: string; columns?: Array<{ key: string; type: string }> } | null,
): boolean {
  if (!tableConfig?.totalKey) return false;
  const totalCol = tableConfig.columns?.find((c) => c.key === tableConfig.totalKey);
  return Boolean(totalCol && totalCol.type !== 'currency');
}

/**
 * Computes `quantity * unitValue` rounded to 4 decimal places to avoid IEEE-754 float noise.
 */
export function calculateRowProduct(quantity: unknown, unitValue: unknown): number | null {
  if (quantity === null || quantity === undefined || quantity === '' || unitValue === null || unitValue === undefined || unitValue === '') {
    return null;
  }
  const q = Number(quantity);
  const u = Number(unitValue);
  if (Number.isNaN(q) || Number.isNaN(u) || q < 0 || u < 0) {
    return null;
  }
  return Number((q * u).toFixed(4));
}

/**
 * Validates date sequence between closing and opening dates across the form controls.
 * Sets `{ dateBeforeClosing: true }` error on the opening control if it is before the closing date.
 */
export function validateDateSequence(
  fg: FormLikeGroup,
  fieldDefs?: Array<{ key: string; type?: string; label?: string }>,
): void {
  if (!fg) return;
  const availableKeys = fieldDefs
    ? fieldDefs.map((f) => f.key)
    : (fg.controls ? Object.keys(fg.controls) : []);

  for (const openingKey of availableKeys) {
    const closingKey = getClosingDateKeyForField(openingKey, availableKeys);
    if (!closingKey) continue;

    const openingCtrl = fg.get(openingKey);
    const closingCtrl = fg.get(closingKey);
    if (!openingCtrl || !closingCtrl) continue;

    const openingVal = toValidDate(openingCtrl.value);
    const closingVal = toValidDate(closingCtrl.value);

    const openingDef = fieldDefs?.find((f) => f.key === openingKey);
    const closingDef = fieldDefs?.find((f) => f.key === closingKey);
    const isOpeningDateTime = openingDef?.type === 'datetime';
    const isClosingDateTime = closingDef?.type === 'datetime';

    if (openingVal && closingVal && isDateBefore(openingVal, closingVal, isOpeningDateTime, isClosingDateTime)) {
      const existingErrors = openingCtrl.errors || {};
      if (!existingErrors['dateBeforeClosing']) {
        openingCtrl.setErrors?.({ ...existingErrors, dateBeforeClosing: true }, { emitEvent: false });
        fg.updateValueAndValidity?.({ emitEvent: false, onlySelf: true });
      }
    } else if (openingCtrl.hasError?.('dateBeforeClosing')) {
      const errors = { ...(openingCtrl.errors || {}) };
      delete errors['dateBeforeClosing'];
      openingCtrl.setErrors?.(Object.keys(errors).length ? errors : null, { emitEvent: false });
      fg.updateValueAndValidity?.({ emitEvent: false, onlySelf: true });
    }
  }
}



