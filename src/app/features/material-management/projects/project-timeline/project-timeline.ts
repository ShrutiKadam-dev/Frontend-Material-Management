import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { TooltipModule } from 'primeng/tooltip';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { MessageService } from 'primeng/api';

import { catchError, finalize, forkJoin, of } from 'rxjs';

import { ProjectStepService } from '../../../../core/services/project-step';
import {
  getStepTrackKey,
  removeStepFromList,
  resolveStepEntityId,
} from '../../../../core/utils/project-step.utils';
import { ProjectService } from '../../../../core/services/project';
import { CustomerService } from '../../../../core/services/customer';
import { SupplierService } from '../../../../core/services/supplier';
import { ProjectStep, ProjectStepRemark, StepStatus } from '../../../../core/models/project-step.model';
import {
  getProjectStatusLabel,
  normalizeProjectStatus,
  Project,
  PROJECT_STATUS_OPTIONS,
  ProjectStatus,
  ProjectUpdateInput,
} from '../../../../core/models/project.model';
import { Customer } from '../../../../core/models/customer.model';
import { Supplier } from '../../../../core/models/supplier.model';
import { formatDisplayDate } from '../../../../core/utils/date.utils';
import { getCurrentUserFromStorage, serializeStepRemarks } from '../../../../core/utils/remark.utils';
import { AppDatePipe } from '../../../../core/pipes/app-date.pipe';
import {
  FORM_CATALOG,
  FORM_POPUP_CATEGORIES,
  FormDefinition,
  getFormPopupCategory,
  getFormPopupOrder,
  resolveStepFormCode,
} from '../../../../core/constants/form-catalog';
import { StepFormDialog } from './step-form-dialog/step-form-dialog';

const STEP_DATE_LABELS: Readonly<Record<string, string | ((fallback: string) => string)>> = {
  FORM_01_PQB: 'PQB Closed',
  FORM_02_PQB_BID_DOCUMENT: 'Submission Date',
  FORM_03_CORRIGENDUM: 'Issue Date',
  FORM_04_LTE: 'Closing Date',
  FORM_05_NAC: 'Award Date',
  FORM_06_CONSULTANCY_INVOICE: (fb) => (fb === 'Due Date' ? 'Due Date' : 'Invoice Date'),
  FORM_07_EOI: 'Closing Date',
  FORM_08_CUSTOMER_QUERY: 'Query Date',
  FORM_09_RFQ: 'RFQ Date',
  FORM_10_COST_SHEET: 'Cost Sheet Date',
  FORM_11_SUPPLIER_QUOTATION: 'Quotation Date',
  FORM_12_CUSTOMER_QUOTATION: 'Quotation Date',
  FORM_13_PAC_TENDER: 'Closing Date',
  FORM_14_PURCHASE_ORDER: (fb) => (fb === 'Delivery Date' ? 'Delivery Date' : 'PO Date'),
  FORM_15_BID_DOCUMENT: 'Submission Date',
  FORM_16_ORDER_CONFIRMATION: 'Confirmation Date',
  FORM_17_PROFORMA_INVOICE: 'PI Date',
  FORM_18_SUPPLIER_INVOICE: (fb) => (fb === 'Due Date' ? 'Due Date' : 'Invoice Date'),
  FORM_19_SUPPLIER_PACKING_LIST: 'Packing List Date',
  FORM_20_PAYMENT_TO_SUPPLIER: 'Payment Date',
  FORM_21_TRANSPORTATION_DETAILS: 'Dispatch Date',
  FORM_22_PAYMENT_FROM_CUSTOMER: 'Payment Date',
  FORM_23_WARRANTY_CERTIFICATE: 'Warranty Date',
  FORM_24_DELIVERY_CHALLAN: 'Challan Date',
  FORM_25_CUSTOMER_PACKING_LIST: 'Packing List Date',
  FORM_26_TAX_INVOICE_CUSTOMER: (fb) => (fb === 'Due Date' ? 'Due Date' : 'Invoice Date'),
  FORM_27_SHIPPING_CLEARANCE: 'BOE Date',
  FORM_28_FREIGHT_CHA: 'Duty Paid Date',
  FORM_29_BID_DOC_TECHNO_COMMERCIAL: 'Submission Date',
  FORM_30_TECHNO_COMMERCIAL_TENDER: 'Closing Date',
  FORM_31_BID_DOC_LTE: 'Submission Date',
  FORM_32_EWAY_BILL: 'E-Way Date',
  FORM_33_STE: 'Closing Date',
  FORM_34_BID_DOC_STE: 'Submission Date',
  FORM_35_ICB: 'Closing Date',
  FORM_36_BID_DOC_ICB: 'Submission Date',
};

export type TimelineStatusFilter = 'all' | 'completed' | 'in_progress' | 'pending';
export type TimelineViewMode = 'grid' | 'board' | 'table';

export interface StepDataBadge {
  icon?: string;
  label: string;
  type?: 'query' | 'tender' | 'order' | 'rfq' | 'finance' | 'logistics' | 'items' | 'neutral';
  tooltip?: string;
}

export interface FormattedStepRemark {
  id?: number;
  sequence: number;
  remark: string;
  user?: string;
  displayUser: string;
  userInitials: string;
  userId?: number;
  date?: string;
  source: 'audit' | 'data';
}

@Component({
  selector: 'app-project-timeline',
  imports: [
    FormsModule,
    ButtonModule,
    DialogModule,
    TooltipModule,
    InputTextModule,
    SelectModule,
    AppDatePipe,
    DecimalPipe,
    StepFormDialog,
  ],
  templateUrl: './project-timeline.html',
  styleUrl: './project-timeline.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectTimeline implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly projectStepService = inject(ProjectStepService);
  private readonly projectService = inject(ProjectService);
  private readonly customerService = inject(CustomerService);
  private readonly supplierService = inject(SupplierService);
  private readonly messageService = inject(MessageService, { optional: true });

  // Guard flag to prevent duplicate in-flight requests
  private isFetchingData = false;

  // ── Core Data Signals ──────────────────────────────────────────────
  protected readonly project = signal<Project | null>(null);
  protected readonly steps = signal<ProjectStep[]>([]);
  protected readonly customer = signal<Customer | null>(null);
  protected readonly supplier = signal<Supplier | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly statusOptions = [...PROJECT_STATUS_OPTIONS];
  protected readonly updatingProjectStatus = signal(false);
  protected readonly currentProjectStatus = computed<ProjectStatus>(() =>
    normalizeProjectStatus(this.project()?.status),
  );

  // ── Interactive Dashboard Controls ────────────────────────────────
  protected readonly activeStatusFilter = signal<TimelineStatusFilter>('all');
  protected readonly searchQuery = signal<string>('');
  protected readonly viewMode = signal<TimelineViewMode>('grid');

  // ── Dynamic Form Catalog & Dialog Signals ────────────────────────
  protected readonly addStepModalVisible = signal<boolean>(false);
  protected readonly targetInsertionOrder = signal<number | null>(null);
  protected readonly catalogSearch = signal<string>('');
  protected readonly selectedCategory = signal<string>('All');
  protected readonly allCatalogForms = FORM_CATALOG;

  getPlacementOptions(list: ProjectStep[] = typeof this.orderedSteps === 'function' ? this.orderedSteps() : []): Array<{ label: string; value: number | null }> {
    const options: Array<{ label: string; value: number | null }> = [];

    // 1. At the end (default when targetInsertionOrder is null)
    const nextOrder = list.length + 1;
    options.push({
      label: `At the end of pipeline (Step ${nextOrder < 10 ? '0' + nextOrder : nextOrder})`,
      value: null,
    });

    // 2. At the beginning
    if (list.length > 0) {
      options.push({
        label: `At the beginning (Insert as Step 01 - before ${list[0].step_name})`,
        value: 1,
      });
    }

    // 3. Between each consecutive step
    for (let i = 0; i < list.length - 1; i++) {
      const cur = list[i];
      const next = list[i + 1];
      const curNum = i + 1;
      const nextNum = i + 2;
      const targetPos = i + 2;
      options.push({
        label: `Between Step ${curNum < 10 ? '0' + curNum : curNum} (${cur.step_name}) and Step ${nextNum < 10 ? '0' + nextNum : nextNum} (${next.step_name})`,
        value: targetPos,
      });
    }

    return options;
  }

  getOrderedSteps(stepsList: ProjectStep[] = typeof this.steps === 'function' ? this.steps() : []): ProjectStep[] {
    return [...stepsList].sort((a, b) => {
      const orderA = a.step_order !== undefined && a.step_order !== null ? a.step_order : (a.step_number ?? 0);
      const orderB = b.step_order !== undefined && b.step_order !== null ? b.step_order : (b.step_number ?? 0);
      if (orderA !== orderB) return orderA - orderB;
      return (a.id ?? 0) - (b.id ?? 0);
    });
  }

  protected readonly placementOptions = computed(() => this.getPlacementOptions());

  protected readonly catalogCategories = computed(() => {
    const list: Array<{ label: string; count: number }> = [
      { label: 'All', count: this.allCatalogForms.length },
    ];
    for (const cat of FORM_POPUP_CATEGORIES) {
      const count = this.allCatalogForms.filter(
        (f) => getFormPopupCategory(f) === cat,
      ).length;
      list.push({ label: cat, count });
    }
    return list;
  });

  // ── Step Form Inputs Popup (GET, POST, PUT, DELETE) ───────────────
  protected readonly stepFormModalVisible = signal<boolean>(false);
  protected readonly selectedStepForForm = signal<ProjectStep | null>(null);
  protected readonly selectedDefForForm = signal<FormDefinition | null>(null);
  protected readonly projectIdNumber = computed(
    () => Number(this.route.snapshot.paramMap.get('projectId')) || 0,
  );

  // ── Delete Step Confirmation Dialog Signals ──────────────────────
  protected readonly deleteStepDialogVisible = signal<boolean>(false);
  protected readonly stepToDelete = signal<ProjectStep | null>(null);
  protected readonly isDeletingStep = signal<boolean>(false);

  protected readonly filteredCatalog = computed(() => {
    const q = this.catalogSearch().toLowerCase().trim();
    const cat = this.selectedCategory();
    return this.allCatalogForms
      .filter((f) => {
        const popupCat = getFormPopupCategory(f);
        const matchCat =
          cat === 'All' ||
          popupCat === cat ||
          f.category === cat;
        const matchQuery =
          !q ||
          f.name.toLowerCase().includes(q) ||
          f.formCode.toLowerCase().includes(q) ||
          f.description.toLowerCase().includes(q);
        return matchCat && matchQuery;
      })
      .sort((a, b) => {
        if (cat !== 'All') {
          return getFormPopupOrder(a) - getFormPopupOrder(b);
        }
        const catOrderA = FORM_POPUP_CATEGORIES.indexOf(getFormPopupCategory(a));
        const catOrderB = FORM_POPUP_CATEGORIES.indexOf(getFormPopupCategory(b));
        if (catOrderA !== catOrderB) {
          return catOrderA - catOrderB;
        }
        return getFormPopupOrder(a) - getFormPopupOrder(b);
      });
  });

  protected clearCatalogSearch(): void {
    this.catalogSearch.set('');
  }

  protected resetCatalogFilters(): void {
    this.catalogSearch.set('');
    this.selectedCategory.set('All');
  }

  // ── Step Remarks Dialog Signal ────────────────────────────────────
  protected readonly selectedStepForRemarks = signal<ProjectStep | null>(null);
  protected readonly remarksDialogVisible = signal<boolean>(false);
  protected readonly newTimelineRemark = signal<string>('');

  // ── KPI Derived Signals ────────────────────────────────────────────
  protected readonly completedCount = computed(
    () => this.steps().filter((s) => s.status === 'completed').length,
  );

  protected readonly progressPercent = computed(() =>
    this.steps().length ? Math.round((this.completedCount() / this.steps().length) * 100) : 0,
  );

  protected readonly activeStep = computed<ProjectStep | null>(() => {
    const list = this.steps();
    if (!list.length) return null;
    const inProg = list.find((s) => s.status === 'in_progress');
    if (inProg) return inProg;
    const firstPending = list.find((s) => s.status === 'pending');
    if (firstPending) return firstPending;
    return list[list.length - 1] ?? null;
  });

  protected readonly projectCode = computed(() => {
    const p = this.project();
    if (!p) return 'PRJ';
    if (p.project_code) return p.project_code;
    return `PRJ-${p.id < 10 ? '0' + p.id : p.id}`;
  });

  // ── Filtered Steps for Dashboard ──────────────────────────────────
  protected readonly filteredSteps = computed(() => {
    let list = this.steps();
    const status = this.activeStatusFilter();
    const query = this.searchQuery().toLowerCase().trim();

    // Status Filter
    if (status === 'completed') {
      list = list.filter((s) => s.status === 'completed');
    } else if (status === 'in_progress') {
      list = list.filter((s) => s.status === 'in_progress');
    } else if (status === 'pending') {
      list = list.filter((s) => s.status === 'pending' || s.status === 'skipped');
    }

    // Search Query Filter
    if (query) {
      list = list.filter(
        (s) =>
          s.step_name.toLowerCase().includes(query) ||
          (s.description && s.description.toLowerCase().includes(query)) ||
          `step ${s.step_number}`.includes(query) ||
          `${s.step_number}` === query,
      );
    }

    return [...list].sort((a, b) => {
      const orderA = a.step_order !== undefined && a.step_order !== null ? a.step_order : (a.step_number ?? 0);
      const orderB = b.step_order !== undefined && b.step_order !== null ? b.step_order : (b.step_number ?? 0);
      if (orderA !== orderB) return orderA - orderB;
      return (a.id ?? 0) - (b.id ?? 0);
    });
  });

  // ── Ordered Steps (Kept One by One as Added by Client) ────────────
  protected readonly orderedSteps = computed(() => this.getOrderedSteps());
  protected readonly trackStep = getStepTrackKey;

  ngOnInit(): void {
    this.loadProjectAndSteps();
  }

  protected loadProjectAndSteps(): void {
    if (this.isFetchingData) {
      return;
    }

    const id = Number(this.route.snapshot.paramMap.get('projectId'));
    if (!id) {
      this.error.set('Invalid project ID.');
      this.loading.set(false);
      return;
    }

    this.isFetchingData = true;
    this.loading.set(true);
    this.error.set(null);

    // Clean, production-ready architecture:
    // 1. Fetch only this specific project: GET /api/v1/projects/:id
    // 2. Fetch the project pipeline steps: GET /api/v1/projects/:id/steps
    // No redundant calls to GET /api/v1/projects (loading all projects)
    // No separate ad-hoc calls to GET /api/v1/customer-queries (all step info lives on step.data)
    forkJoin({
      project: this.projectService.getProjectById(id).pipe(
        catchError(() => of(null)),
      ),
      steps: this.projectStepService.getSteps(id).pipe(
        catchError(() => of([] as ProjectStep[])),
      ),
    })
      .pipe(
        finalize(() => {
          this.loading.set(false);
          this.isFetchingData = false;
        }),
      )
      .subscribe({
        next: ({ project, steps }) => {
          if (!project) {
            this.error.set('Failed to load project details.');
            return;
          }
          this.project.set(project);
          this.steps.set(steps || []);
          this.loadCustomerAndSupplier(project);
        },
        error: () => {
          this.error.set('Failed to load project pipeline. Please verify backend connection.');
        },
      });
  }

  private loadCustomerAndSupplier(p: Project): void {
    // If project already contains customer_name & supplier_name, don't make redundant API calls
    if (p.customer_id && !p.customer_name) {
      this.customerService.getCustomerById(p.customer_id).subscribe({
        next: (cust) => this.customer.set(cust),
        error: () => {/* fallback gracefully */ },
      });
    }
    if (p.supplier_id && !p.supplier_name) {
      this.supplierService.getSupplierById(p.supplier_id).subscribe({
        next: (supp) => this.supplier.set(supp),
        error: () => {/* fallback gracefully */ },
      });
    }
  }

  protected goBack(): void {
    this.router.navigate(['/projects']);
  }

  protected getProjectStatusLabel(status?: string): string {
    return getProjectStatusLabel(status);
  }

  protected onProjectStatusChange(nextStatus: ProjectStatus): void {
    const p = this.project();
    if (!p) return;
    const normalized = normalizeProjectStatus(nextStatus);
    const previous = normalizeProjectStatus(p.status);
    if (normalized === previous) return;

    this.updatingProjectStatus.set(true);
    this.project.set({ ...p, status: normalized });

    const payload: ProjectUpdateInput = {
      project_title: p.project_title,
      project_code: p.project_code,
      nickname: p.nickname || p.project_nickname,
      customer_id: p.customer_id,
      supplier_id: p.supplier_id,
      status: normalized,
      total_margin: p.total_margin,
    };

    this.projectService
      .updateProject(p.id, payload)
      .pipe(finalize(() => this.updatingProjectStatus.set(false)))
      .subscribe({
        next: (updated) => {
          this.project.set({
            ...p,
            ...updated,
            status: normalizeProjectStatus(updated?.status ?? normalized),
          });
          this.messageService?.add({
            severity: 'success',
            summary: 'Status Updated',
            detail: `${p.project_title} marked as ${getProjectStatusLabel(normalized)}.`,
          });
        },
        error: () => {
          this.project.set({ ...p, status: previous });
          this.messageService?.add({
            severity: 'error',
            summary: 'Status Update Failed',
            detail: 'Failed to update project status. Please try again.',
          });
        },
      });
  }

  protected isStepClickable(stepOrNumber: ProjectStep | number): boolean {
    return true;
  }

  protected extractStepData(step: ProjectStep): Record<string, unknown> {
    const rootData: Record<string, unknown> = { ...(step as unknown as Record<string, unknown>) };
    let nestedData: Record<string, unknown> = {};
    if (step.data) {
      if (typeof step.data === 'object' && !Array.isArray(step.data)) {
        nestedData = step.data as Record<string, unknown>;
      } else if (typeof step.data === 'string') {
        try {
          const parsed = JSON.parse(step.data);
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            nestedData = parsed as Record<string, unknown>;
          }
        } catch {
          nestedData = {};
        }
      }
    }
    return { ...rootData, ...nestedData };
  }

  protected isCustomerQueryStep(step: ProjectStep): boolean {
    return resolveStepFormCode(step) === 'FORM_08_CUSTOMER_QUERY';
  }

  protected navigateToStep(stepOrNumber: ProjectStep | number): void {
    const pId = this.projectIdNumber();
    if (!pId) return;

    const step =
      typeof stepOrNumber === 'number'
        ? (typeof this.steps === 'function' ? this.steps() : []).find(
            (s) => s.step_number === stepOrNumber || s.id === stepOrNumber,
          )
        : stepOrNumber;

    const formCode = step
      ? resolveStepFormCode(step)
      : typeof stepOrNumber === 'number'
        ? resolveStepFormCode({ step_number: stepOrNumber })
        : undefined;

    if (formCode) {
      this.router.navigate(['/projects', pId, 'forms', formCode]);
    } else {
      const stepNum = typeof stepOrNumber === 'number' ? stepOrNumber : (step?.step_number || 1);
      this.router.navigate(['/projects', pId, 'step-entries', stepNum]);
    }
  }

  protected openStepFormPopup(step: ProjectStep): void {
    this.navigateToStep(step);
  }

  protected continueActiveStep(): void {
    const active = this.activeStep();
    if (active) {
      this.navigateToStep(active);
    } else if (this.steps().length > 0) {
      this.navigateToStep(this.steps()[0]);
    } else {
      this.openAddStepModal();
    }
  }

  protected openAddStepModal(category?: string, targetOrder?: number | null): void {
    if (category) {
      const matched = this.allCatalogForms.find(
        (f) =>
          f.popupCategory === category ||
          f.category === category ||
          getFormPopupCategory(f) === category ||
          (f.popupCategory && category.toLowerCase().includes(f.popupCategory.toLowerCase())),
      );
      if (matched) {
        this.selectedCategory.set(matched.popupCategory || getFormPopupCategory(matched));
      }
    }
    this.targetInsertionOrder.set(targetOrder !== undefined ? targetOrder : null);
    this.addStepModalVisible.set(true);
  }

  protected onSelectCatalogForm(form: FormDefinition): void {
    // Close catalog modal
    this.addStepModalVisible.set(false);

    const pId = this.projectIdNumber();
    if (!pId) return;

    // Open Step Form Inputs Dialog directly to attach form to this project
    this.selectedStepForForm.set(null);
    this.selectedDefForForm.set(form);
    this.stepFormModalVisible.set(true);
  }

  protected onStepSaved(savedStep: ProjectStep): void {
    const targetOrder = this.targetInsertionOrder();
    // 1. Safely update local state optimistically (without overwriting steps of different forms)
    this.applyLocalStepUpdate(savedStep, targetOrder);
    this.targetInsertionOrder.set(null);

    // 2. Refresh authoritative step pipeline from backend immediately
    const pId = this.projectIdNumber();
    if (pId) {
      if (savedStep.id) {
        this.projectStepService.registerStepInsertion(pId, savedStep.id, targetOrder);
      }
      this.projectStepService.getSteps(pId).subscribe({
        next: (steps) => {
          if (steps && steps.length > 0) {
            this.steps.set(steps);
          }
        },
      });
    }
  }

  private applyLocalStepUpdate(savedStep: ProjectStep, targetOrder?: number | null): void {
    this.steps.update((cur) => {
      const existingIdx = cur.findIndex((s) => {
        const isSameForm = !s.form_code || !savedStep.form_code || s.form_code === savedStep.form_code;
        if (s.id && savedStep.id && s.id === savedStep.id && isSameForm) {
          return true;
        }
        return false;
      });

      const list = [...cur];
      if (existingIdx >= 0) {
        list[existingIdx] = savedStep;
        return list;
      }

      const effectiveOrder = targetOrder ?? savedStep.step_order ?? savedStep.step_number;
      if (
        effectiveOrder !== undefined &&
        effectiveOrder !== null &&
        effectiveOrder >= 1 &&
        effectiveOrder <= list.length
      ) {
        list.splice(effectiveOrder - 1, 0, savedStep);
      } else {
        list.push(savedStep);
      }

      return list.map((s, idx) => ({
        ...s,
        step_order: idx + 1,
        step_number: idx + 1,
      }));
    });
  }

  protected onStepDeleted(stepId: number): void {
    const editingStep = this.selectedStepForForm();
    this.steps.update((cur) =>
      removeStepFromList(cur, stepId, { editingStep, matchLegacyWithoutId: true }),
    );
    this.selectedStepForForm.set(null);
    const pId = this.projectIdNumber();
    if (pId) {
      this.projectStepService.getSteps(pId).subscribe({
        next: (steps) => {
          if (steps) {
            this.steps.set(steps);
          }
        },
      });
    }
  }

  protected removeStep(step: ProjectStep, event: Event): void {
    event.stopPropagation();
    this.promptDeleteStep(step);
  }

  protected promptDeleteStep(step: ProjectStep): void {
    this.stepToDelete.set(step);
    this.deleteStepDialogVisible.set(true);
  }

  protected cancelDeleteStep(): void {
    this.deleteStepDialogVisible.set(false);
    this.stepToDelete.set(null);
    this.isDeletingStep.set(false);
  }

  protected confirmDeleteStep(): void {
    if (typeof this.isDeletingStep === 'function' && this.isDeletingStep()) return;

    const step = this.stepToDelete();
    const projectId = this.projectIdNumber();
    if (!step || !projectId) {
      this.cancelDeleteStep();
      return;
    }

    const stepId = resolveStepEntityId(step);
    if (stepId === null) {
      this.steps.update((cur) =>
        removeStepFromList(cur, step, { matchLegacyWithoutId: true }),
      );
      this.cancelDeleteStep();
      return;
    }

    this.isDeletingStep.set(true);

    this.projectStepService
      .removeStep(projectId, stepId)
      .pipe(finalize(() => this.isDeletingStep.set(false)))
      .subscribe({
        next: () => {
          this.steps.update((cur) =>
            removeStepFromList(cur, step, { matchLegacyWithoutId: true }),
          );
          this.messageService?.add({
            severity: 'success',
            summary: 'Step Removed',
            detail: `${step.step_name} has been removed from the project pipeline.`,
          });
          this.cancelDeleteStep();
          this.projectStepService.getSteps(projectId).subscribe({
            next: (steps) => {
              if (steps) {
                this.steps.set(steps);
              }
            },
          });
        },
        error: () => {
          this.messageService?.add({
            severity: 'error',
            summary: 'Delete Failed',
            detail: 'Could not remove step. Please try again.',
          });
        },
      });
  }

  protected setStatusFilter(status: TimelineStatusFilter): void {
    this.activeStatusFilter.set(status);
  }

  protected setViewMode(mode: TimelineViewMode): void {
    this.viewMode.set(mode);
  }

  protected onSearchInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.searchQuery.set(input.value);
  }

  protected clearSearch(): void {
    this.searchQuery.set('');
  }

  // ── Step Remarks Support ──────────────────────────────────────────
  protected getStepRemarks(step: ProjectStep): FormattedStepRemark[] {
    const list: FormattedStepRemark[] = [];
    let seq = 1;

    if (step.remarks && Array.isArray(step.remarks)) {
      for (const r of step.remarks) {
        if (r && r.remark && r.remark.trim()) {
          const rawUser = r.user || (r.user_id ? `User #${r.user_id}` : undefined);
          const isPlaceholder = !r.user || r.user === 'string string' || !r.user.trim();
          const displayUser = isPlaceholder
            ? (r.user_id ? `Admin (User #${r.user_id})` : 'Audit Member')
            : (r.user?.trim() || 'Audit Member');
          const initials = this.extractInitials(displayUser);

          list.push({
            id: r.id,
            sequence: seq++,
            remark: r.remark.trim(),
            user: rawUser,
            displayUser,
            userInitials: initials,
            userId: r.user_id,
            date: r.created_at ? formatDisplayDate(r.created_at, 'dd-MM-yyyy HH:mm') : undefined,
            source: 'audit',
          });
        }
      }
    }

    if (step.data && typeof step.data === 'object' && Array.isArray((step.data as Record<string, unknown>)['remarks'])) {
      const dataRemarks = (step.data as Record<string, unknown>)['remarks'] as unknown[];
      for (const dr of dataRemarks) {
        if (typeof dr === 'string' && dr.trim()) {
          const trimmed = dr.trim();
          if (!list.some((item) => item.remark === trimmed)) {
            list.push({
              sequence: seq++,
              remark: trimmed,
              user: 'Form Entry',
              displayUser: 'Step Data Log',
              userInitials: 'SD',
              source: 'data',
            });
          }
        } else if (dr && typeof dr === 'object') {
          const rec = dr as Record<string, unknown>;
          const text = String(rec['remark'] ?? rec['text'] ?? '').trim();
          const rawUserId = rec['user_id'];
          const userId =
            rawUserId != null && String(rawUserId).trim() !== '' && !isNaN(Number(rawUserId))
              ? Number(rawUserId)
              : undefined;
          if (text && !list.some((item) => item.remark === text && (item.userId === userId || item.userId == null || userId == null))) {
            const rawUser =
              (typeof rec['user'] === 'string' && rec['user'].trim() ? rec['user'].trim() : undefined) ||
              (userId ? `User #${userId}` : undefined);
            const displayUser = rawUser && rawUser !== 'string string'
              ? rawUser
              : userId
                ? `Admin (User #${userId})`
                : 'Audit Member';
            list.push({
              id: typeof rec['id'] === 'number' ? rec['id'] : undefined,
              sequence: seq++,
              remark: text,
              user: rawUser,
              displayUser,
              userInitials: this.extractInitials(displayUser),
              userId,
              date: typeof rec['created_at'] === 'string' ? formatDisplayDate(rec['created_at'], 'dd-MM-yyyy HH:mm') : undefined,
              source: 'data',
            });
          }
        }
      }
    }
    return list;
  }

  private extractInitials(name: string): string {
    if (!name) return 'ST';
    const clean = name.replace(/[^a-zA-Z0-9\s]/g, '').trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    if (parts.length === 1 && parts[0].length >= 2) {
      return parts[0].slice(0, 2).toUpperCase();
    }
    return (name[0] || 'ST').toUpperCase();
  }

  protected getRemarksCount(step: ProjectStep): number {
    return this.getStepRemarks(step).length;
  }

  protected openRemarksDialog(step: ProjectStep, event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    this.selectedStepForRemarks.set(step);
    this.newTimelineRemark.set('');
    this.remarksDialogVisible.set(true);
  }

  protected addTimelineRemark(step: ProjectStep): void {
    const text = this.newTimelineRemark().trim();
    if (!text) return;

    const session = getCurrentUserFromStorage();
    const userName = session?.user || 'Audit Member';

    const newRemark: ProjectStepRemark = {
      remark: text,
      user: userName,
      ...(session?.user_id !== undefined ? { user_id: session.user_id } : {}),
      created_at: new Date().toISOString(),
    };

    const currentRemarks = Array.isArray(step.remarks) ? [...step.remarks] : [];
    const updatedRemarks = [...currentRemarks, newRemark];
    const updatedData: Record<string, unknown> = {
      ...(step.data || {}),
      remarks: serializeStepRemarks(updatedRemarks, session),
    };
    const updatedStep: ProjectStep = {
      ...step,
      data: updatedData,
      remarks: updatedRemarks,
    };

    this.selectedStepForRemarks.set(updatedStep);
    this.onStepSaved(updatedStep);
    this.newTimelineRemark.set('');

    const pid = this.projectIdNumber();
    if (pid && step.id) {
      this.projectStepService.updateStep(pid, step.id, updatedData, step.status, step.progress_percentage).subscribe({
        error: (e) => console.warn('Could not persist timeline remark to backend:', e),
      });
    }

    this.messageService?.add({
      severity: 'success',
      summary: 'Remark Recorded',
      detail: 'New remark saved to timeline.',
    });
  }

  protected getStepDataBadges(step: ProjectStep): StepDataBadge[] {
    const badges: StepDataBadge[] = [];
    const d = this.extractStepData(step);
    const isQuery = this.isCustomerQueryStep(step);

    // ── 1. ACTUAL CUSTOMER QUERY DETAILS (Standard Indigo Format for Managers) ──
    if (isQuery) {
      // Query Reference / Number
      const qRef = d['query_no'] || d['query_reference'];
      if (qRef) {
        badges.push({
          icon: 'pi pi-hashtag',
          label: `Query #${qRef}`,
          type: 'query',
          tooltip: `Customer Query Reference: ${qRef}`,
        });
      }

      // Customer / Client Name
      const custName = d['customer_name'] || d['client_name'] || d['organization_name'];
      if (custName) {
        const rawCust = String(custName).trim();
        const cleanCust = rawCust.length > 24 ? rawCust.slice(0, 22) + '…' : rawCust;
        badges.push({
          icon: 'pi pi-user',
          label: cleanCust,
          type: 'query',
          tooltip: `Customer: ${rawCust}`,
        });
      }

      // Material Requirements / Scope Items
      if (Array.isArray(d['items']) && d['items'].length > 0) {
        const items = d['items'] as Record<string, unknown>[];
        if (items.length === 1 && items[0]['description']) {
          const rawDesc = String(items[0]['description']).trim();
          const cleanDesc = rawDesc.length > 26 ? rawDesc.slice(0, 24) + '…' : rawDesc;
          badges.push({
            icon: 'pi pi-question-circle',
            label: `Req: ${cleanDesc}`,
            type: 'query',
            tooltip: `Customer Requirement: ${rawDesc}`,
          });
        } else {
          badges.push({
            icon: 'pi pi-question-circle',
            label: `${items.length} Requirements`,
            type: 'query',
            tooltip: `${items.length} requirements queried by customer`,
          });
        }
      }
    }

    // ── 2. PRE-QUALIFICATION BID (PQB) & TENDER IDENTIFIERS (Standard Blue Format) ──
    const pqbNo = d['pqb_no'] || d['pqb_number'];
    if (pqbNo) {
      badges.push({
        icon: 'pi pi-file-check',
        label: `PQB #${pqbNo}`,
        type: 'tender',
        tooltip: `Pre-Qualification Bid No: ${pqbNo}`,
      });
    }

    const tenderNo = d['tender_enquiry_no'] || d['tender_no'] || d['tender_ref_no'];
    if (tenderNo) {
      badges.push({
        icon: 'pi pi-briefcase',
        label: `Tender #${tenderNo}`,
        type: 'tender',
        tooltip: `Tender Enquiry No: ${tenderNo}`,
      });
    }

    if (d['corrigendum_no']) {
      badges.push({
        icon: 'pi pi-sync',
        label: `Corrigendum #${d['corrigendum_no']}`,
        type: 'tender',
      });
    }

    if (d['total_no_corrigendum_issued'] !== undefined && d['total_no_corrigendum_issued'] !== null) {
      const c = Number(d['total_no_corrigendum_issued']);
      if (c > 0) {
        badges.push({
          icon: 'pi pi-sync',
          label: `${c} Corrigend${c === 1 ? 'um' : 'a'}`,
          type: 'tender',
          tooltip: `${c} corrigendum notices recorded`,
        });
      }
    }

    if (d['eoi_no']) {
      badges.push({
        icon: 'pi pi-compass',
        label: `EOI #${d['eoi_no']}`,
        type: 'tender',
      });
    }

    // ── 3. PURCHASE ORDERS (Corporate Purple Format) ──
    const poNum = d['po_no'];
    if (poNum) {
      badges.push({
        icon: 'pi pi-shopping-bag',
        label: `PO #${poNum}`,
        type: 'order',
        tooltip: `Purchase Order Number: ${poNum}`,
      });
    }

    // ── 4. RFQ & SOURCING (Warm Amber Format) ──
    if (d['supplier_contacted'] === true) {
      badges.push({
        icon: 'pi pi-check-circle',
        label: 'Supplier Contacted',
        type: 'rfq',
      });
    }

    if (d['quotation_no']) {
      badges.push({
        icon: 'pi pi-tag',
        label: `Quote #${d['quotation_no']}`,
        type: 'rfq',
      });
    }

    // ── 5. INVOICES & FINANCE (Emerald Format) ──
    const invNum = d['invoice_no'] || d['payment_against_invoice_no'];
    if (invNum) {
      badges.push({
        icon: 'pi pi-receipt',
        label: `Inv #${invNum}`,
        type: 'finance',
        tooltip: `Invoice Number: ${invNum}`,
      });
    }

    if (d['nac_no']) {
      badges.push({
        icon: 'pi pi-verified',
        label: `NAC #${d['nac_no']}`,
        type: 'finance',
        tooltip: `Notification of Award of Contract: ${d['nac_no']}`,
      });
    }

    // ── 6. LOGISTICS & CUSTOMS (Cyan Format) ──
    const boeNum = d['bill_of_entry_no'];
    if (boeNum) {
      badges.push({
        icon: 'pi pi-shield',
        label: `BOE #${boeNum}`,
        type: 'logistics',
        tooltip: `Bill of Entry: ${boeNum}`,
      });
    }

    const dcNum = d['delivery_challan_no'];
    if (dcNum) {
      badges.push({
        icon: 'pi pi-truck',
        label: `DC #${dcNum}`,
        type: 'logistics',
        tooltip: `Delivery Challan: ${dcNum}`,
      });
    }

    // ── 7. SCOPE ITEMS (For Non-Query steps with line items) ──
    if (!isQuery && Array.isArray(d['items']) && d['items'].length > 0) {
      const items = d['items'] as Record<string, unknown>[];
      if (items.length === 1 && items[0]['description']) {
        const rawDesc = String(items[0]['description']).trim();
        const cleanDesc = rawDesc.length > 26 ? rawDesc.slice(0, 24) + '…' : rawDesc;
        badges.push({
          icon: 'pi pi-box',
          label: cleanDesc,
          type: 'items',
          tooltip: rawDesc,
        });
      } else {
        badges.push({
          icon: 'pi pi-box',
          label: `${items.length} ${items.length === 1 ? 'Item' : 'Items'}`,
          type: 'items',
          tooltip: `${items.length} scope items recorded`,
        });
      }
    }

    return badges;
  }

  protected statusLabel(status: StepStatus): string {
    const map: Record<StepStatus, string> = {
      pending: 'Pending',
      in_progress: 'In Progress',
      completed: 'Completed',
      skipped: 'Skipped',
    };
    return map[status] ?? status;
  }

  protected statusIcon(status: StepStatus): string {
    const map: Record<StepStatus, string> = {
      pending: 'pi-clock',
      in_progress: 'pi-spin pi-spinner',
      completed: 'pi-check',
      skipped: 'pi-minus',
    };
    return map[status] ?? 'pi-clock';
  }

  // ── Step Date Label Resolution ──
  protected resolveStepDateLabel(step: ProjectStep, fallbackLabel = 'Date'): string {
    const code = resolveStepFormCode(step);
    const entry = code ? STEP_DATE_LABELS[code] : undefined;
    if (typeof entry === 'function') {
      return entry(fallbackLabel);
    }
    return entry ?? fallbackLabel;
  }

  // ── Date Extraction Helper (Displays contextual business date label e.g. Query Date, RFQ Date, Cost Sheet Date) ──
  protected getStepDate(step: ProjectStep): { label: string; date: string } | null {
    const d = this.extractStepData(step);

    const priorityDatePairs: [string, string][] = [
        ['bid_submission_due_date_time', 'Due Date'],
        ['bid_opening_date_time', 'Opening Date'],
        ['pqb_closing_date_time', 'PQB Closed'],
        ['closing_date_time', 'Closing Date'],
        ['pqb_issuing_date', 'PQB Issue Date'],
        ['pqb_issue_date', 'PQB Issue Date'],
        ['due_date', 'Due Date'],
        ['query_date', 'Query Date'],
        ['request_date', 'RFQ Date'],
        ['quotation_date', 'Quotation Date'],
        ['tender_issue_date', 'Tender Date'],
        ['bid_submission_date', 'Submission Date'],
        ['po_date', 'PO Date'],
        ['order_confirmation_date', 'Confirmation Date'],
        ['proforma_invoice_date', 'PI Date'],
        ['invoice_date', 'Invoice Date'],
        ['delivery_date', 'Delivery Date'],
        ['delivery_challan_date', 'Challan Date'],
        ['packing_list_date', 'Packing List Date'],
        ['payment_date', 'Payment Date'],
        ['payment_received_date', 'Payment Date'],
        ['certificate_date', 'Warranty Date'],
        ['boe_filing_date', 'BOE Date'],
        ['duty_paid_date', 'Duty Paid Date'],
        ['eway_bill_date', 'E-Way Date'],
        ['lr_rr_awb_date', 'LR Date'],
        ['shipment_date', 'Shipment Date'],
        ['eoi_date', 'EOI Date'],
        ['nac_date', 'Award Date'],
        ['cost_sheet_date', 'Cost Sheet Date'],
        ['effective_date', 'Cost Sheet Date'],
        ['date', 'Date'],
      ];

      for (const [key, fallbackLabel] of priorityDatePairs) {
        const dateVal = d[key];
        if (dateVal && (typeof dateVal === 'string' || typeof dateVal === 'number' || dateVal instanceof Date)) {
          if (typeof dateVal === 'string' && /^\d{1,4}$/.test(dateVal.trim())) {
            continue;
          }
          const formatted = formatDisplayDate(dateVal);
          if (formatted && formatted !== '—') {
            const label = this.resolveStepDateLabel(step, fallbackLabel);
            return {
              label,
              date: formatted,
            };
          }
        }
      }

    if (step.completed_at) {
      const formatted = formatDisplayDate(step.completed_at);
      if (formatted && formatted !== '—') {
        const label = this.resolveStepDateLabel(step, 'Date');
        return {
          label,
          date: formatted,
        };
      }
    }

    return null;
  }
}

