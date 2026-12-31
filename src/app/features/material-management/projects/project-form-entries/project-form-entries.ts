import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { HttpResponse } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { catchError, finalize, forkJoin, Observable, of } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { TooltipModule } from 'primeng/tooltip';
import { DialogModule } from 'primeng/dialog';
import { MessageService } from 'primeng/api';

import { Project } from '../../../../core/models/project.model';
import { Customer } from '../../../../core/models/customer.model';
import { Supplier } from '../../../../core/models/supplier.model';
import { ProjectStep, ProjectStepRemark, StepStatus } from '../../../../core/models/project-step.model';
import { FormDefinition, FormFieldDefinition, FormTableColumn, FORM_CATALOG, getFormDefinition, LEGACY_STEP_TO_FORM_CODE, resolveStepFormCode } from '../../../../core/constants/form-catalog';
import {
  getCurrencySymbol,
  getQuotationCurrencySymbol,
  parseCurrencyAmount,
} from '../../../../core/constants/dropdown-options.constant';
import { ProjectService } from '../../../../core/services/project';
import { CustomerService } from '../../../../core/services/customer';
import { SupplierService } from '../../../../core/services/supplier';
import { FormApiService } from '../../../../core/services/form-api';
import { ProjectStepService } from '../../../../core/services/project-step';
import { CostSheetService } from '../../../../core/services/cost-sheet';
import { formatDisplayDate } from '../../../../core/utils/date.utils';
import { calculateValidityExpiry } from '../../../../core/utils/validity.utils';
import {
  calculateRowProduct,
  calculateTableTotalsWithGst,
  extractGstRate,
  extractStepCurrencyCode,
  getTableRowCellValue,
  hasGstConfigured,
  isNonCurrencyTableTotal,
  isTableRowEmpty,
  resolveDynamicFieldLabel,
} from '../../../../core/utils/form.utils';
import {
  CostSheetColumnTotals,
  CostSheetGlobalParams,
} from '../../../../core/models/cost-sheet.model';
import { createStepRemarkItem, parseStepRemarks, serializeStepRemarks } from '../../../../core/utils/remark.utils';
import {
  getStepTrackKey,
  hasPersistedStepId,
  isSameProjectStep,
  removeStepFromList,
  resolveStepEntityId,
} from '../../../../core/utils/project-step.utils';
import { StepRemarkItem } from '../../../../core/models/step-remark.model';
import { StepFormDialog } from '../project-timeline/step-form-dialog/step-form-dialog';
import { StepRemarksComponent } from '../../../../shared/components/step-remarks/step-remarks';
import { DocumentPreviewController } from '../../../../shared/components/document-preview-dialog/document-preview.controller';
import { HorizontalScrollClassDirective } from '../../../../shared/directives/horizontal-scroll-class.directive';
import { AttachmentItem } from '../../../../core/models/attachment.model';
import { AttachmentService, normalizeAttachmentItem } from '../../../../core/services/attachment';
import {
  buildCorrigendumBaselineBeforeEntry,
  buildCorrigendumComparisonRowsForEntry,
  CORRIGENDUM_BASELINE_SOURCE_KEY,
  CORRIGENDUM_CURR_QTY_KEY,
  CORRIGENDUM_DOC_QTY_KEY,
  CORRIGENDUM_PARAM_LABEL_KEY,
  CORRIGENDUM_ROW_LABELS,
  CORRIGENDUM_SOURCE_FORM_CODES,
  CorrigendumCardQuantityRow,
  resolveBaseTenderStep,
  stripCorrigendumRowPrefix,
} from './corrigendum-comparison.utils';

const FROZEN_TABLE_COLUMN_KEYS = new Set([
  'sr_no',
  'description',
  'itemDescription',
  'item_code',
  'itemCode',
]);

export interface EntryDisplayField {
  key: string;
  label: string;
  value: string;
  type: string;
  colSpan: number;
  icon: string;
  currencySymbol?: string;
  isLongText: boolean;
  isHighlight?: boolean;
  isPill?: boolean;
  isTitle?: boolean;
  isClause?: boolean;
  isCode?: boolean;
  isDate?: boolean;
}

export type { CorrigendumCardQuantityRow };

export type { CostSheetColumnTotals, CostSheetGlobalParams };

export interface CostSheetBreakdownPct {
  basePct: number;
  overheadsPct: number;
  marginPct: number;
  taxPct: number;
}

export interface CostSheetParamRow {
  srNo: number;
  parameter: string;
  description: string;
  icon: string;
  rateDisplay: string;
  stage: string;
  amountInr: number;
  isHighlight?: boolean;
}

/**
 * Canonical column definitions for Cost Sheet calculated breakdown (`output.items`).
 * Keys match the backend `CostSheetOutputItem` camelCase contract directly with no key translation.
 */
const CORRIGENDUM_EXTRA_DISPLAY_FIELDS: FormFieldDefinition[] = [
  { key: 'closing_date_time', label: 'Closing Date & Time', type: 'datetime', colSpan: 2 },
  { key: 'opening_date_time', label: 'Opening Date & Time', type: 'datetime', colSpan: 2 },
  { key: 'payment_terms', label: 'Payment Terms', type: 'text', colSpan: 1 },
  { key: 'emd', label: 'Earnest Money Deposit (EMD)', type: 'text', colSpan: 1 },
  { key: 'delivery_schedule', label: 'Delivery Schedule', type: 'text', colSpan: 1 },
  { key: 'tender_fee', label: 'Tender Fee', type: 'text', colSpan: 1 },
  { key: 'technical_specifications', label: 'Technical Specification', type: 'textarea', colSpan: 4 },
];

export const COST_SHEET_CARD_COLUMNS: FormTableColumn[] = [
  { key: 'sr_no', label: 'SR. NO.', type: 'number', width: '70px' },
  { key: 'itemDescription', label: 'DESCRIPTION', type: 'text', width: '240px' },
  { key: 'itemCode', label: 'ITEM CODE', type: 'text', width: '130px' },
  { key: 'pricePerUnitEur', label: 'PRICE PER UNIT [EUR]', type: 'currency', width: '160px' },
  { key: 'quantity', label: 'QUANTITY', type: 'number', width: '95px' },
  { key: 'totalPriceEur', label: 'TOTAL PRICE [EUR]', type: 'currency', width: '150px' },
  { key: 'insuranceFreightEur', label: 'INSURANCE & FREIGHT [EUR]', type: 'currency', width: '175px' },
  { key: 'landedCostEur', label: 'LANDED COST [EUR]', type: 'currency', width: '160px' },
  { key: 'landedCostInr', label: 'LANDED COST [INR]', type: 'currency', width: '160px' },
  { key: 'customsDutyRate', label: 'CUSTOM DUTY %', type: 'number', width: '125px' },
  { key: 'customsDutyInr', label: 'CUSTOMS & DUTY', type: 'currency', width: '150px' },
  { key: 'igstInr', label: 'IGST', type: 'currency', width: '130px' },
  { key: 'transportationInr', label: 'TRANSPORTATION', type: 'currency', width: '150px' },
  { key: 'financingChargesInr', label: 'FINANCING CHARGES', type: 'currency', width: '165px' },
  { key: 'totalCostInr', label: 'TOTAL COST', type: 'currency', width: '150px' },
  { key: 'lessIgstInr', label: 'COST WITHOUT IGST', type: 'currency', width: '165px' },
  { key: 'marginInr', label: 'MARGIN', type: 'currency', width: '140px' },
  { key: 'sellingPriceExclGst', label: 'SELLING PRICE (WITHOUT GST)', type: 'currency', width: '190px' },
  { key: 'sellingPriceInclGst', label: 'SELLING PRICE (WITH GST)', type: 'currency', width: '190px' },
];

export interface CostSheetMatrixRow {
  label: string;
  description: string;
  eurValue: number | null;
  ratePct: number | null;
  inrValue: number;
  highlight?: boolean;
  isTotal?: boolean;
  category: 'base' | 'customs' | 'logistics' | 'margin' | 'grand';
}

export interface CostSheetViewData {
  id: number | string;
  title: string;
  status: string;
  versionNumber: number;
  hasRateIncrease: boolean;
  createdAt?: string;
  updatedAt?: string;
  globalParams: CostSheetGlobalParams;
  columnTotals: CostSheetColumnTotals;
  grandTotalInclGst: number;
  totalSellingPriceExclGst: number;
  totalGst: number;
  totalPriceInr: number;
  totalCostInr: number;
  marginInr: number;
  items: Array<Record<string, unknown>>;
  remarks: StepRemarkItem[];
  breakdownPct: CostSheetBreakdownPct;
}

@Component({
  selector: 'app-project-form-entries',
  imports: [
    CommonModule,
    ButtonModule,
    TableModule,
    TooltipModule,
    DialogModule,
    StepFormDialog,
    StepRemarksComponent,
    HorizontalScrollClassDirective,
  ],
  templateUrl: './project-form-entries.html',
  styleUrl: './project-form-entries.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectFormEntries implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly projectService = inject(ProjectService);
  private readonly customerService = inject(CustomerService);
  private readonly supplierService = inject(SupplierService);
  private readonly formApiService = inject(FormApiService);
  private readonly projectStepService = inject(ProjectStepService, { optional: true });
  private readonly costSheetService = inject(CostSheetService);
  private readonly attachmentService = inject(AttachmentService, { optional: true });
  private readonly messageService = inject(MessageService);
  private readonly destroyRef = inject(DestroyRef);

  private safeUntilDestroyed<T>() {
    return this.destroyRef
      ? takeUntilDestroyed<T>(this.destroyRef)
      : (source: Observable<T>) => source;
  }

  // ── Route & Entity Signals ──────────────────────────────────────────
  readonly projectId = signal<number | null>(null);
  readonly formCode = signal<string>('');
  readonly project = signal<Project | null>(null);
  readonly customer = signal<Customer | null>(null);
  readonly supplier = signal<Supplier | null>(null);
  readonly allSteps = signal<ProjectStep[]>([]);
  readonly pipelineSteps = signal<ProjectStep[]>([]);
  readonly baselineTenderStep = signal<ProjectStep | null>(null);
  readonly dialogExistingSteps = computed<ProjectStep[]>(() => {
    const pipeline = this.pipelineSteps();
    return pipeline.length > 0 ? pipeline : this.allSteps();
  });
  readonly loading = signal<boolean>(true);
  readonly error = signal<string | null>(null);

  // ── Filter & Search Signals ─────────────────────────────────────────
  readonly searchQuery = signal<string>('');

  // ── Dialog Signals ──────────────────────────────────────────────────
  readonly dialogVisible = signal<boolean>(false);
  readonly selectedStepForDialog = signal<ProjectStep | null>(null);

  // ── Delete Confirmation Signals ─────────────────────────────────────
  readonly deleteConfirmVisible = signal<boolean>(false);
  readonly stepToDelete = signal<ProjectStep | null>(null);
  readonly deleting = signal<boolean>(false);

  // ── Export Signals ──────────────────────────────────────────────────
  readonly exportingCostSheetId = signal<number | null>(null);

  // ── Quick Remark & Collapsible State ──────────────────────────────
  readonly quickRemarkPending = signal<boolean>(false);
  readonly openRemarksEntryIds = signal<Set<string | number>>(new Set());
  readonly trackStep = getStepTrackKey;

  // ── Document Preview & Download Controller ──────────────────────────
  readonly previewCtrl = new DocumentPreviewController(
    () => this.attachmentService,
    () => this.messageService,
    this.destroyRef,
  );

  isRemarksOpen(entryKey: string | number): boolean {
    return this.openRemarksEntryIds().has(entryKey);
  }

  toggleRemarks(entryKey: string | number): void {
    this.openRemarksEntryIds.update((set) => {
      const next = new Set(set);
      if (next.has(entryKey)) {
        next.delete(entryKey);
      } else {
        next.add(entryKey);
      }
      return next;
    });
  }

  // ── Computed Properties ─────────────────────────────────────────────
  readonly formDefinition = computed<FormDefinition | null>(() => {
    const raw = this.formCode();
    if (!raw) return null;

    const num = Number(raw);
    if (!isNaN(num) && num > 0) {
      return getFormDefinition(num) || null;
    }

    if (raw.toLowerCase().includes('quer')) {
      return getFormDefinition('FORM_08_CUSTOMER_QUERY') || null;
    }

    return (
      getFormDefinition(raw) ||
      FORM_CATALOG.find(
        (f) =>
          f.formCode.toLowerCase() === raw.toLowerCase() ||
          f.name.toLowerCase() === raw.toLowerCase(),
      ) ||
      null
    );
  });

  readonly projectIdNumber = computed(() => this.projectId() || 0);

  readonly isCostSheet = computed(() => this.formDefinition()?.formCode === 'FORM_10_COST_SHEET');

  readonly formStepNumber = computed(() => {
    const def = this.formDefinition();
    if (!def) return '—';
    return ('0' + def.id).slice(-2);
  });

  readonly formCategory = computed(() => {
    return this.formDefinition()?.category || 'Project Pipeline';
  });

  readonly tableColumns = computed<FormTableColumn[]>(() => {
    const def = this.formDefinition();
    if (def?.tableConfig?.columns && def.tableConfig.columns.length > 0) {
      return def.tableConfig.columns;
    }
    return [
      { key: 'sr_no', label: '#', type: 'number', width: '50px' },
      { key: 'description', label: 'Description / Details', type: 'text' },
      { key: 'unit', label: 'Unit', type: 'text', width: '100px' },
      { key: 'quantity', label: 'Quantity', type: 'number', width: '110px' },
      { key: 'total_amount', label: 'Total (₹)', type: 'currency', width: '130px' },
    ];
  });

  readonly projectCode = computed(() => {
    return (
      this.project()?.project_code ||
      (this.projectId() ? `PRJ-${this.projectId()}` : 'PRJ')
    );
  });

  readonly entries = computed<ProjectStep[]>(() => {
    const def = this.formDefinition();
    const rawCode = (this.formCode() || '').toLowerCase();
    const steps = this.allSteps();

    const matched = !def
      ? steps.filter((s) => (s.form_code || '').toLowerCase() === rawCode)
      : (() => {
          const defCode = def.formCode.toLowerCase();
          const defName = def.name.toLowerCase();

          return steps.filter((s) => {
            const sCode = (s.form_code || '').toLowerCase();
            const sName = (s.step_name || '').toLowerCase();

            // If step has an explicit form_code that doesn't match defCode, don't include it
            if (sCode && sCode !== defCode && sCode !== rawCode) {
              return false;
            }

            const legacyCode = ((s.step_number && LEGACY_STEP_TO_FORM_CODE[s.step_number]) || '').toLowerCase();

            return (
              sCode === defCode ||
              sCode === rawCode ||
              legacyCode === defCode ||
              s.step_number === def.id ||
              sName === defName ||
              (defName.length > 5 && sName.includes(defName)) ||
              (sName.length > 3 && defName.includes(sName))
            );
          });
        })();

    return this.sortEntriesNewestFirst(matched);
  });

  private getEntryCreatedTimestamp(entry: ProjectStep): number {
    const data = this.getNormalizedEntryData(entry);
    const entryRec = entry as unknown as Record<string, unknown>;
    const raw =
      entry.created_at ||
      (data?.['created_at'] as string | undefined) ||
      (data?.['createdAt'] as string | undefined) ||
      (entryRec['createdAt'] as string | undefined);
    if (raw) {
      const ts = new Date(raw).getTime();
      if (!isNaN(ts) && ts > 0) return ts;
    }
    return 0;
  }

  sortEntriesNewestFirst(list: ProjectStep[]): ProjectStep[] {
    return list
      .map((entry, originalIndex) => ({ entry, originalIndex }))
      .sort((a, b) => {
        const tsA = this.getEntryCreatedTimestamp(a.entry);
        const tsB = this.getEntryCreatedTimestamp(b.entry);
        if (tsA > 0 && tsB > 0 && tsA !== tsB) {
          return tsB - tsA;
        }
        const idA = typeof a.entry.id === 'number' && a.entry.id > 0 ? a.entry.id : 0;
        const idB = typeof b.entry.id === 'number' && b.entry.id > 0 ? b.entry.id : 0;
        if (idA > 0 && idB > 0 && idA !== idB) {
          return idB - idA;
        }
        return a.originalIndex - b.originalIndex;
      })
      .map(({ entry }) => entry);
  }

  getEntryNumber(entry: ProjectStep, fallbackIdx = 0): number {
    const list = typeof this.entries === 'function' ? this.entries() : [];
    if (!list.length) return fallbackIdx + 1;
    const exactIdx = list.indexOf(entry);
    if (exactIdx >= 0) return list.length - exactIdx;
    if (entry?.id) {
      const idIdx = list.findIndex((e) => e.id === entry.id);
      if (idIdx >= 0) return list.length - idIdx;
    }
    return Math.max(1, list.length - fallbackIdx);
  }

  readonly filteredEntries = computed<ProjectStep[]>(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const list = this.entries();
    if (!q) return list;

    return list.filter((item) => {
      const matchId = String(item.id || item.step_number).includes(q);
      const matchName = (item.step_name || '').toLowerCase().includes(q);
      const matchStatus = (item.status || '').toLowerCase().includes(q);

      let matchData = false;
      if (item.data && typeof item.data === 'object') {
        const strValues = Object.values(item.data).join(' ').toLowerCase();
        matchData = strValues.includes(q);
      }

      let matchRemarks = false;
      const remarks = this.getEntryRemarks(item);
      matchRemarks = remarks.some((r) => r.text.toLowerCase().includes(q));

      return matchId || matchName || matchStatus || matchData || matchRemarks;
    });
  });

  readonly totalEntriesCount = computed(() => this.entries().length);

  readonly inProgressCount = computed(
    () => this.entries().filter((e) => e.status === 'in_progress').length,
  );

  readonly completedCount = computed(
    () => this.entries().filter((e) => e.status === 'completed').length,
  );

  readonly totalAttachmentsCount = computed(() =>
    this.entries().reduce((sum, e) => sum + this.getEntryAttachments(e).length, 0),
  );

  readonly totalRemarksCount = computed(() =>
    this.entries().reduce((sum, e) => sum + this.getEntryRemarks(e).length, 0),
  );

  ngOnInit(): void {
    // Reactively respond to route parameter changes (e.g., switching steps without full reload)
    this.route.paramMap
      .pipe(this.safeUntilDestroyed())
      .subscribe((params) => {
        const pParam = params.get('projectId');
        const fParam =
          params.get('formCode') ||
          params.get('stepNumber') ||
          (this.route.snapshot.data ? this.route.snapshot.data['formCode'] : '');

        const pId = Number(pParam);
        if (!pId || isNaN(pId)) {
          this.error.set('Invalid or missing project identifier.');
          this.loading.set(false);
          return;
        }

        const prevId = this.projectId();
        const prevCode = this.formCode();
        this.projectId.set(pId);
        this.formCode.set(fParam || '');

        if (prevId !== pId || prevCode !== (fParam || '') || this.allSteps().length === 0) {
          this.loadAllData(pId);
        }
      });
  }

  loadAllData(projectId: number): void {
    this.loading.set(true);
    this.error.set(null);

    const def = this.formDefinition();
    if (!def) {
      this.loading.set(false);
      this.error.set('Form definition not found in catalog.');
      return;
    }

    const entries$ = this.formApiService.getEntries(def, projectId).pipe(
      catchError(() => of([])),
    );
    const pipelineSteps$ =
      this.projectStepService && typeof this.projectStepService.getSteps === 'function'
        ? this.projectStepService.getSteps(projectId).pipe(catchError(() => of([] as ProjectStep[])))
        : of([] as ProjectStep[]);
    const latestTender$ =
      def.formCode === 'FORM_03_CORRIGENDUM' &&
      typeof this.formApiService.getLatestTenderForCorrigendum === 'function'
        ? this.formApiService.getLatestTenderForCorrigendum(projectId).pipe(catchError(() => of(null)))
        : of(null);

    // Load project metadata, form entries, and project pipeline steps in parallel without waterfalls
    forkJoin({
      project: this.projectService.getProjectById(projectId).pipe(catchError(() => of(null))),
      steps: entries$,
      pipelineSteps: pipelineSteps$,
      latestTender: latestTender$,
    })
      .pipe(
        this.safeUntilDestroyed(),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: ({ project, steps, pipelineSteps, latestTender }) => {
          if (project) {
            this.project.set(project);
            this.loadCustomerAndSupplier(project);
          } else {
            this.error.set('Could not load project context.');
          }
          this.allSteps.set(steps || []);
          this.pipelineSteps?.set?.(pipelineSteps || []);
          this.baselineTenderStep?.set?.(latestTender ?? null);

          if (def.formCode === 'FORM_03_CORRIGENDUM' && !latestTender) {
            this.resolveCorrigendumBaselineFallback(projectId, pipelineSteps || []);
          }
        },
        error: () => {
          this.error.set('Could not load form entries for this project.');
        },
      });
  }

  private resolveCorrigendumBaselineFallback(projectId: number, pipelineSteps: ProjectStep[]): void {
    if (typeof this.formApiService?.getLatestEntry !== 'function') return;
    const candidate =
      resolveBaseTenderStep(pipelineSteps, null) ||
      [...pipelineSteps]
        .reverse()
        .find((s) => {
          const code = resolveStepFormCode(s);
          return Boolean(code && CORRIGENDUM_SOURCE_FORM_CODES.has(code));
        });
    const code = candidate ? resolveStepFormCode(candidate) : undefined;
    const tenderDef = code ? getFormDefinition(code) : undefined;
    if (!tenderDef?.apiEndpoint) return;

    this.formApiService
      .getLatestEntry(tenderDef, projectId)
      .pipe(
        this.safeUntilDestroyed(),
        catchError(() => of(null)),
      )
      .subscribe((step) => {
        if (step) {
          this.baselineTenderStep?.set?.(step);
        }
      });
  }

  private loadCustomerAndSupplier(p: Project): void {
    if (p.customer_id) {
      this.customerService
        .getCustomerById(p.customer_id)
        .pipe(
          this.safeUntilDestroyed(),
          catchError(() => of(null)),
        )
        .subscribe((cust) => this.customer.set(cust));
    }
    if (p.supplier_id) {
      this.supplierService
        .getSupplierById(p.supplier_id)
        .pipe(
          this.safeUntilDestroyed(),
          catchError(() => of(null)),
        )
        .subscribe((supp) => this.supplier.set(supp));
    }
  }

  goBackToProjects(): void {
    this.router.navigate(['/projects']);
  }

  private resolveCostSheetId(entry: ProjectStep): number | null {
    const entityId = resolveStepEntityId(entry);
    if (entityId !== null && entityId > 0) {
      return entityId;
    }
    const rawId = Number(entry.id);
    if (!Number.isNaN(rawId) && rawId > 0) {
      return rawId;
    }
    const dataId = Number((entry.data as Record<string, unknown> | undefined)?.['id']);
    return !Number.isNaN(dataId) && dataId > 0 ? dataId : null;
  }

  isExportingCostSheet(entry: ProjectStep): boolean {
    const id = this.resolveCostSheetId(entry);
    return id !== null && this.exportingCostSheetId() === id;
  }

  exportCostSheet(entry: ProjectStep, event?: Event): void {
    event?.stopPropagation();
    const costSheetId = this.resolveCostSheetId(entry);
    if (!costSheetId) {
      this.messageService.add({
        severity: 'error',
        summary: 'Export Failed',
        detail: 'Unable to determine the cost sheet ID for export.',
      });
      return;
    }
    if (this.exportingCostSheetId() === costSheetId) {
      return;
    }

    this.exportingCostSheetId.set(costSheetId);
    this.costSheetService
      .export(costSheetId)
      .pipe(
        this.safeUntilDestroyed(),
        finalize(() => this.exportingCostSheetId.set(null)),
      )
      .subscribe({
        next: (response) => {
          const blob = response.body;
          if (!blob) {
            this.messageService.add({
              severity: 'error',
              summary: 'Export Failed',
              detail: 'Received an empty export file from the server.',
            });
            return;
          }

          const filename = this.resolveCostSheetExportFilename(response, blob, costSheetId);
          this.triggerFileDownload(blob, filename);
          this.messageService.add({
            severity: 'success',
            summary: 'Export Complete',
            detail: `Cost sheet exported as ${filename}.`,
          });
        },
        error: (err: unknown) => {
          console.error('Failed to export cost sheet', err);
          this.messageService.add({
            severity: 'error',
            summary: 'Export Failed',
            detail: 'Failed to export cost sheet. Please try again.',
          });
        },
      });
  }

  private resolveCostSheetExportFilename(
    response: HttpResponse<Blob>,
    blob: Blob,
    costSheetId: number,
  ): string {
    const disposition =
      response.headers?.get('Content-Disposition') ||
      response.headers?.get('content-disposition');
    if (disposition) {
      const utf8Match = /filename\*=UTF-8''([^;\n]+)/i.exec(disposition);
      if (utf8Match?.[1]) {
        try {
          return decodeURIComponent(utf8Match[1].trim().replace(/^["']|["']$/g, ''));
        } catch {
          return utf8Match[1].trim().replace(/^["']|["']$/g, '');
        }
      }

      const asciiMatch = /filename="?([^";\n]+)"?/i.exec(disposition);
      if (asciiMatch?.[1]?.trim()) {
        return asciiMatch[1].trim();
      }
    }

    const mimeType = (blob.type || '').toLowerCase();
    const ext = mimeType.includes('csv')
      ? 'csv'
      : mimeType.includes('pdf')
        ? 'pdf'
        : mimeType.includes('json')
          ? 'json'
          : mimeType.includes('ms-excel')
            ? 'xls'
            : 'xlsx';
    return `cost_sheet_${costSheetId}.${ext}`;
  }

  private triggerFileDownload(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  goBackToTimeline(): void {
    const pId = this.projectId();
    if (pId) {
      this.router.navigate(['/projects', pId, 'steps']);
    } else {
      this.router.navigate(['/projects']);
    }
  }

  // ── Search & Filter ─────────────────────────────────────────────────
  onSearchInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.searchQuery.set(target.value);
  }

  clearSearch(): void {
    this.searchQuery.set('');
  }

  // ── Dialog Handlers (Add / Edit) ────────────────────────────────────
  openCreateDialog(): void {
    this.selectedStepForDialog.set(null);
    this.dialogVisible.set(true);
  }

  openEditDialog(entry: ProjectStep): void {
    this.selectedStepForDialog.set(entry);
    this.dialogVisible.set(true);
  }

  onStepSaved(savedStep: ProjectStep, targetEntry?: ProjectStep): void {
    const pId = this.projectId();
    const def = this.formDefinition();
    const editingStep =
      targetEntry ??
      (typeof this.selectedStepForDialog === 'function' ? this.selectedStepForDialog() : null);
    const stepWithMeta: ProjectStep = {
      ...savedStep,
      form_code: savedStep.form_code || def?.formCode,
      step_name: savedStep.step_name || def?.name || 'Step Details',
      category: savedStep.category || def?.category,
    };

    this.allSteps.update((current) => {
      const idx = editingStep
        ? current.findIndex(
            (s) =>
              isSameProjectStep(s, editingStep) ||
              (hasPersistedStepId(stepWithMeta) && hasPersistedStepId(s) && s.id === stepWithMeta.id),
          )
        : hasPersistedStepId(stepWithMeta)
          ? current.findIndex((s) => hasPersistedStepId(s) && s.id === stepWithMeta.id)
          : -1;
      if (idx >= 0) {
        const copy = [...current];
        copy[idx] = stepWithMeta;
        return copy;
      }
      return [stepWithMeta, ...current];
    });

    if (pId && this.projectStepService && typeof this.projectStepService.getSteps === 'function') {
      this.projectStepService
        .getSteps(pId)
        .pipe(
          this.safeUntilDestroyed(),
          catchError(() => of(null)),
        )
        .subscribe((steps) => {
          if (steps) {
            this.pipelineSteps?.set?.(steps);
          }
        });
    }

    if (!targetEntry) {
      this.messageService.add({
        severity: 'success',
        summary: 'Entry Saved',
        detail: `Successfully saved ${stepWithMeta.step_name || 'entry'}.`,
      });
      this.selectedStepForDialog?.set?.(null);
      this.dialogVisible.set(false);
    }
  }

  onStepDeleted(stepId: number): void {
    const editingStep =
      typeof this.selectedStepForDialog === 'function' ? this.selectedStepForDialog() : null;
    this.allSteps.update((current) =>
      removeStepFromList(current, stepId, { editingStep }),
    );
    this.clearDeletedEntryUiState(editingStep, stepId);
    this.dialogVisible.set(false);
  }

  // ── Delete Confirmation Handlers ────────────────────────────────────
  confirmDeleteEntry(entry: ProjectStep, event?: Event): void {
    if (event) event.stopPropagation();
    this.stepToDelete.set(entry);
    this.deleteConfirmVisible.set(true);
  }

  cancelDelete(): void {
    this.deleteConfirmVisible.set(false);
    this.stepToDelete.set(null);
  }

  executeDelete(): void {
    if (typeof this.deleting === 'function' && this.deleting()) return;

    const step = this.stepToDelete();
    const pId = this.projectId();
    if (!step || !pId) {
      this.cancelDelete();
      return;
    }

    const stepId = resolveStepEntityId(step);
    const def = this.formDefinition();

    // Unsaved local-only entries (no persisted ID or positive step_number) can be removed directly.
    if (stepId === null) {
      this.allSteps.update((current) => removeStepFromList(current, step));
      this.clearDeletedEntryUiState(step, null);
      this.cancelDelete();
      this.notifyDeleteSuccess();
      return;
    }

    if (!def) {
      this.cancelDelete();
      this.notifyDeleteError();
      return;
    }

    this.deleting.set(true);

    this.formApiService
      .deleteEntry(def, pId, stepId)
      .pipe(
        this.safeUntilDestroyed(),
        finalize(() => {
          this.deleting.set(false);
          this.cancelDelete();
        }),
      )
      .subscribe({
        next: (deleted) => {
          if (deleted === false) {
            this.notifyDeleteError();
            return;
          }
          this.allSteps.update((current) => removeStepFromList(current, step));
          this.clearDeletedEntryUiState(step, stepId);
          this.notifyDeleteSuccess();
        },
        error: () => {
          this.notifyDeleteError();
        },
      });
  }

  private clearDeletedEntryUiState(deletedStep: ProjectStep | null, stepId: number | null): void {
    const editingStep =
      typeof this.selectedStepForDialog === 'function' ? this.selectedStepForDialog() : null;
    if (
      editingStep &&
      ((deletedStep && isSameProjectStep(editingStep, deletedStep)) ||
        (stepId !== null && hasPersistedStepId(editingStep) && editingStep.id === stepId))
    ) {
      this.selectedStepForDialog?.set?.(null);
    }

    const entryKey = deletedStep ? (deletedStep.id ?? deletedStep.step_number) : stepId;
    if (entryKey != null && typeof this.openRemarksEntryIds?.update === 'function') {
      this.openRemarksEntryIds.update((set) => {
        if (!set.has(entryKey)) return set;
        const next = new Set(set);
        next.delete(entryKey);
        return next;
      });
    }
  }

  private notifyDeleteSuccess(): void {
    this.messageService.add({
      severity: 'success',
      summary: 'Entry Deleted',
      detail: 'Entry has been successfully removed.',
      life: 3000,
    });
  }

  private notifyDeleteError(): void {
    this.messageService.add({
      severity: 'error',
      summary: 'Delete Failed',
      detail: 'Could not delete entry. Please try again.',
    });
  }

  // ── Quick Remark Support ────────────────────────────────────
  onQuickAddRemark(entry: ProjectStep, text: string): void {
    const trimmed = text.trim();
    if (!trimmed || this.quickRemarkPending()) return;

    this.quickRemarkPending.set(true);
    const newRemark = createStepRemarkItem(trimmed);
    const pId = this.projectId();
    const stepId = entry.id || entry.step_number;

    if (!pId) {
      this.quickRemarkPending.set(false);
      return;
    }

    const currentRemarks = this.getEntryRemarks(entry);
    const updatedRemarks = [...currentRemarks, newRemark];
    const updatedData: Record<string, unknown> = {
      ...(entry.data || {}),
      remarks: serializeStepRemarks(updatedRemarks),
    };

    const def = this.formDefinition();
    const update$ = def
      ? this.formApiService.updateEntry(def, pId, stepId, updatedData)
      : of(entry);

    update$
      .pipe(
        this.safeUntilDestroyed(),
        finalize(() => this.quickRemarkPending.set(false)),
      )
      .subscribe({
        next: (updated) => {
          this.onStepSaved(updated, entry);
          const entryKey = entry.id ?? entry.step_number;
          if (entryKey) {
            this.openRemarksEntryIds.update((set) => new Set(set).add(entryKey));
          }
          this.messageService.add({
            severity: 'success',
            summary: 'Remark Added',
            detail: 'Your observation was recorded.',
            life: 3000,
          });
        },
        error: () => {
          this.messageService.add({
            severity: 'error',
            summary: 'Failed',
            detail: 'Could not add remark. Try again.',
          });
        },
      });
  }

  onQuickAddRemarkToEntry(entry: ProjectStep, text: string): void {
    this.onQuickAddRemark(entry, text);
  }

  onDeleteRemarkFromEntry(entry: ProjectStep, remarkId: string): void {
    const currentRemarks = this.getEntryRemarks(entry);
    const filtered = currentRemarks.filter((r) => r.id !== remarkId);
    const remarksPayload = serializeStepRemarks(filtered);

    const pId = this.projectId();
    const stepId = entry.id || entry.step_number;
    if (!pId || !stepId) return;

    const updatedData: Record<string, unknown> = {
      ...(entry.data || {}),
      remarks: remarksPayload,
    };

    const def = this.formDefinition();
    const update$ = def
      ? this.formApiService.updateEntry(def, pId, stepId, updatedData)
      : of(entry);

    update$
      .pipe(this.safeUntilDestroyed())
      .subscribe({
        next: (updated) => {
          this.onStepSaved(updated, entry);
          this.messageService.add({
            severity: 'info',
            summary: 'Remark Removed',
            detail: 'Remark deleted from entry timeline.',
            life: 2500,
          });
        },
        error: () => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Failed to delete remark.',
          });
        },
      });
  }

  private getOrCreatePreviewCtrl(): DocumentPreviewController {
    if (!this.previewCtrl) {
      return new DocumentPreviewController(
        () => this.attachmentService,
        () => this.messageService,
        this.destroyRef,
      );
    }
    return this.previewCtrl;
  }

  previewAttachment(att: AttachmentItem, event?: Event): void {
    this.getOrCreatePreviewCtrl().openPreview(att, event);
  }

  downloadAttachment(att: AttachmentItem, event?: Event): void {
    this.getOrCreatePreviewCtrl().download(att, event);
  }

  getNormalizedEntryData(entry: ProjectStep): Record<string, unknown> | null {
    if (!entry) return null;
    if (entry.data && typeof entry.data === 'object') {
      return entry.data as Record<string, unknown>;
    }
    if (typeof entry.data === 'string') {
      try {
        const parsed = JSON.parse(entry.data);
        if (parsed && typeof parsed === 'object') {
          return parsed as Record<string, unknown>;
        }
      } catch {
        return null;
      }
    }
    return null;
  }

  getEntryCurrencySymbol(entry: ProjectStep): string {
    const data = this.getNormalizedEntryData(entry);
    if (!data) return '₹';

    const code = extractStepCurrencyCode(data);
    return code ? getCurrencySymbol(code) : '₹';
  }

  getEntryCurrencyUnit(entry: ProjectStep): string {
    const data = this.getNormalizedEntryData(entry);
    return extractStepCurrencyCode(data) || 'INR';
  }

  private isCostSheetEntry(entry?: ProjectStep | null): boolean {
    const isCostSheetDef =
      typeof this.isCostSheet === 'function'
        ? this.isCostSheet()
        : this.formDefinition?.()?.formCode === 'FORM_10_COST_SHEET';
    return isCostSheetDef || entry?.form_code === 'FORM_10_COST_SHEET';
  }

  isCorrigendumEntry(entry?: ProjectStep | null): boolean {
    const defCode =
      typeof this.formDefinition === 'function' ? this.formDefinition()?.formCode : undefined;
    return defCode === 'FORM_03_CORRIGENDUM' || entry?.form_code === 'FORM_03_CORRIGENDUM';
  }

  isCorrigendumRowUpdated(
    entry: ProjectStep,
    row: Record<string, unknown>,
    rowIndex: number,
  ): boolean {
    if (!row) return false;

    if (this.isCorrigendumQuantityRow(row, rowIndex, entry)) {
      const corrRows = this.getCorrigendumQuantityRows(entry, row, 'as_per_corrigendum');
      const docRows = this.getCorrigendumQuantityRows(entry, row, 'as_per_tender_doc');
      if (corrRows.some((r) => Boolean(r.isModified || r.isNew))) {
        return true;
      }

      const data = this.getNormalizedEntryData(entry);
      const entryRec = entry as unknown as Record<string, unknown>;
      const rawStructured =
        (data?.['corrigendum_quantity_items'] as unknown) ??
        (data?.['quantity_items'] as unknown) ??
        (data?.['items'] as unknown) ??
        entryRec?.['corrigendum_quantity_items'] ??
        entryRec?.['quantity_items'] ??
        entryRec?.['items'];

      if (Array.isArray(rawStructured)) {
        return docRows.length !== corrRows.length;
      }

      const corrStripped = String(row['as_per_corrigendum'] ?? '')
        .replace(/^QUANTITY:\s*(?:\(TABLE\)\s*)?/i, '')
        .trim();
      if (!corrStripped) return false;
      return docRows.length !== corrRows.length;
    }

    const docVal = String(row['as_per_tender_doc'] ?? '').trim();
    const corrVal = String(row['as_per_corrigendum'] ?? '').trim();
    if (!corrVal) return false;

    const bareHeaders = [
      'CLOSING DATE & TIME',
      'OPENING DATE & TIME',
      'QUANTITY: (TABLE)',
      'QUANTITY',
      'PAYMENT TERMS',
      'EMD',
      'DELIVERY SCHEDULE',
      'TENDER FEE',
      'TECHNICAL SPECIFICATION',
    ];
    const normalizedCorr = corrVal.replace(/:+$/, '').trim().toUpperCase();
    if (bareHeaders.includes(normalizedCorr) || corrVal.toUpperCase() === 'QUANTITY: (TABLE)') {
      return false;
    }

    return corrVal !== docVal;
  }

  isCorrigendumQuantityRow(
    row: Record<string, unknown>,
    _rowIndex: number,
    entry?: ProjectStep | null,
  ): boolean {
    if (!row || !this.isCorrigendumEntry(entry)) return false;
    if ('description' in row || 'quantity' in row) {
      const desc = String(row['description'] ?? '').trim();
      const qty = row['quantity'];
      if (desc || (qty !== null && qty !== undefined && qty !== '')) return true;
    }
    if (!('as_per_tender_doc' in row) && !('as_per_corrigendum' in row)) return false;
    if (Number(row['sr_no']) === 3) return true;
    const docText = String(row['as_per_tender_doc'] ?? '');
    const corrText = String(row['as_per_corrigendum'] ?? '');
    return /^QUANTITY:\s*\(TABLE\)/i.test(docText) || /^QUANTITY:\s*\(TABLE\)/i.test(corrText);
  }

  getCorrigendumQuantityRows(
    entry: ProjectStep,
    row: Record<string, unknown>,
    colKey: string,
  ): CorrigendumCardQuantityRow[] {
    if (colKey !== 'as_per_tender_doc' && colKey !== 'as_per_corrigendum') {
      return [];
    }

    const precomputed =
      colKey === 'as_per_tender_doc'
        ? row?.[CORRIGENDUM_DOC_QTY_KEY]
        : row?.[CORRIGENDUM_CURR_QTY_KEY];
    if (Array.isArray(precomputed)) {
      return precomputed as CorrigendumCardQuantityRow[];
    }

    const data = this.getNormalizedEntryData(entry);
    const entryRec = entry as unknown as Record<string, unknown>;
    const rawStructured =
      (data?.['corrigendum_quantity_items'] as unknown) ??
      (data?.['quantity_items'] as unknown) ??
      (data?.['items'] as unknown) ??
      entryRec?.['corrigendum_quantity_items'] ??
      entryRec?.['quantity_items'] ??
      entryRec?.['items'];

    if (Array.isArray(rawStructured) && rawStructured.length > 0) {
      const baselineDocRows = this.parseCorrigendumQuantityText(String(row['as_per_tender_doc'] ?? ''));
      return this.mapStructuredCorrigendumQuantityItems(
        rawStructured as Array<Record<string, unknown>>,
        colKey,
        baselineDocRows,
      );
    }

    const docRows = this.parseCorrigendumQuantityText(String(row['as_per_tender_doc'] ?? ''));
    const corrRows = this.parseCorrigendumQuantityText(String(row['as_per_corrigendum'] ?? ''));
    const maxLen = Math.max(docRows.length, corrRows.length);

    const pairedResult: CorrigendumCardQuantityRow[] = [];
    for (let idx = 0; idx < maxLen; idx++) {
      const base = docRows[idx];
      const corr = corrRows[idx];

      if (base && corr) {
        const descChanged = corr.description.trim() !== base.description.trim();
        const qtyChanged = corr.quantity !== base.quantity;
        const unitChanged = corr.unit.trim().toLowerCase() !== base.unit.trim().toLowerCase();
        const isModified = corr.hasModifiedTag || descChanged || qtyChanged || unitChanged;
        if (!isModified) continue;

        pairedResult.push(
          colKey === 'as_per_tender_doc'
            ? {
                sr_no: base.sr_no,
                description: base.description,
                unit: base.unit,
                quantity: base.quantity,
                isNew: false,
                isModified: false,
              }
            : {
                sr_no: corr.sr_no,
                description: corr.description,
                unit: corr.unit,
                quantity: corr.quantity,
                isNew: false,
                isModified: true,
              },
        );
      } else if (!base && corr) {
        const isNew = corr.hasModifiedTag || docRows.length > 0;
        if (!isNew) continue;

        pairedResult.push(
          colKey === 'as_per_tender_doc'
            ? {
                sr_no: corr.sr_no,
                description: '—',
                unit: '',
                quantity: null,
                isNew: true,
                isModified: false,
              }
            : {
                sr_no: corr.sr_no,
                description: corr.description,
                unit: corr.unit,
                quantity: corr.quantity,
                isNew: true,
                isModified: true,
              },
        );
      } else if (base && !corr) {
        // Only treat as removed if corrigendum text is non-empty (not just bare header)
        const corrStripped = String(row['as_per_corrigendum'] ?? '')
          .replace(/^QUANTITY:\s*(?:\(TABLE\)\s*)?/i, '')
          .trim();
        if (!corrStripped) continue;

        pairedResult.push(
          colKey === 'as_per_tender_doc'
            ? {
                sr_no: base.sr_no,
                description: base.description,
                unit: base.unit,
                quantity: base.quantity,
                isNew: false,
                isModified: false,
              }
            : {
                sr_no: base.sr_no,
                description: '—',
                unit: '',
                quantity: null,
                isNew: false,
                isModified: true,
              },
        );
      }
    }

    return pairedResult;
  }

  formatQuantityNumber(qty: number): string {
    return qty.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 3 });
  }

  private toQuantityNumberOrNull(val: unknown): number | null {
    if (val === undefined || val === null || val === '') return null;
    const num = typeof val === 'number' ? val : Number(String(val).replace(/,/g, '').trim());
    return !isNaN(num) ? num : null;
  }

  private mapStructuredCorrigendumQuantityItems(
    items: Array<Record<string, unknown>>,
    colKey: 'as_per_tender_doc' | 'as_per_corrigendum',
    baselineDocRows: Array<CorrigendumCardQuantityRow> = [],
  ): CorrigendumCardQuantityRow[] {
    const result: CorrigendumCardQuantityRow[] = [];

    items.forEach((it, idx) => {
      if (!it || typeof it !== 'object') return;
      const hasExplicitOrig =
        Boolean(String(it['original_description'] ?? '').trim()) ||
        it['original_quantity'] !== undefined ||
        Boolean(String(it['original_unit'] ?? '').trim());
      const corrDesc =
        String(
          it['corrigendum_description'] ?? it['original_description'] ?? it['description'] ?? '',
        ).trim() || '—';
      const baselineMatch = !hasExplicitOrig && !it['is_new']
        ? baselineDocRows.find(
            (b) => b.description.trim().toLowerCase() === corrDesc.toLowerCase(),
          ) ?? (baselineDocRows.length === items.length ? baselineDocRows[idx] : undefined)
        : undefined;

      const origDesc = hasExplicitOrig
        ? String(it['original_description'] ?? '').trim()
        : (baselineMatch?.description ?? '');
      const origQty = hasExplicitOrig
        ? this.toQuantityNumberOrNull(it['original_quantity'])
        : (baselineMatch?.quantity ?? null);
      const corrQty = this.toQuantityNumberOrNull(
        it['corrigendum_quantity'] ?? it['original_quantity'] ?? it['quantity'],
      );
      const origUnit = hasExplicitOrig
        ? String(it['original_unit'] ?? '').trim()
        : (baselineMatch?.unit ?? '');
      const corrUnit = String(
        it['corrigendum_unit'] ?? it['original_unit'] ?? it['unit'] ?? '',
      ).trim();
      const isNew =
        Boolean(it['is_new']) ||
        ((origDesc === '' || origDesc === '—') && origQty === null && origUnit === '');
      const isModified =
        isNew ||
        origDesc !== corrDesc ||
        origQty !== corrQty ||
        origUnit.toLowerCase() !== corrUnit.toLowerCase();

      if (!isModified && !isNew) return;

      const srNo = Number(it['sr_no']) || idx + 1;

      if (colKey === 'as_per_tender_doc') {
        result.push(
          isNew
            ? {
                sr_no: srNo,
                description: '—',
                unit: '',
                quantity: null,
                isNew: true,
                isModified: false,
              }
            : {
                sr_no: srNo,
                description: origDesc || String(it['description'] ?? '').trim() || '—',
                unit: origUnit || String(it['unit'] ?? '').trim(),
                quantity: origQty ?? this.toQuantityNumberOrNull(it['quantity']),
                isNew: false,
                isModified: false,
              },
        );
      } else {
        result.push({
          sr_no: srNo,
          description: corrDesc,
          unit: corrUnit,
          quantity: corrQty,
          isNew,
          isModified: true,
        });
      }
    });

    return result;
  }

  private parseCorrigendumQuantityText(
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
          quantity: this.toQuantityNumberOrNull(qtyMatch[2]),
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

  private getCostSheetOutputItems(entry: ProjectStep): Array<Record<string, unknown>> {
    const data = this.getNormalizedEntryData(entry);
    const entryRec = entry as unknown as Record<string, unknown>;
    const outRaw = ((data && data['output']) || entryRec['output'] || {}) as Record<string, unknown>;
    return Array.isArray(outRaw['items'])
      ? (outRaw['items'] as Array<Record<string, unknown>>).filter((r) => !isTableRowEmpty(r))
      : [];
  }

  isFrozenColumn(colKey: string): boolean {
    return FROZEN_TABLE_COLUMN_KEYS.has(colKey);
  }

  getCorrigendumRowParameterLabel(row: Record<string, unknown>, rowIndex: number): string {
    const explicit = row?.[CORRIGENDUM_PARAM_LABEL_KEY];
    if (typeof explicit === 'string' && explicit.trim()) {
      return explicit.trim();
    }
    const srNo = Number(row?.['sr_no']) || rowIndex + 1;
    return CORRIGENDUM_ROW_LABELS[srNo] || `Parameter #${srNo}`;
  }

  getCorrigendumBaselineSource(row: Record<string, unknown>): string {
    const src = row?.[CORRIGENDUM_BASELINE_SOURCE_KEY];
    return typeof src === 'string' ? src.trim() : '';
  }

  formatCorrigendumComparisonText(
    row: Record<string, unknown>,
    col: FormTableColumn,
    rowIndex: number,
    entry: ProjectStep,
  ): string {
    const srNo = Number(row?.['sr_no']) || rowIndex + 1;
    const rawVal = row?.[col.key];
    if (rawVal !== undefined && rawVal !== null && String(rawVal).trim() !== '') {
      const cleaned = stripCorrigendumRowPrefix(srNo, rawVal);
      if (cleaned) return cleaned;
    }
    const formatted = this.formatCellValue(row, col, rowIndex, entry);
    if (formatted === '—') return '—';
    return stripCorrigendumRowPrefix(srNo, formatted) || '—';
  }

  getEntryTableColumns(entry: ProjectStep): FormTableColumn[] {
    if (this.isCostSheetEntry(entry)) {
      if (this.getCostSheetOutputItems(entry).length > 0) {
        return COST_SHEET_CARD_COLUMNS;
      }
      const defCols =
        typeof this.formDefinition === 'function' ? this.formDefinition()?.tableConfig?.columns : undefined;
      return defCols && defCols.length > 0 ? defCols : COST_SHEET_CARD_COLUMNS;
    }
    const def = this.formDefinition();
    const baseCols =
      def?.tableConfig?.columns && def.tableConfig.columns.length > 0
        ? def.tableConfig.columns
        : typeof this.tableColumns === 'function'
          ? this.tableColumns()
          : [];
    const sym = this.getEntryCurrencySymbol(entry);
    return baseCols.map((col) => {
      let label = col.label;
      if (label.includes('₹') || label.includes('$') || label.includes('€') || label.includes('£')) {
        label = label.replace(/\([₹$€£]\)/g, `(${sym})`).replace(/[₹$€£]/g, sym);
      } else if (col.type === 'currency' && !label.includes('(') && !label.includes('[')) {
        label = `${label} (${sym})`;
      }
      return { ...col, label };
    });
  }

  formatCellValue(row: Record<string, unknown>, col: FormTableColumn, rowIndex: number, entry?: ProjectStep): string {
    if (col.key === 'sr_no') {
      return String(row['sr_no'] ?? (rowIndex + 1));
    }
    let val = getTableRowCellValue(row, col.key);

    // If total column is blank/dash, check if we can compute from quantity * unit_price (or unit_weight)
    if (
      (val === undefined || val === null || val === '') &&
      (col.key === 'total_amount' || col.key === 'total_price' || col.key === 'total_weight' || col.key === 'total')
    ) {
      const def = typeof this.formDefinition === 'function' ? this.formDefinition() : null;
      const qKey = def?.tableConfig?.quantityKey || 'quantity';
      const pKey =
        col.key === 'total_weight'
          ? 'unit_weight'
          : def?.tableConfig?.unitPriceKey || 'unit_price';
      const product = calculateRowProduct(
        row[qKey] ?? row['quantity'] ?? row['qty'],
        row[pKey] ?? row['unit_price'] ?? row['unit_weight'] ?? row['rate'] ?? row['price'],
      );
      if (product !== null && product > 0) {
        val = product;
      }
    }

    if (col.key === 'customsDutyRate' || col.key === 'customs_duty_rate') {
      let rateVal: unknown = row['customsDutyRate'] ?? row['customs_duty_rate'];
      if ((rateVal === undefined || rateVal === null || rateVal === '') && entry) {
        const entryData = (entry.data || {}) as Record<string, unknown>;
        const rawEntry = entry as unknown as Record<string, unknown>;
        const gp = (entryData['globalParams'] || rawEntry['globalParams'] || {}) as Record<string, unknown>;
        rateVal = gp['defaultCustomsDutyRate'] ?? entryData['custom_duty_pct'] ?? rawEntry['custom_duty_pct'];
      }
      if (rateVal === undefined || rateVal === null || rateVal === '' || isNaN(Number(rateVal))) {
        return '—';
      }
      return `${Number(rateVal).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}%`;
    }

    if (val === undefined || val === null || val === '') return '—';

    const isCurrencyCol =
      col.type === 'currency' ||
      col.key.includes('price') ||
      col.key.includes('amount') ||
      col.key.includes('cost') ||
      (col.key.includes('duty') && !col.key.toLowerCase().includes('rate') && !col.key.toLowerCase().includes('pct')) ||
      col.key.includes('igst') ||
      col.key.includes('transportation') ||
      col.key.includes('margin') ||
      col.key.includes('charges');

    if (
      isCurrencyCol &&
      (typeof val === 'number' || (!isNaN(Number(val)) && val !== ''))
    ) {
      const isEur =
        col.key.toLowerCase().includes('eur') ||
        col.label.toLowerCase().includes('€') ||
        col.label.toLowerCase().includes('[eur]');

      const isCostSheet =
        entry?.form_code === 'FORM_10_COST_SHEET' ||
        (typeof this.isCostSheet === 'function' ? this.isCostSheet() : false);

      let sym = '₹';
      let locale = 'en-IN';

      if (isEur) {
        sym = '€';
        locale = 'en-US';
      } else if (isCostSheet) {
        sym = '₹';
        locale = 'en-IN';
      } else {
        const currencyUnit = String(row['currency'] || '').trim().toUpperCase();
        if (currencyUnit) {
          sym = getCurrencySymbol(currencyUnit);
          locale = currencyUnit === 'INR' ? 'en-IN' : 'en-US';
        } else if (entry) {
          const entryUnit = this.getEntryCurrencyUnit(entry);
          sym = this.getEntryCurrencySymbol(entry);
          locale = entryUnit === 'INR' ? 'en-IN' : 'en-US';
        }
      }

      return (
        sym +
        '\u00A0' +
        Number(val).toLocaleString(locale, {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })
      );
    }
    if (col.type === 'number' && (typeof val === 'number' || !isNaN(Number(val)))) {
      return Number(val).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 3 });
    }
    if (col.type === 'date' && (typeof val === 'string' || typeof val === 'number' || val instanceof Date)) {
      return formatDisplayDate(val);
    }
    return String(val);
  }

  calculateTableTotal(entry: ProjectStep): number | null {
    if (this.isCorrigendumEntry(entry)) return null;
    const items = this.getTableItems(entry);
    if (!items.length) return null;

    const def = this.formDefinition();
    const cols = def?.tableConfig?.columns || this.tableColumns();

    // Check configured totalKey first
    let totalColKey = def?.tableConfig?.totalKey;
    if (!totalColKey) {
      // Find a column explicitly representing total
      totalColKey = cols.find(
        (c) =>
          c.key === 'total_amount' ||
          c.key === 'total_price' ||
          c.key === 'total' ||
          c.key === 'amount',
      )?.key;
    }
    if (!totalColKey) {
      for (const candidate of ['total_amount', 'total_price', 'total', 'amount']) {
        if (items.some((it) => it[candidate] !== undefined && it[candidate] !== null && it[candidate] !== '')) {
          totalColKey = candidate;
          break;
        }
      }
    }
    if (!totalColKey) {
      totalColKey = cols.find((c) => c.type === 'currency' && !c.key.includes('unit') && !c.key.includes('rate'))?.key;
    }
    if (!totalColKey) {
      totalColKey = cols.find((c) => c.type === 'currency')?.key;
    }

    const qKey = def?.tableConfig?.quantityKey || 'quantity';
    const pKey = def?.tableConfig?.unitPriceKey || 'unit_price';

    let sum = 0;
    let hasValid = false;
    for (const it of items) {
      let val = totalColKey ? Number(it[totalColKey]) : NaN;
      if (isNaN(val) || val === 0) {
        // Fallback: quantity * unit_price / unit_weight if item row only has quantity & unit value
        const product = calculateRowProduct(
          it[qKey] ?? it['quantity'] ?? it['qty'],
          it[pKey] ?? it['unit_price'] ?? it['unit_weight'] ?? it['rate'] ?? it['price'],
        );
        if (product !== null && product > 0) {
          val = product;
        }
      }
      if (!isNaN(val)) {
        sum += val;
        hasValid = true;
      }
    }
    return hasValid ? sum : null;
  }

  isWeightTotalTable(): boolean {
    const def = typeof this.formDefinition === 'function' ? this.formDefinition() : null;
    return isNonCurrencyTableTotal(def?.tableConfig) && def?.tableConfig?.totalKey === 'total_weight';
  }

  getTableTotalFormatted(entry: ProjectStep): string | null {
    const total = this.calculateTableTotal(entry);
    if (total === null) return null;
    if (this.isWeightTotalTable()) {
      return `${total.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 3 })} kg`;
    }
    const sym = this.getEntryCurrencySymbol(entry);
    const unit = this.getEntryCurrencyUnit(entry);
    const locale = sym === '₹' || unit === 'INR' ? 'en-IN' : 'en-US';
    return sym + '\u00A0' + total.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  hasEntryGst(entry: ProjectStep): boolean {
    const def = this.formDefinition();
    return hasGstConfigured(def?.fields, entry?.data);
  }

  getEntryGstRate(entry: ProjectStep): number | null {
    const def = this.formDefinition();
    return extractGstRate(entry?.data, def?.fields);
  }

  getEntryTotals(entry: ProjectStep) {
    const netTotal =
      this.calculateTableTotal(entry) ??
      (typeof entry?.data?.['total_net_amount'] === 'number' ? Number(entry.data['total_net_amount']) : null);
    if (netTotal === null) {
      return null;
    }
    const gstRate = this.getEntryGstRate(entry);
    let explicitGstAmount: number | undefined;
    if (typeof entry?.data?.['gst_amount'] === 'number') {
      explicitGstAmount = Number(entry.data['gst_amount']);
    } else if (
      typeof entry?.data?.['total_gross_amount'] === 'number' &&
      typeof entry?.data?.['total_net_amount'] === 'number'
    ) {
      explicitGstAmount = Math.max(0, Number(entry.data['total_gross_amount']) - Number(entry.data['total_net_amount']));
    }
    return calculateTableTotalsWithGst(netTotal, gstRate, explicitGstAmount);
  }

  getTableNetTotalFormatted(entry: ProjectStep): string | null {
    const totals = this.getEntryTotals(entry);
    if (!totals) return null;
    const sym = this.getEntryCurrencySymbol(entry);
    const unit = this.getEntryCurrencyUnit(entry);
    const locale = sym === '₹' || unit === 'INR' ? 'en-IN' : 'en-US';
    return sym + '\u00A0' + totals.total_net_amount.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  getTableGstAmountFormatted(entry: ProjectStep): string | null {
    const totals = this.getEntryTotals(entry);
    if (!totals || totals.gst_amount === undefined) return null;
    const sym = this.getEntryCurrencySymbol(entry);
    const unit = this.getEntryCurrencyUnit(entry);
    const locale = sym === '₹' || unit === 'INR' ? 'en-IN' : 'en-US';
    return sym + '\u00A0' + totals.gst_amount.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  getTableGrossTotalFormatted(entry: ProjectStep): string | null {
    const totals = this.getEntryTotals(entry);
    if (!totals) return null;
    const sym = this.getEntryCurrencySymbol(entry);
    const unit = this.getEntryCurrencyUnit(entry);
    const locale = sym === '₹' || unit === 'INR' ? 'en-IN' : 'en-US';
    return sym + '\u00A0' + totals.total_gross_amount.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  // ── Helper Presentation Methods ─────────────────────────────────────
  getDisplayFields(entry: ProjectStep): EntryDisplayField[] {
    const def = this.formDefinition();
    const entryData = this.getNormalizedEntryData(entry);
    if (!def || !entryData) return [];

    const rawFields: (EntryDisplayField & { _order: number })[] = [];
    const entryCurrencySymbol = this.getEntryCurrencySymbol(entry);
    const entryCurrencyUnit = this.getEntryCurrencyUnit(entry);

    const corrigendumComparedKeys = new Set([
      'closing_date_time',
      'opening_date_time',
      'tender_fee',
      'emd',
      'payment_terms',
      'delivery_schedule',
      'technical_specifications',
    ]);
    const fieldsToRender: FormFieldDefinition[] = this.isCorrigendumEntry(entry)
      ? def.fields.filter((f) => !corrigendumComparedKeys.has(f.key))
      : [...def.fields];

    for (const f of fieldsToRender) {
      let val = entryData[f.key];
      if (val === undefined && f.key === 'technical_specifications') {
        val = entryData['technical_specification'];
      }
      if (val !== undefined && val !== null && val !== '') {
        let formattedVal = String(val);
        const strVal = typeof val === 'string' ? val.trim() : '';
        let fieldCurrencySymbol: string | undefined;

        if (Array.isArray(val)) {
          formattedVal = val.join(', ');
        } else if (f.type === 'select' && f.options && typeof val === 'string') {
          const match = f.options.find(
            (opt) => (typeof opt === 'object' && opt !== null ? opt.value === val : opt === val),
          );
          if (match && typeof match === 'object') {
            formattedVal = match.label;
          }
        } else if (f.type === 'currency' || f.hasCurrencySelect || f.key === 'quotation_value') {
          const currencyUnit = ((entryData['currency'] || '') as string).trim().toUpperCase();
          let sym = f.prefix
            ? f.prefix
            : currencyUnit
              ? getCurrencySymbol(currencyUnit)
              : (f.key.toLowerCase().includes('eur') ? '€' : '');

          let numVal: number = NaN;
          if (typeof val === 'number') {
            numVal = val;
          } else if (typeof val === 'string') {
            const parsed = parseCurrencyAmount(val, currencyUnit || entryCurrencyUnit);
            if (parsed.currency && !currencyUnit) {
              sym = getCurrencySymbol(parsed.currency);
            }
            numVal = Number(parsed.amount.replace(/,/g, ''));
            if (isNaN(numVal)) {
              numVal = Number(val.replace(/[^0-9.-]/g, ''));
            }
          }
          if (!sym) {
            sym = getQuotationCurrencySymbol(val as string | number, entryCurrencySymbol);
          }
          fieldCurrencySymbol = sym;
          if (!isNaN(numVal)) {
            const locale = sym === '₹' || currencyUnit === 'INR' ? 'en-IN' : 'en-US';
            formattedVal = sym + '\u00A0' + numVal.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
          } else {
            formattedVal = String(val);
          }
        } else if (f.type === 'datetime') {
          const dateInput = typeof val === 'string' || typeof val === 'number' || val instanceof Date ? val : String(val);
          formattedVal = formatDisplayDate(dateInput, 'dd-MM-yyyy, hh:mm a');
        } else if (f.type === 'date') {
          const dateInput = typeof val === 'string' || typeof val === 'number' || val instanceof Date ? val : String(val);
          formattedVal = formatDisplayDate(dateInput);
        } else if (strVal && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(strVal)) {
          formattedVal = formatDisplayDate(strVal, 'dd-MM-yyyy, hh:mm a');
        } else if (strVal && /^\d{4}-\d{2}-\d{2}$/.test(strVal)) {
          formattedVal = formatDisplayDate(strVal);
        }

        const k = f.key.toLowerCase();
        if (k.includes('validity')) {
          const calc = calculateValidityExpiry(
            resolveStepFormCode(entry) ?? this.formDefinition()?.formCode,
            { ...(entry as unknown as Record<string, unknown>), ...entryData },
          );
          if (calc) {
            const periodLabel = /^\d+$/.test(formattedVal.trim()) ? `${calc.days} days` : formattedVal;
            formattedVal = `${periodLabel} (Valid until ${calc.validUntilDisplay})`;
          }
        } else if (k === 'delivery_period' && /^\d+$/.test(formattedVal.trim())) {
          const weeks = Number(formattedVal.trim());
          formattedVal = `${weeks} ${weeks === 1 ? 'Week' : 'Weeks'}`;
        }
        const isTitle =
          (k.includes('title') || k.includes('subject') || k === 'name' || k === 'purpose') &&
          !k.includes('customer') &&
          !k.includes('supplier');
        const isDateOrTime =
          f.type === 'date' ||
          f.type === 'datetime' ||
          k.includes('date') ||
          k.includes('time') ||
          /^\d{4}-\d{2}-\d{2}/.test(strVal);
        const isRefNumber =
          k === 'id' ||
          k.endsWith('_id') ||
          k.startsWith('id_') ||
          k === 'no' ||
          k.endsWith('_no') ||
          k.startsWith('no_') ||
          k.includes('number') ||
          k.includes('code') ||
          k.includes('ref');

        // Multi-line legal clauses, textarea, or long narrative terms
        const isClause =
          (k.includes('terms') && !k.includes('delivery_terms')) ||
          k.includes('condition') ||
          k.includes('clause') ||
          k.includes('scope') ||
          f.type === 'textarea' ||
          formattedVal.length > 50;

        // Compact specification badges/pills
        const isPill =
          !isClause &&
          !isTitle &&
          (f.type === 'select' ||
            k.includes('validity') ||
            k.includes('period') ||
            k.includes('delivery_terms') ||
            k.includes('status') ||
            k.includes('gst') ||
            k.includes('mode') ||
            k.includes('incoterm') ||
            k.includes('type')) &&
          formattedVal.length <= 25;

        // Structured Column Spanning in a 4-Column Grid:
        // 10: Title (4 cols - spans full width)
        // 20: Dates & Reference Numbers (2 cols - pairs neatly 2 + 2 = 4)
        // 30: Compact Terms & Pills (1 col - packs neatly 1 + 1 + 1 + 1 = 4)
        // 40: Multi-line Clauses & Terms (4 cols - spans full width)
        let colSpan = 1;
        let order = 30;

        if (isTitle) {
          colSpan = 4;
          order = 10;
        } else if (isClause) {
          colSpan = 4;
          order = 40;
        } else if (isDateOrTime || isRefNumber) {
          colSpan = 2;
          order = 20;
        } else {
          colSpan = 1;
          order = 30;
        }

        const isHighlight =
          k.includes('closing') ||
          k.includes('opening');

        const explicitEntryCurrency = ((entryData['currency'] || '') as string).trim();
        rawFields.push({
          key: f.key,
          label: resolveDynamicFieldLabel(f, explicitEntryCurrency || null),
          value: formattedVal,
          type: f.type || 'text',
          colSpan,
          icon: this.getFieldIcon(f.key, f.type, entryData, f.prefix),
          currencySymbol: fieldCurrencySymbol,
          isLongText: colSpan === 4,
          isHighlight: !!isHighlight,
          isPill: !!isPill,
          isTitle: !!isTitle,
          isClause: !!isClause,
          isCode: !!isRefNumber,
          isDate: !!isDateOrTime,
          _order: order,
        });
      }
    }

    return rawFields
      .sort((a, b) => a._order - b._order)
      .map(({ _order, ...rest }) => rest);
  }

  getFieldIcon(
    fieldKey: string,
    fieldType?: string,
    entryData?: Record<string, unknown> | null,
    fieldPrefix?: string,
  ): string {
    const k = fieldKey.toLowerCase();
    const t = (fieldType || '').toLowerCase();

    if (t === 'datetime' || t.includes('time') || k.includes('time') || k.includes('closing') || k.includes('opening')) {
      return 'pi pi-clock';
    }
    if (t === 'date' || k.includes('date')) return 'pi pi-calendar';
    if (k.includes('warranty') || k.includes('guarantee') || k.includes('security')) return 'pi pi-shield';
    if (k.includes('valid') || k.includes('period') || k.includes('duration')) return 'pi pi-hourglass';
    if (t === 'currency' || k.includes('fee') || k.includes('amount') || k.includes('price') || k.includes('cost')) {
      let sym = fieldPrefix || '';
      if (!sym && entryData) {
        const unit = entryData['currency'] as string;
        if (typeof unit === 'string' && unit.trim()) {
          sym = getCurrencySymbol(unit.trim());
        } else if (entryData[fieldKey]) {
          sym = getQuotationCurrencySymbol(entryData[fieldKey] as string | number);
        } else if (entryData['quotation_value']) {
          sym = getQuotationCurrencySymbol(entryData['quotation_value'] as string | number);
        }
      }
      if (!sym) {
        if (k.includes('eur')) sym = '€';
        else if (k.includes('usd') || k.includes('dollar')) sym = '$';
        else if (k.includes('gbp') || k.includes('pound')) sym = '£';
        else sym = '₹';
      }

      if (sym === '$') return 'pi pi-dollar';
      if (sym === '€') return 'pi pi-euro';
      if (sym === '£') return 'pi pi-pound';
      if (sym === '₹') return 'pi pi-indian-rupee';
      return 'pi pi-money-bill';
    }
    if (k.includes('customer') || k.includes('client') || k.includes('org')) return 'pi pi-building';
    if (k.includes('supplier') || k.includes('vendor') || k.includes('delivery') || k.includes('transport') || k.includes('incoterm')) {
      return 'pi pi-truck';
    }
    if (k.includes('title') || k.includes('subject') || k.includes('desc') || k.includes('name')) return 'pi pi-bookmark';
    if (k.includes('pay') || k.includes('terms') || k.includes('condition')) return 'pi pi-credit-card';
    if (
      k === 'id' ||
      k.endsWith('_id') ||
      k.startsWith('id_') ||
      k === 'no' ||
      k.endsWith('_no') ||
      k.startsWith('no_') ||
      k.includes('number') ||
      k.includes('code') ||
      k.includes('ref')
    ) {
      return 'pi pi-hashtag';
    }
    if (k.includes('status') || k.includes('stage')) return 'pi pi-info-circle';
    return 'pi pi-file-edit';
  }

  getTableItems(entry: ProjectStep): Array<Record<string, unknown>> {
    let raw: Array<Record<string, unknown>> = [];
    const data = this.getNormalizedEntryData(entry);
    const entryRec = entry as unknown as Record<string, unknown>;

    // For Cost Sheet, bind directly to output.items (camelCase calculated breakdown) when present
    if (this.isCostSheetEntry(entry)) {
      const outputItems = this.getCostSheetOutputItems(entry);
      if (outputItems.length > 0) {
        return outputItems;
      }
    }

    if (!raw.length && data) {
      if (Array.isArray(data['items'])) {
        raw = data['items'] as Array<Record<string, unknown>>;
      } else if (Array.isArray(data['table_items'])) {
        raw = data['table_items'] as Array<Record<string, unknown>>;
      } else if (Array.isArray(data['materials'])) {
        raw = data['materials'] as Array<Record<string, unknown>>;
      }
    }

    if (!raw.length && Array.isArray(entryRec['items'])) {
      raw = entryRec['items'] as Array<Record<string, unknown>>;
    }

    const nonEmptyRows = raw.filter((r) => !isTableRowEmpty(r));
    if (this.isCorrigendumEntry(entry)) {
      const hasComparisonRows = nonEmptyRows.some(
        (r) => r && ('as_per_tender_doc' in r || 'as_per_corrigendum' in r),
      );
      const allCorrEntries = typeof this.entries === 'function' ? this.entries() : [];
      const pipelineSteps = typeof this.pipelineSteps === 'function' ? this.pipelineSteps() : [];
      const latestTender = typeof this.baselineTenderStep === 'function' ? this.baselineTenderStep() : null;
      const baseline = buildCorrigendumBaselineBeforeEntry(
        entry,
        allCorrEntries,
        pipelineSteps,
        latestTender,
      );

      if (hasComparisonRows) {
        const baselineRowsBySr = new Map<number, Record<string, unknown>>();
        for (const synth of buildCorrigendumComparisonRowsForEntry(entry, baseline)) {
          baselineRowsBySr.set(Number(synth['sr_no']), synth);
        }

        return nonEmptyRows
          .filter((row, idx) => this.isCorrigendumRowUpdated(entry, row, idx))
          .map((row, idx) => {
            const srNo = Number(row['sr_no']) || idx + 1;
            const synth = baselineRowsBySr.get(srNo);
            const existingDoc = stripCorrigendumRowPrefix(srNo, row['as_per_tender_doc']);
            if (!existingDoc && synth && !this.isCorrigendumQuantityRow(row, idx, entry)) {
              return {
                ...row,
                as_per_tender_doc: synth['as_per_tender_doc'],
                [CORRIGENDUM_PARAM_LABEL_KEY]: this.getCorrigendumRowParameterLabel(row, idx),
                [CORRIGENDUM_BASELINE_SOURCE_KEY]: synth[CORRIGENDUM_BASELINE_SOURCE_KEY] || '',
              };
            }
            return {
              ...row,
              [CORRIGENDUM_PARAM_LABEL_KEY]: this.getCorrigendumRowParameterLabel(row, idx),
            };
          });
      }

      return buildCorrigendumComparisonRowsForEntry(entry, baseline);
    }
    return nonEmptyRows;
  }

  getEntryAttachments(entry: ProjectStep): AttachmentItem[] {
    const data = entry.data && typeof entry.data === 'object' ? entry.data : null;
    const entryRec = entry as unknown as Record<string, unknown>;
    const rawList = Array.isArray(data?.['attachments'])
      ? (data['attachments'] as unknown[])
      : Array.isArray(entryRec['attachments'])
        ? (entryRec['attachments'] as unknown[])
        : [];

    const list: AttachmentItem[] = [];
    for (const raw of rawList) {
      const normalized = normalizeAttachmentItem(raw);
      if (normalized) {
        list.push(normalized);
      }
    }

    const count = Number(data?.['attachments_count']) || 0;
    if (list.length === 0 && count > 0) {
      for (let i = 1; i <= count; i++) {
        list.push({
          name: `${this.formDefinition()?.formCode || 'step'}_attachment_${i}.pdf`,
          size: '—',
        });
      }
    }

    return list;
  }

  hasSpecsOrAttachments(entry: ProjectStep): boolean {
    return this.getDisplayFields(entry).length > 0 || this.getEntryAttachments(entry).length > 0;
  }

  getEntryRemarks(entry: ProjectStep): StepRemarkItem[] {
    const topLevelRemarks = parseStepRemarks(entry.remarks || []);
    const dataRemarks =
      entry.data && typeof entry.data === 'object' && Array.isArray(entry.data['remarks'])
        ? parseStepRemarks(entry.data['remarks'])
        : [];

    if (topLevelRemarks.length === 0) {
      return dataRemarks;
    }

    const merged = [...topLevelRemarks];
    for (const dr of dataRemarks) {
      const exists = merged.some(
        (r) =>
          (r.id && dr.id && r.id === dr.id) ||
          (r.text === dr.text && (r.user_id === dr.user_id || r.user_id == null || dr.user_id == null)),
      );
      if (!exists) {
        merged.push(dr);
      }
    }
    return merged;
  }

  getRemarkInitials(name?: string): string {
    if (!name) return 'TM';
    const clean = name.replace(/[^a-zA-Z0-9\s]/g, '').trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    if (parts.length === 1 && parts[0].length >= 2) {
      return parts[0].slice(0, 2).toUpperCase();
    }
    return (name[0] || 'TM').toUpperCase();
  }

  getFileIcon(fileName?: string): string {
    if (!fileName) return 'pi pi-file';
    const s = fileName.toLowerCase();
    if (s.endsWith('.pdf') || s.includes('pdf')) return 'pi pi-file-pdf';
    if (
      s.endsWith('.png') ||
      s.endsWith('.jpg') ||
      s.endsWith('.jpeg') ||
      s.endsWith('.webp') ||
      s.endsWith('.svg') ||
      s.includes('image')
    ) {
      return 'pi pi-image';
    }
    if (
      s.endsWith('.xlsx') ||
      s.endsWith('.xls') ||
      s.endsWith('.csv') ||
      s.includes('sheet') ||
      s.includes('excel') ||
      s.includes('csv')
    ) {
      return 'pi pi-file-excel';
    }
    if (
      s.endsWith('.docx') ||
      s.endsWith('.doc') ||
      s.includes('word') ||
      s.includes('document')
    ) {
      return 'pi pi-file-word';
    }
    return 'pi pi-file';
  }

  statusLabel(status?: StepStatus): string {
    switch (status) {
      case 'completed':
        return 'Completed';
      case 'in_progress':
        return 'In Progress';
      case 'skipped':
        return 'Skipped';
      default:
        return 'Pending';
    }
  }

  statusIcon(status?: StepStatus): string {
    switch (status) {
      case 'completed':
        return 'pi-check-circle';
      case 'in_progress':
        return 'pi-spin pi-spinner';
      case 'skipped':
        return 'pi-forward';
      default:
        return 'pi-clock';
    }
  }

  getEntryDate(entry: ProjectStep): string {
    if (entry.data && typeof entry.data === 'object') {
      const d = entry.data;
      const dateKeys = [
        'pqb_issuing_date',
        'pqb_issue_date',
        'tender_issue_date',
        'query_date',
        'request_date',
        'eoi_date',
        'nac_date',
        'quotation_date',
        'po_date',
        'order_confirmation_date',
        'proforma_invoice_date',
        'invoice_date',
        'packing_list_date',
        'delivery_challan_date',
        'delivery_date',
        'payment_date',
        'payment_received_date',
        'certificate_date',
        'shipment_date',
        'boe_filing_date',
        'duty_paid_date',
        'lr_rr_awb_date',
        'issue_date',
      ];
      for (const k of dateKeys) {
        if (d[k]) {
          return formatDisplayDate(String(d[k]));
        }
      }
    }
    return formatDisplayDate(entry.created_at || entry.completed_at || new Date().toISOString());
  }

  // ── Cost Sheet Domain Presentation & Visualization ────────────────
  getCostSheetData(entry: ProjectStep): CostSheetViewData {
    const data = (entry.data || {}) as Record<string, unknown>;
    const rawEntry = entry as unknown as Record<string, unknown>;

    // Global Parameters
    const gpRaw = (data['globalParams'] || rawEntry['globalParams'] || {}) as Record<string, unknown>;
    const globalParams: CostSheetGlobalParams = {
      eurToInr: Number(gpRaw['eurToInr'] ?? data['eur_to_inr_rate_prep'] ?? 1),
      insuranceFreightRate: Number(gpRaw['insuranceFreightRate'] ?? data['freight_insurance_pct'] ?? 0),
      defaultCustomsDutyRate: Number(gpRaw['defaultCustomsDutyRate'] ?? data['custom_duty_pct'] ?? 0),
      igstRate: Number(gpRaw['igstRate'] ?? data['igst_pct'] ?? 0),
      transportationRate: Number(gpRaw['transportationRate'] ?? data['transportation_pct'] ?? 0),
      financeChargesRate: Number(gpRaw['financeChargesRate'] ?? data['finance_charges_pct'] ?? 0),
      marginRate: Number(gpRaw['marginRate'] ?? data['margin_pct'] ?? 0),
      gstRate: Number(gpRaw['gstRate'] ?? data['gst_pct'] ?? 0),
    };

    // Column totals from output or flat data
    const outRaw = (data['output'] || rawEntry['output'] || {}) as Record<string, unknown>;
    const ctRaw = (outRaw['columnTotals'] || data['columnTotals'] || rawEntry['columnTotals'] || {}) as Record<string, unknown>;

    const columnTotals: CostSheetColumnTotals = {
      totalPriceEur: Number(ctRaw['totalPriceEur'] ?? data['total_amount_eur'] ?? rawEntry['total_amount_eur'] ?? 0),
      insuranceFreightEur: Number(ctRaw['insuranceFreightEur'] ?? 0),
      landedCostEur: Number(ctRaw['landedCostEur'] ?? 0),
      totalPriceInr: Number(ctRaw['totalPriceInr'] ?? data['total_price_inr'] ?? data['totalPriceInr'] ?? rawEntry['totalPriceInr'] ?? 0),
      insuranceFreightInr: Number(ctRaw['insuranceFreightInr'] ?? data['freight_insurance_amount'] ?? 0),
      customsDutyInr: Number(ctRaw['customsDutyInr'] ?? data['custom_duty_amount'] ?? 0),
      landedCostInr: Number(ctRaw['landedCostInr'] ?? 0),
      transportationInr: Number(ctRaw['transportationInr'] ?? data['transportation_amount'] ?? 0),
      financingChargesInr: Number(ctRaw['financingChargesInr'] ?? data['finance_charges_amount'] ?? 0),
      totalCostInr: Number(ctRaw['totalCostInr'] ?? data['total_cost_inr'] ?? data['cumulativeProjectCostInr'] ?? rawEntry['cumulativeProjectCostInr'] ?? 0),
      marginInr: Number(ctRaw['marginInr'] ?? data['margin_amount'] ?? 0),
      sellingPriceExclGst: Number(ctRaw['sellingPriceExclGst'] ?? data['selling_price_excl_gst'] ?? 0),
      igstInr: Number(ctRaw['igstInr'] ?? data['igst_amount'] ?? 0),
      lessIgstInr: Number(ctRaw['lessIgstInr'] ?? 0),
      sellingPriceInclGst: Number(ctRaw['sellingPriceInclGst'] ?? data['grand_total_incl_gst'] ?? 0),
    };

    const grandTotal = Number(
      data['grandTotalInclGst'] ??
      ctRaw['sellingPriceInclGst'] ??
      data['grand_total_incl_gst'] ??
      rawEntry['grandTotalInclGst'] ??
      0,
    );

    const totalSellingPriceExclGst = Number(
      data['totalSellingPriceExclGst'] ??
      ctRaw['sellingPriceExclGst'] ??
      data['selling_price_excl_gst'] ??
      rawEntry['totalSellingPriceExclGst'] ??
      0,
    );

    const totalGst = Number(
      data['totalGst'] ??
      data['gst_amount'] ??
      ctRaw['igstInr'] ??
      rawEntry['totalGst'] ??
      0,
    );

    const items = this.getTableItems(entry);
    const remarks = this.getEntryRemarks(entry);

    // Calculate percentage breakdown for visual waterfall
    let breakdownPct: CostSheetBreakdownPct = { basePct: 0, overheadsPct: 0, marginPct: 0, taxPct: 0 };
    if (grandTotal > 0) {
      const baseVal = Math.max(0, columnTotals.totalPriceInr);
      const overheadsVal = Math.max(0, columnTotals.totalCostInr - baseVal);
      const marginVal = Math.max(0, columnTotals.marginInr);
      const taxVal = Math.max(0, totalGst || columnTotals.igstInr);

      const basePct = Math.min(100, (baseVal / grandTotal) * 100);
      const overheadsPct = Math.min(100 - basePct, (overheadsVal / grandTotal) * 100);
      const marginPct = Math.min(100 - basePct - overheadsPct, (marginVal / grandTotal) * 100);
      const taxPct = Math.max(0, 100 - basePct - overheadsPct - marginPct);

      breakdownPct = {
        basePct: Number(basePct.toFixed(1)),
        overheadsPct: Number(overheadsPct.toFixed(1)),
        marginPct: Number(marginPct.toFixed(1)),
        taxPct: Number(taxPct.toFixed(1)),
      };
    }

    return {
      id: entry.id || entry.step_number,
      title: String(data['title'] ?? data['project_title'] ?? rawEntry['title'] ?? entry.step_name ?? 'Cost Sheet'),
      status: String(data['status'] ?? rawEntry['status'] ?? entry.status ?? 'Draft'),
      versionNumber: Number(data['versionNumber'] ?? rawEntry['versionNumber'] ?? 1),
      hasRateIncrease: Boolean(data['hasRateIncrease'] ?? rawEntry['hasRateIncrease'] ?? false),
      createdAt: entry.created_at || (rawEntry['createdAt'] as string),
      updatedAt: entry.updated_at || (rawEntry['updatedAt'] as string),
      globalParams,
      columnTotals,
      grandTotalInclGst: grandTotal,
      totalSellingPriceExclGst,
      totalGst,
      totalPriceInr: columnTotals.totalPriceInr,
      totalCostInr: columnTotals.totalCostInr,
      marginInr: columnTotals.marginInr,
      items,
      remarks,
      breakdownPct,
    };
  }

  getCostSheetMatrixRows(cs: CostSheetViewData): CostSheetMatrixRow[] {
    const gp = cs.globalParams;
    const ct = cs.columnTotals;
    return [
      {
        label: 'Base Item / Supply Price',
        description: 'Vendor supply value at foreign currency base rate',
        eurValue: ct.totalPriceEur,
        ratePct: null,
        inrValue: ct.totalPriceInr,
        category: 'base',
      },
      {
        label: 'Freight & Transit Insurance',
        description: 'Overseas shipment freight & cargo transit coverage',
        eurValue: ct.insuranceFreightEur || null,
        ratePct: gp.insuranceFreightRate,
        inrValue: ct.insuranceFreightInr,
        category: 'customs',
      },
      {
        label: 'CIF / Landed Value (Port)',
        description: 'Cost, Insurance and Freight value before customs port clearance',
        eurValue: ct.landedCostEur || null,
        ratePct: null,
        inrValue: ct.landedCostInr || (ct.totalPriceInr + ct.insuranceFreightInr),
        category: 'customs',
      },
      {
        label: 'Customs Duty (CD)',
        description: 'Statutory import customs clearance duty rate',
        eurValue: null,
        ratePct: gp.defaultCustomsDutyRate,
        inrValue: ct.customsDutyInr,
        category: 'customs',
      },
      {
        label: 'Inland Transportation & Logistics',
        description: 'Local port to warehouse/site domestic transit logistics',
        eurValue: null,
        ratePct: gp.transportationRate,
        inrValue: ct.transportationInr,
        category: 'logistics',
      },
      {
        label: 'Financing Charges & LC Buffer',
        description: 'Working capital cost, LC issuance & financing overheads',
        eurValue: null,
        ratePct: gp.financeChargesRate,
        inrValue: ct.financingChargesInr,
        category: 'logistics',
      },
      {
        label: 'Total Cost to Company (Landed Cost)',
        description: 'Sum of base supply, freight, duty, transportation & financing',
        eurValue: null,
        ratePct: null,
        inrValue: ct.totalCostInr,
        highlight: true,
        category: 'logistics',
      },
      {
        label: 'Commercial Profit Margin',
        description: 'Target company gross profit markup',
        eurValue: null,
        ratePct: gp.marginRate,
        inrValue: ct.marginInr,
        category: 'margin',
      },
      {
        label: 'Selling Price (Excl. GST)',
        description: 'Quoted customer supply price before domestic goods tax',
        eurValue: null,
        ratePct: null,
        inrValue: cs.totalSellingPriceExclGst || ct.sellingPriceExclGst,
        highlight: true,
        category: 'margin',
      },
      {
        label: 'Output GST / IGST',
        description: 'Domestic statutory goods & service tax',
        eurValue: null,
        ratePct: gp.gstRate,
        inrValue: cs.totalGst || ct.igstInr,
        category: 'grand',
      },
      {
        label: 'Grand Total (Incl. GST)',
        description: 'Final invoiceable commercial value to client',
        eurValue: null,
        ratePct: null,
        inrValue: cs.grandTotalInclGst || ct.sellingPriceInclGst,
        isTotal: true,
        highlight: true,
        category: 'grand',
      },
    ];
  }

  formatCurrency(val: number | null | undefined, currency: 'INR' | 'EUR' = 'INR'): string {
    const num = Number(val) || 0;
    if (currency === 'EUR') {
      return '€\u00A0' + num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    return '₹\u00A0' + num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  formatPercent(val: number | null | undefined): string {
    return Number(val || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 }) + '%';
  }

  getCostSheetParamRows(cs: CostSheetViewData): CostSheetParamRow[] {
    const gp = cs.globalParams;
    const ct = cs.columnTotals;
    return [
      {
        srNo: 1,
        parameter: 'EUR / INR Forex Rate',
        description: 'Base foreign currency exchange conversion rate',
        icon: 'pi pi-euro',
        rateDisplay: `€1 = ₹${gp.eurToInr}`,
        stage: 'Forex Valuation',
        amountInr: ct.totalPriceInr,
      },
      {
        srNo: 2,
        parameter: 'Freight & Transit Insurance',
        description: 'Overseas shipment freight and cargo transit coverage',
        icon: 'pi pi-truck',
        rateDisplay: `${gp.insuranceFreightRate}%`,
        stage: 'CIF / Port Landed',
        amountInr: ct.insuranceFreightInr,
      },
      {
        srNo: 3,
        parameter: 'Customs Duty (CD)',
        description: 'Statutory import customs clearance duty rate',
        icon: 'pi pi-shield',
        rateDisplay: `${gp.defaultCustomsDutyRate}%`,
        stage: 'Port Customs Clearance',
        amountInr: ct.customsDutyInr,
      },
      {
        srNo: 4,
        parameter: 'Import IGST',
        description: 'Integrated Goods and Services Tax on overseas supply',
        icon: 'pi pi-percentage',
        rateDisplay: `${gp.igstRate}%`,
        stage: 'Statutory Import Tax',
        amountInr: ct.igstInr,
      },
      {
        srNo: 5,
        parameter: 'Inland Transportation',
        description: 'Domestic transport logistics from port to destination',
        icon: 'pi pi-map-marker',
        rateDisplay: `${gp.transportationRate}%`,
        stage: 'Inland Logistics',
        amountInr: ct.transportationInr,
      },
      {
        srNo: 6,
        parameter: 'Financing Charges & LC Buffer',
        description: 'Working capital cost, LC issuance, and financing overheads',
        icon: 'pi pi-credit-card',
        rateDisplay: `${gp.financeChargesRate}%`,
        stage: 'Financial Overheads',
        amountInr: ct.financingChargesInr,
      },
      {
        srNo: 7,
        parameter: 'Commercial Profit Margin',
        description: 'Target company gross profit markup percentage',
        icon: 'pi pi-chart-line',
        rateDisplay: `${gp.marginRate}%`,
        stage: 'Gross Profit Markup',
        amountInr: ct.marginInr,
        isHighlight: true,
      },
      {
        srNo: 8,
        parameter: 'Domestic Output GST',
        description: 'Standard domestic statutory goods and services tax',
        icon: 'pi pi-building',
        rateDisplay: `${gp.gstRate}%`,
        stage: 'Statutory Client Tax',
        amountInr: cs.totalGst || ct.igstInr,
      },
    ];
  }
}
