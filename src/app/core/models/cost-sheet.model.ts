export interface CostSheetGlobalParams {
  eurToInr: number;
  insuranceFreightRate: number;
  defaultCustomsDutyRate: number;
  igstRate: number;
  transportationRate: number;
  financeChargesRate: number;
  marginRate: number;
  gstRate: number;
}

export interface CostSheetColumnTotals {
  totalPriceEur: number;
  insuranceFreightEur: number;
  landedCostEur: number;
  totalPriceInr: number;
  insuranceFreightInr: number;
  customsDutyInr: number;
  landedCostInr: number;
  transportationInr: number;
  financingChargesInr: number;
  totalCostInr: number;
  marginInr: number;
  sellingPriceExclGst: number;
  igstInr: number;
  lessIgstInr: number;
  sellingPriceInclGst: number;
}

export interface CostSheetOutputItem {
  quotationIndex?: string | null;
  quotationNumber?: string | null;
  itemDescription: string;
  itemCode: string;
  pricePerUnitEur: number;
  pricePerUnitInr?: number;
  quantity: number;
  totalPriceEur: number;
  totalPriceInr?: number;
  insuranceFreightEur: number;
  insuranceFreightInr?: number;
  landedCostEur: number;
  landedCostInr: number;
  customsDutyRate?: number | null;
  customsDutyInr: number;
  igstInr: number;
  transportationInr: number;
  financingChargesInr: number;
  totalCostInr: number;
  lessIgstInr: number;
  marginInr: number;
  sellingPriceExclGst: number;
  sellingPriceInclGst: number;
}

export interface CostSheetOutput {
  columnTotals: CostSheetColumnTotals;
  globalParams: CostSheetGlobalParams;
  items: CostSheetOutputItem[];
  grandTotalInclGst: number;
  totalGst: number;
  totalSellingPriceExclGst: number;
}

export interface CostSheetItemInput {
  sr_no?: number;
  description?: string;
  item_code?: string;
  price_per_unit_eur?: number;
  price_per_unit_inr?: number;
  quantity: number;
  total_price_eur?: number;
  total_price_inr?: number;
  customs_duty_rate?: number | null;
  customsDutyRate?: number | null;
  quotationNumber?: string | null;
  quotationIndex?: string | null;
}

export interface CostSheetPriceChange {
  id?: number;
  oldPriceEur?: number;
  newPriceEur?: number;
  supplierName?: string;
  changeReason?: string;
  changedBy?: number;
  createdAt?: string;
  isRateIncrease?: boolean;
}

export interface CostSheetItem extends CostSheetItemInput {
  id?: number;
  hasRateIncrease?: boolean;
  latestPriceChange?: CostSheetPriceChange | Record<string, unknown> | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface CostSheetCreateInput {
  project_id: number;
  title: string;
  globalParams: CostSheetGlobalParams;
  items: CostSheetItemInput[];
}

export interface CostSheetUpdateInput {
  project_id?: number;
  title?: string;
  globalParams?: CostSheetGlobalParams;
  items?: CostSheetItemInput[];
}

export interface CostSheet {
  id: number;
  project_id: number;
  product_id?: number;
  versionNumber?: number;
  title: string;
  project_title?: string;
  gstRate?: number;
  sellingPriceExclGst?: number;
  sellingPriceInclGst?: number;
  grandTotalInclGst?: number;
  totalSellingPriceExclGst?: number;
  totalGst?: number;
  globalParams?: CostSheetGlobalParams;
  output?: CostSheetOutput;
  status?: string;
  createdBy?: number;
  createdAt?: string;
  updatedAt?: string;
  totalItemCount?: number;
  cumulativeProjectCostInr?: number;
  totalPriceInr?: number;
  hasRateIncrease?: boolean;
  latestPriceChange?: CostSheetPriceChange | Record<string, unknown> | null;
  recentPriceChanges?: CostSheetPriceChange[];
  items: CostSheetItem[];
}
