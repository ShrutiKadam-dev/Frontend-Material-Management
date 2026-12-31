import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
} from '@angular/core';
import {
  FormArray,
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { DatePipe, DecimalPipe } from '@angular/common';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { DatePickerModule } from 'primeng/datepicker';
import { SelectModule } from 'primeng/select';
import { TooltipModule } from 'primeng/tooltip';
import { MessageService } from 'primeng/api';

import { Observable, catchError, finalize, forkJoin, map, of, Subscription, switchMap, timeout } from 'rxjs';

import { ProjectStep, ProjectStepRemark, StepStatus } from '../../../../../core/models/project-step.model';
import { FormApiService, normalizeBackendEntityToStep } from '../../../../../core/services/form-api';
import {
  FORM_CATALOG,
  FormDefinition,
  FormFieldDefinition,
  FormTableColumn,
  getFormDefinition,
  resolveStepFormCode,
} from '../../../../../core/constants/form-catalog';
import {
  CURRENCY_OPTIONS,
  getCurrencySymbol,
  parseCurrencyAmount,
  SelectOption,
} from '../../../../../core/constants/dropdown-options.constant';
import { getCurrentUserFromStorage, serializeStepRemarks } from '../../../../../core/utils/remark.utils';
import { AuthService } from '../../../../../core/services/auth';
import {
  formatDisplayDate,
  formatLocalDate,
  formatLocalDateTime,
  parseLocalDate,
  parseLocalDateTime,
  sanitizePayloadDates,
} from '../../../../../core/utils/date.utils';
import {
  applyCurrencyAndTotalsToPayload,
  calculateRowProduct,
  calculateTableTotalsWithGst,
  cleanTableItems,
  extractGstRate,
  extractStepCurrencyCode,
  getClosingDateKeyForField,
  getTableRowCellValue,
  hasGstConfigured,
  isCustomerField,
  isDateBefore,
  isNonCurrencyTableTotal,
  isProjectTitleField,
  isSupplierField,
  isTableRowEmpty,
  resolveCurrencyFieldPrefix,
  resolveDynamicFieldLabel,
  supportsCurrencySelect,
  toValidDate,
  validateDateSequence,
} from '../../../../../core/utils/form.utils';
import { unwrapLatestApiRecord } from '../../../../../core/utils/api-response.utils';
import { resolveStepEntityId } from '../../../../../core/utils/project-step.utils';
import { Project } from '../../../../../core/models/project.model';
import { Customer } from '../../../../../core/models/customer.model';
import { Supplier } from '../../../../../core/models/supplier.model';
import { ProjectService } from '../../../../../core/services/project';
import { CustomerService } from '../../../../../core/services/customer';
import { SupplierService } from '../../../../../core/services/supplier';
import { SupplierQuotationService } from '../../../../../core/services/supplier-quotation';
import { QuotationRequestService } from '../../../../../core/services/quotation-request';
import { CustomerQueryService } from '../../../../../core/services/customer-query';
import { PreQualificationBid } from '../../../../../core/models/pre-qualification-bid.model';
import { PreQualificationBidService } from '../../../../../core/services/pre-qualification-bid';
import { TechnoCommercialTenderService } from '../../../../../core/services/techno-commercial-tender';
import { ProjectStepService } from '../../../../../core/services/project-step';
import { AttachmentItem } from '../../../../../core/models/attachment.model';
import { AttachmentService, normalizeAttachmentItem } from '../../../../../core/services/attachment';
import { DocumentPreviewController } from '../../../../../shared/components/document-preview-dialog/document-preview.controller';

const CORRIGENDUM_SOURCE_FORM_CODES = new Set([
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
  'FORM_04_LTE',
  'FORM_31_BID_DOC_LTE',
  'FORM_33_STE',
  'FORM_34_BID_DOC_STE',
]);

const NAC_SOURCE_FORM_CODES = new Set([
  'FORM_34_BID_DOC_STE',
  'FORM_31_BID_DOC_LTE',
  'FORM_29_BID_DOC_TECHNO_COMMERCIAL',
  'FORM_36_BID_DOC_ICB',
  'FORM_38_BID_DOC_GTE',
  'FORM_39_BID_DOC_EOI',
  'FORM_15_BID_DOCUMENT',
]);

const CORRIGENDUM_DEFAULT_PARAMETERS: ReadonlyArray<{ sr_no: number; header: string }> = [
  { sr_no: 1, header: 'CLOSING DATE & TIME:' },
  { sr_no: 2, header: 'OPENING DATE & TIME:' },
  { sr_no: 3, header: 'QUANTITY: (TABLE)' },
  { sr_no: 4, header: 'PAYMENT TERMS:' },
  { sr_no: 5, header: 'EMD:' },
  { sr_no: 6, header: 'DELIVERY SCHEDULE:' },
  { sr_no: 7, header: 'TENDER FEE' },
  { sr_no: 8, header: 'TECHNICAL SPECIFICATION:' },
];

const CORRIGENDUM_SPEC_FIELD_MAP: ReadonlyArray<{
  sr_no: number;
  fieldKey: string;
  altKeys?: ReadonlyArray<string>;
  header: string;
  prefixRegex: RegExp;
  isDateTime?: boolean;
}> = [
  {
    sr_no: 1,
    fieldKey: 'closing_date_time',
    header: 'CLOSING DATE & TIME:',
    prefixRegex: /^CLOSING\s*DATE\s*(?:&|AND)?\s*TIME\s*:?\s*/i,
    isDateTime: true,
  },
  {
    sr_no: 2,
    fieldKey: 'opening_date_time',
    header: 'OPENING DATE & TIME:',
    prefixRegex: /^OPENING\s*DATE\s*(?:&|AND)?\s*TIME\s*:?\s*/i,
    isDateTime: true,
  },
  {
    sr_no: 4,
    fieldKey: 'payment_terms',
    header: 'PAYMENT TERMS:',
    prefixRegex: /^PAYMENT\s*TERMS\s*:?\s*/i,
  },
  {
    sr_no: 5,
    fieldKey: 'emd',
    altKeys: ['emd_amount', 'earnest_money_deposit'],
    header: 'EMD:',
    prefixRegex: /^(?:EMD|EARNEST\s*MONEY\s*DEPOSIT\s*\(EMD\))\s*:?\s*/i,
  },
  {
    sr_no: 6,
    fieldKey: 'delivery_schedule',
    header: 'DELIVERY SCHEDULE:',
    prefixRegex: /^DELIVERY\s*SCHEDULE\s*:?\s*/i,
  },
  {
    sr_no: 7,
    fieldKey: 'tender_fee',
    header: 'TENDER FEE',
    prefixRegex: /^TENDER\s*FEE\s*:?\s*/i,
  },
  {
    sr_no: 8,
    fieldKey: 'technical_specifications',
    altKeys: ['technical_specification'],
    header: 'TECHNICAL SPECIFICATION:',
    prefixRegex: /^TECHNICAL\s*SPECIFICATIONS?\s*:?\s*/i,
  },
];

const CORRIGENDUM_DATE_ROW_SPECS: Readonly<
  Record<number, { header: string; prefixRegex: RegExp }>
> = {
  1: {
    header: 'CLOSING DATE & TIME:',
    prefixRegex: /^CLOSING\s*DATE\s*(?:&|AND)?\s*TIME\s*:?\s*/i,
  },
  2: {
    header: 'OPENING DATE & TIME:',
    prefixRegex: /^OPENING\s*DATE\s*(?:&|AND)?\s*TIME\s*:?\s*/i,
  },
};

const CORRIGENDUM_FETCH_BUTTON_LABELS: Readonly<Record<string, string>> = {
  FORM_03_CORRIGENDUM: 'Fetch from Latest Corrigendum',
  FORM_39_BID_DOC_EOI: 'Fetch from Bid Doc EOI',
  FORM_38_BID_DOC_GTE: 'Fetch from Bid Doc GTE',
  FORM_37_GTE: 'Fetch from GTE',
  FORM_36_BID_DOC_ICB: 'Fetch from Bid Doc ICB',
  FORM_35_ICB: 'Fetch from ICB',
  FORM_29_BID_DOC_TECHNO_COMMERCIAL: 'Fetch from Bid Doc Techno Commercial',
  FORM_30_TECHNO_COMMERCIAL_TENDER: 'Fetch from Techno Commercial Tender',
  FORM_13_PAC_TENDER: 'Fetch from PAC Tender',
  FORM_07_EOI: 'Fetch from EOI',
  FORM_34_BID_DOC_STE: 'Fetch from Bid Doc STE',
  FORM_31_BID_DOC_LTE: 'Fetch from Bid Doc LTE',
  FORM_02_PQB_BID_DOCUMENT: 'Fetch from Bid Doc PQB',
  FORM_04_LTE: 'Fetch from LTE',
  FORM_33_STE: 'Fetch from STE',
};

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
  FORM_01_PQB: 10,
};

const CORRIGENDUM_REF_NAME_RULES: ReadonlyArray<readonly [RegExp, string]> = [
  [/\b(?:BID|DOC)\b.*\bGTE\b|\bGTE\b.*\b(?:BID|DOC)\b/i, 'Bid Document - Global Tender Enquiry (GTE)'],
  [/\b(?:BID|DOC)\b.*\bICB\b|\bICB\b.*\b(?:BID|DOC)\b/i, 'Bid Document - International Competitive Bidding (ICB)'],
  [/\b(?:BID|DOC)\b.*\b(?:TECHNO|COMMERCIAL)\b/i, 'Bid Document - Techno Commercial Tender'],
  [/\b(?:BID|DOC)\b.*\bSTE\b/i, 'Bid Document - Single Tender Enquiry (STE)'],
  [/\b(?:BID|DOC)\b.*\bLTE\b/i, 'Bid Document - Limited Tender Enquiry (LTE)'],
  [/\b(?:BID|DOC)\b.*\bEOI\b|\bEOI\b.*\b(?:BID|DOC)\b/i, 'Bid Document - EOI'],
  [/\b(?:BID|DOC)\b.*\bPQB\b/i, 'Bid Document for PQB'],
  [/\b(?:GTE|GLOBAL\s+TENDER)\b/i, 'Global Tender Enquiry (GTE)'],
  [/\b(?:ICB|INTERNATIONAL)\b/i, 'International Competitive Bidding (ICB)'],
  [/\b(?:TECHNO|COMMERCIAL)\b/i, 'Techno Commercial Tender'],
  [/\bPAC\b/i, 'PAC Tender'],
  [/\b(?:EOI|EXPRESSION)\b/i, 'Expression of Interest (EOI)'],
  [/\b(?:LTE|LIMITED)\b/i, 'Limited Tender Enquiry (LTE)'],
  [/\b(?:STE|SINGLE)\b/i, 'Single Tender Enquiry (STE)'],
  [/\b(?:PQB|PRE-QUALIFICATION)\b/i, 'National Pre-Qualification Bid (PQB)'],
];

export interface CorrigendumQuantityItem {
  id?: number | string;
  sr_no: number;
  original_description: string;
  original_quantity: number | null;
  original_unit: string;
  corrigendum_description: string;
  corrigendum_quantity: number | null;
  corrigendum_unit: string;
  is_new?: boolean;
}

@Component({
  selector: 'app-step-form-dialog',
  imports: [
    FormsModule,
    ReactiveFormsModule,
    DialogModule,
    ButtonModule,
    InputTextModule,
    TextareaModule,
    DatePickerModule,
    SelectModule,
    TooltipModule,
    DatePipe,
    DecimalPipe,
  ],
  templateUrl: './step-form-dialog.html',
  styleUrl: './step-form-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StepFormDialog {
  private readonly formApiService = inject(FormApiService);
  private readonly messageService = inject(MessageService);
  private readonly projectService = inject(ProjectService, { optional: true });
  private readonly customerService = inject(CustomerService, { optional: true });
  private readonly supplierService = inject(SupplierService, { optional: true });
  private readonly supplierQuotationService = inject(SupplierQuotationService, { optional: true });
  private readonly quotationRequestService = inject(QuotationRequestService, { optional: true });
  private readonly customerQueryService = inject(CustomerQueryService, { optional: true });
  private readonly preQualificationBidService = inject(PreQualificationBidService, { optional: true });
  private readonly technoCommercialTenderService = inject(TechnoCommercialTenderService, { optional: true });
  private readonly projectStepService = inject(ProjectStepService);
  private readonly attachmentService = inject(AttachmentService, { optional: true });
  private readonly authService = inject(AuthService, { optional: true });
  private readonly cdr = inject(ChangeDetectorRef);

  readonly fetchingSupplierQuotation = signal<boolean>(false);
  readonly fetchingSupplierQuotationSource = signal<boolean>(false);
  readonly supplierQuotationLinkedStep = signal<ProjectStep | null>(null);
  readonly fetchingRfqSource = signal<boolean>(false);
  readonly fetchingNationalPqb = signal<boolean>(false);
  readonly pqbAutoPatched = signal<boolean>(false);
  readonly fetchingPreviousStep = signal<boolean>(false);

  // ── Inputs & Two-Way Model ──────────────────────────────────────────
  readonly visible = model<boolean>(false);
  readonly projectId = input.required<number>();
  readonly step = input<ProjectStep | null>(null);
  readonly formDefinition = input<FormDefinition | null>(null);
  readonly projectCode = input<string>('');
  readonly projectTitle = input<string>('');
  readonly customerName = input<string>('');
  readonly supplierName = input<string>('');
  readonly existingSteps = input<ProjectStep[] | null>(null);
  readonly targetStepOrder = input<number | undefined>(undefined);

  private isResolvingCorrigendum = false;

  // ── Fallback Metadata State (when inputs are not provided) ──────────
  readonly fallbackProject = signal<Project | null>(null);
  readonly fallbackCustomer = signal<Customer | null>(null);
  readonly fallbackSupplier = signal<Supplier | null>(null);

  readonly effectiveProjectTitle = computed(
    () => this.projectTitle() || this.fallbackProject()?.project_title || '',
  );
  readonly effectiveCustomerName = computed(
    () =>
      this.customerName() ||
      this.fallbackCustomer()?.name ||
      this.fallbackProject()?.customer_name ||
      '',
  );
  readonly effectiveSupplierName = computed(
    () =>
      this.supplierName() ||
      this.fallbackSupplier()?.name ||
      this.fallbackProject()?.supplier_name ||
      '',
  );

  // ── Outputs ─────────────────────────────────────────────────────────
  readonly stepSaved = output<ProjectStep>();
  readonly stepDeleted = output<number>();

  // ── Component State ─────────────────────────────────────────────────
  readonly loading = signal<boolean>(false);
  readonly saving = signal<boolean>(false);
  readonly deleting = signal<boolean>(false);
  readonly deleteConfirmVisible = signal<boolean>(false);

  readonly resolvedDef = signal<FormDefinition | null>(null);
  readonly formGroup = signal<FormGroup>(new FormGroup({}));
  readonly isFormInvalid = signal<boolean>(false);
  private formStatusSub?: Subscription;
  private readonly destroyRef = inject(DestroyRef, { optional: true });

  readonly tableFormArray = signal<FormArray<FormGroup>>(new FormArray<FormGroup>([]));
  readonly uploadedFiles = signal<AttachmentItem[]>([]);
  readonly previewCtrl = new DocumentPreviewController(
    () => this.attachmentService,
    () => this.messageService,
    this.destroyRef,
  );
  readonly stepRemarks = signal<ProjectStepRemark[]>([]);
  readonly newRemarkInput = signal<string>('');

  // ── Active Navigation Tab in Popup ──────────────────────────────────
  readonly activeTab = signal<'fields' | 'table' | 'uploads' | 'remarks'>('fields');

  // ── Derived Signals ─────────────────────────────────────────────────
  readonly isEditMode = computed(() => !!this.step());
  readonly currentUser = computed(() => {
    const session = this.authService?.session?.();
    if (session?.user) {
      const name =
        typeof session.user.name === 'string' && session.user.name.trim()
          ? session.user.name.trim()
          : undefined;
      const uid =
        session.user.id != null &&
        String(session.user.id).trim() !== '' &&
        !isNaN(Number(session.user.id))
          ? Number(session.user.id)
          : undefined;
      return { user: name, user_id: uid };
    }
    return getCurrentUserFromStorage();
  });

  checkSaveDisabled(): boolean {
    if (this.saving() || this.deleting() || this.loading()) {
      return true;
    }
    return Boolean(this.isFormInvalid?.());
  }

  readonly isSaveDisabled = computed(() => this.checkSaveDisabled());

  readonly modalTitle = computed(() => {
    const s = this.step();
    const def = this.resolvedDef();
    if (s) {
      return `Edit Step ${s.step_number}: ${s.step_name}`;
    }
    return def ? `Attach Form: ${def.name}` : 'Form Details';
  });


  readonly tableVersion = signal<number>(0);
  readonly formVersion = signal<number>(0);

  readonly isCostSheet = computed(() => this.resolvedDef()?.formCode === 'FORM_10_COST_SHEET');
  readonly isSupplierQuotation = computed(() => this.resolvedDef()?.formCode === 'FORM_11_SUPPLIER_QUOTATION');
  readonly isRfq = computed(() => this.resolvedDef()?.formCode === 'FORM_09_RFQ');
  readonly isPqbBidDocument = computed(() => this.resolvedDef()?.formCode === 'FORM_02_PQB_BID_DOCUMENT');
  readonly isLimitedTenderEnquiry = computed(() => this.resolvedDef()?.formCode === 'FORM_04_LTE');
  readonly isSingleTenderEnquiry = computed(() => {
    const def = this.resolvedDef();
    return resolveStepFormCode({ form_code: def?.formCode, step_name: def?.name }) === 'FORM_33_STE';
  });
  readonly isTechnoCommercialTender = computed(() => {
    const def = this.resolvedDef();
    return resolveStepFormCode({ form_code: def?.formCode, step_name: def?.name }) === 'FORM_30_TECHNO_COMMERCIAL_TENDER';
  });
  readonly technoCommercialLinkedPqbStep = signal<ProjectStep | null>(null);
  readonly fetchingTechnoCommercialPqb = signal<boolean>(false);
  readonly technoCommercialPqbSourceStepName = computed(() =>
    this.getTechnoCommercialPqbSourceStepName(),
  );
  readonly technoCommercialPqbFetchButtonLabel = computed(() =>
    this.getTechnoCommercialPqbFetchButtonLabel(),
  );
  readonly isBidDocumentTechnoCommercial = computed(() => {
    const def = this.resolvedDef();
    return resolveStepFormCode({ form_code: def?.formCode, step_name: def?.name }) === 'FORM_29_BID_DOC_TECHNO_COMMERCIAL';
  });
  readonly bidDocTechnoLinkedTenderStep = signal<ProjectStep | null>(null);
  readonly bidDocTechnoLinkedPqbBidDocStep = signal<ProjectStep | null>(null);
  readonly fetchingBidDocTechnoCommercial = signal<boolean>(false);
  readonly bidDocTechnoPqbSourceStepName = computed(() =>
    this.getBidDocTechnoPqbSourceStepName(),
  );
  readonly bidDocTechnoPqbFetchButtonLabel = computed(() =>
    this.getBidDocTechnoPqbFetchButtonLabel(),
  );
  readonly isNac = computed(() => {
    const def = this.resolvedDef();
    return resolveStepFormCode({ form_code: def?.formCode, step_name: def?.name }) === 'FORM_05_NAC';
  });
  readonly nacLinkedStep = signal<ProjectStep | null>(null);
  readonly fetchingNacData = signal<boolean>(false);
  readonly nacSourceStepName = computed(() => this.getNacSourceStepName());
  readonly nacFetchButtonLabel = computed(() => this.getNacFetchButtonLabel());
  isBidDocumentLte(): boolean {
    const def = typeof this.resolvedDef === 'function' ? this.resolvedDef() : this.resolvedDef;
    return resolveStepFormCode({ form_code: def?.formCode, step_name: def?.name }) === 'FORM_31_BID_DOC_LTE';
  }

  bidDocLteSourceStepName(): string {
    const linked = typeof this.bidDocLteLinkedStep === 'function' ? this.bidDocLteLinkedStep() : this.bidDocLteLinkedStep;
    if (linked) {
      return (
        linked.step_name ||
        (linked.form_code ? getFormDefinition(linked.form_code)?.name : null) ||
        'latest Enquiry'
      );
    }
    const isSte = typeof this.isSingleTenderEnquiryAvailable === 'function' ? this.isSingleTenderEnquiryAvailable() : false;
    if (isSte) {
      return 'latest Single Tender Enquiry (STE)';
    }
    return 'latest Limited Tender Enquiry (LTE)';
  }

  bidDocLteFetchButtonLabel(): string {
    const linked = typeof this.bidDocLteLinkedStep === 'function' ? this.bidDocLteLinkedStep() : this.bidDocLteLinkedStep;
    if (linked) {
      return resolveStepFormCode(linked) === 'FORM_33_STE' ? 'Fetch from STE' : 'Fetch from LTE';
    }
    const isSte = typeof this.isSingleTenderEnquiryAvailable === 'function' ? this.isSingleTenderEnquiryAvailable() : false;
    return isSte ? 'Fetch from STE' : 'Fetch from LTE';
  }

  isPurchaseOrder(): boolean {
    const def = typeof this.resolvedDef === 'function' ? this.resolvedDef() : this.resolvedDef;
    return resolveStepFormCode({ form_code: def?.formCode, step_name: def?.name }) === 'FORM_14_PURCHASE_ORDER';
  }

  poSourceStepName(): string {
    return this.getPoSourceStepName();
  }

  poFetchButtonLabel(): string {
    return this.getPoFetchButtonLabel();
  }

  readonly bidDocLteLinkedStep = signal<ProjectStep | null>(null);
  readonly fetchingBidDocLte = signal<boolean>(false);
  readonly isBidDocumentETender = computed(() => {
    const def = this.resolvedDef();
    return resolveStepFormCode({ form_code: def?.formCode, step_name: def?.name }) === 'FORM_41_BID_DOC_E_TENDER';
  });
  readonly bidDocETenderLinkedTenderStep = signal<ProjectStep | null>(null);
  readonly bidDocETenderLinkedCorrigendum = signal<Record<string, unknown> | null>(null);
  readonly fetchingBidDocETender = signal<boolean>(false);
  readonly bidDocETenderSourceLabel = computed(() => {
    const hasTender = Boolean(this.bidDocETenderLinkedTenderStep());
    const hasCorr = Boolean(this.bidDocETenderLinkedCorrigendum());
    if (hasTender && hasCorr) return 'E-Tender and Corrigendum';
    if (hasCorr) return 'Corrigendum';
    return 'E-Tender';
  });
  readonly bidDocETenderFetchButtonLabel = computed(() => {
    const hasTender = Boolean(this.bidDocETenderLinkedTenderStep());
    const hasCorr = Boolean(this.bidDocETenderLinkedCorrigendum());
    if (hasTender && hasCorr) return 'Fetch from E-Tender & Corrigendum';
    if (hasCorr) return 'Fetch from Corrigendum';
    return 'Fetch from E-Tender';
  });
  readonly isBidDocumentEoi = computed(() => {
    const def = this.resolvedDef();
    return resolveStepFormCode({ form_code: def?.formCode, step_name: def?.name }) === 'FORM_39_BID_DOC_EOI';
  });
  readonly bidDocEoiLinkedTenderStep = signal<ProjectStep | null>(null);
  readonly bidDocEoiLinkedCorrigendum = signal<Record<string, unknown> | null>(null);
  readonly fetchingBidDocEoi = signal<boolean>(false);
  readonly bidDocEoiSourceLabel = computed(() => {
    const hasTender = Boolean(this.bidDocEoiLinkedTenderStep());
    const hasCorr = Boolean(this.bidDocEoiLinkedCorrigendum());
    if (hasTender && hasCorr) return 'EOI and Corrigendum';
    if (hasCorr) return 'Corrigendum';
    return 'EOI';
  });
  readonly bidDocEoiFetchButtonLabel = computed(() => {
    const hasTender = Boolean(this.bidDocEoiLinkedTenderStep());
    const hasCorr = Boolean(this.bidDocEoiLinkedCorrigendum());
    if (hasTender && hasCorr) return 'Fetch from EOI & Corrigendum';
    if (hasCorr) return 'Fetch from Corrigendum';
    return 'Fetch from EOI';
  });
  readonly poLinkedStep = signal<ProjectStep | null>(null);
  readonly fetchingPoData = signal<boolean>(false);
  readonly isCorrigendum = computed(() => this.resolvedDef()?.formCode === 'FORM_03_CORRIGENDUM');
  readonly linkedTenderStep = signal<ProjectStep | null>(null);
  readonly corrigendumQuantityItems = signal<CorrigendumQuantityItem[]>([]);
  readonly corrigendumClosingDateControl = new FormControl<Date | null>(null);
  readonly corrigendumOpeningDateControl = new FormControl<Date | null>(null);
  private corrigendumDateSubs: Subscription[] = [];
  readonly corrigendumModifiedItemCount = computed(() =>
    this.corrigendumQuantityItems().filter((it) => this.isCorrigendumItemModified(it)).length,
  );
  readonly corrigendumTotalAmendedCount = computed(() => this.computeCorrigendumTotalAmendedCount());
  readonly corrigendumLinkedInfo = computed(() => {
    if (!this.isCorrigendum()) return null;
    this.formVersion();
    const step = this.linkedTenderStep();
    const fg = this.formGroup();
    const againstRef = String(fg?.get('against_ref_no')?.value || '').trim();
    const refTitle = String(fg?.get('ref_title')?.value || '').trim();

    if (step) {
      const { refNo: fallbackRef, title: fallbackTitle } = this.extractCorrigendumRefAndTitle(step);
      const resolvedCode = resolveStepFormCode(step);
      const defName = resolvedCode ? getFormDefinition(resolvedCode)?.name : null;
      const stepName = (step.step_name && !step.step_name.toLowerCase().includes('previous tender') && !step.step_name.toLowerCase().includes('preceding tender'))
        ? step.step_name
        : (defName || 'National Pre-Qualification Bid (PQB)');
      return {
        stepName,
        refNo: againstRef || fallbackRef,
        title: refTitle || fallbackTitle,
        formCode: resolvedCode || step.form_code || '',
      };
    }

    if (againstRef || refTitle) {
      const combinedRef = `${againstRef} ${refTitle}`;
      const matchedRule = CORRIGENDUM_REF_NAME_RULES.find(([pattern]) => pattern.test(combinedRef));
      const probableName = matchedRule ? matchedRule[1] : 'National Pre-Qualification Bid (PQB)';

      return {
        stepName: probableName,
        refNo: againstRef,
        title: refTitle,
        formCode: '',
      };
    }

    return null;
  });

  getCorrigendumSourceStepName(info: { stepName?: string } | null): string {
    if (info?.stepName && !info.stepName.toLowerCase().includes('previous tender') && !info.stepName.toLowerCase().includes('preceding tender')) {
      return info.stepName;
    }
    if (this.hasCorrigendumStep && this.hasCorrigendumStep()) {
      return 'Latest Corrigendum';
    }
    return 'Preceding Tender Step (GTE / ICB / Techno Commercial / PAC / EOI / PQB / LTE / STE)';
  }

  readonly corrigendumSourceStepName = computed(() => this.getCorrigendumSourceStepName(this.corrigendumLinkedInfo()));
  readonly linkedTenderRefNo = computed(() => this.corrigendumLinkedInfo()?.refNo || '');

  getCorrigendumFetchButtonLabel(info: { formCode?: string; stepName?: string } | null): string {
    const code = resolveStepFormCode({ form_code: info?.formCode, step_name: info?.stepName });
    if (code && CORRIGENDUM_FETCH_BUTTON_LABELS[code]) {
      return CORRIGENDUM_FETCH_BUTTON_LABELS[code];
    }
    if (this.hasCorrigendumStep && this.hasCorrigendumStep()) {
      return 'Fetch from Latest Corrigendum';
    }
    return 'Fetch from National PQB';
  }

  readonly corrigendumFetchButtonLabel = computed(() => this.getCorrigendumFetchButtonLabel(this.corrigendumLinkedInfo()));

  readonly hasCorrigendumStep = computed(() => {
    const steps = typeof this.existingSteps === 'function' ? this.existingSteps() : null;
    if (steps && steps.length > 0) {
      return steps.some(
        (s) =>
          s.form_code === 'FORM_03_CORRIGENDUM' ||
          (s.step_name && s.step_name.toLowerCase().includes('corrigendum')),
      );
    }
    return false;
  });

  getPqbSourceStepName(): string {
    const isLte = typeof this.isLimitedTenderEnquiry === 'function'
      ? this.isLimitedTenderEnquiry()
      : this.resolvedDef()?.formCode === 'FORM_04_LTE';
    const isSte = typeof this.isSingleTenderEnquiry === 'function'
      ? this.isSingleTenderEnquiry()
      : this.resolvedDef()?.formCode === 'FORM_33_STE';
    if (isLte || isSte) {
      return 'latest National Pre-Qualification Bid (PQB)';
    }
    return this.hasCorrigendumStep()
      ? 'latest Corrigendum'
      : 'latest National Pre-Qualification Bid (PQB)';
  }

  getPqbFetchButtonLabel(): string {
    const isLte = typeof this.isLimitedTenderEnquiry === 'function'
      ? this.isLimitedTenderEnquiry()
      : this.resolvedDef()?.formCode === 'FORM_04_LTE';
    const isSte = typeof this.isSingleTenderEnquiry === 'function'
      ? this.isSingleTenderEnquiry()
      : this.resolvedDef()?.formCode === 'FORM_33_STE';
    if (isLte || isSte) {
      return 'Fetch from National PQB';
    }
    return this.hasCorrigendumStep()
      ? 'Fetch from Corrigendum'
      : 'Fetch from National PQB';
  }

  readonly pqbSourceStepName = computed(() => this.getPqbSourceStepName());
  readonly pqbFetchButtonLabel = computed(() => this.getPqbFetchButtonLabel());

  readonly tableTotalSum = computed(() => {
    this.tableVersion();
    const arr = (this.tableFormArray()?.value || []) as Array<Record<string, unknown>>;
    const cfg = this.resolvedDef()?.tableConfig;
    if (!cfg || !cfg.totalKey) return 0;
    return arr.reduce((sum, row) => {
      const val = Number(row[cfg.totalKey!]);
      if (!isNaN(val) && val !== 0) {
        return sum + val;
      }
      if (cfg.quantityKey && cfg.unitPriceKey) {
        const q = Number(row[cfg.quantityKey]) || 0;
        const p = Number(row[cfg.unitPriceKey]) || 0;
        return sum + q * p;
      }
      return sum + (isNaN(val) ? 0 : val);
    }, 0);
  });

  readonly tableNetAmount = computed(() => this.tableTotalSum());

  readonly tableGstRate = computed(() => {
    this.formVersion();
    const def = this.resolvedDef();
    if (def?.formCode === 'FORM_10_COST_SHEET') return 0;
    const formVals = (this.formGroup()?.value || {}) as Record<string, unknown>;
    return extractGstRate(formVals, def?.fields) ?? 0;
  });

  readonly tableGstAmount = computed(() => {
    this.formVersion();
    const def = this.resolvedDef();
    if (def?.formCode === 'FORM_10_COST_SHEET') return 0;
    const net = this.tableNetAmount();
    const formVals = (this.formGroup()?.value || {}) as Record<string, unknown>;
    const explicitGst =
      formVals['gst_amount'] !== undefined && formVals['gst_amount'] !== null && formVals['gst_amount'] !== ''
        ? Number(formVals['gst_amount'])
        : null;
    return calculateTableTotalsWithGst(net, this.tableGstRate(), explicitGst).gst_amount;
  });

  readonly tableGrossTotalSum = computed(() => {
    this.formVersion();
    const def = this.resolvedDef();
    if (def?.formCode === 'FORM_10_COST_SHEET') return this.tableNetAmount();
    const net = this.tableNetAmount();
    const formVals = (this.formGroup()?.value || {}) as Record<string, unknown>;
    const explicitGst =
      formVals['gst_amount'] !== undefined && formVals['gst_amount'] !== null && formVals['gst_amount'] !== ''
        ? Number(formVals['gst_amount'])
        : null;
    return calculateTableTotalsWithGst(net, this.tableGstRate(), explicitGst).total_gross_amount;
  });

  readonly isNonCurrencyTotal = computed(() =>
    isNonCurrencyTableTotal(this.resolvedDef()?.tableConfig),
  );

  readonly isWeightTable = computed(
    () => this.isNonCurrencyTotal() && this.resolvedDef()?.tableConfig?.totalKey === 'total_weight',
  );

  readonly hasTableGst = computed(() => {
    this.formVersion();
    const def = this.resolvedDef();
    if (def?.formCode === 'FORM_10_COST_SHEET' || isNonCurrencyTableTotal(def?.tableConfig)) {
      return false;
    }
    const formVals = (this.formGroup()?.value || {}) as Record<string, unknown>;
    return hasGstConfigured(def?.fields, formVals) || this.tableGstRate() > 0 || this.tableGstAmount() > 0;
  });

  // ── Currency Selection & Dynamic Table Currency ─────────────────────
  readonly currencyOptions = CURRENCY_OPTIONS;
  readonly selectedCurrency = signal<string>('INR');
  readonly selectedCurrencySymbol = computed(() => getCurrencySymbol(this.selectedCurrency()));

  readonly tableCurrencySymbol = computed(() => {
    this.formVersion();
    const def = this.resolvedDef();
    if (def?.formCode === 'FORM_10_COST_SHEET') {
      return '€';
    }
    if (supportsCurrencySelect(def)) {
      return this.selectedCurrencySymbol();
    }
    return '₹';
  });

  isCurrencyWithSelect(field: FormFieldDefinition): boolean {
    return Boolean(field.hasCurrencySelect || field.key === 'quotation_value');
  }

  hasCurrencySelection(def: FormDefinition | null = this.resolvedDef()): boolean {
    return supportsCurrencySelect(def);
  }

  getFieldLabel(field: FormFieldDefinition): string {
    this.formVersion();
    const def = this.resolvedDef();
    return resolveDynamicFieldLabel(
      field,
      this.hasCurrencySelection(def) ? this.selectedCurrency() : null,
    );
  }

  getCurrencyFieldPrefix(field: FormFieldDefinition): string {
    this.formVersion();
    const def = this.resolvedDef();
    return resolveCurrencyFieldPrefix(
      field,
      this.hasCurrencySelection(def) ? this.selectedCurrencySymbol() : null,
    );
  }

  onCurrencyChange(newCurrency: string): void {
    if (!newCurrency) return;
    const clean = newCurrency.trim().toUpperCase();
    this.selectedCurrency.set(clean);
    const fg = this.formGroup();
    if (fg) {
      fg.get('currency')?.setValue(clean, { emitEvent: false });
      fg.markAsDirty?.();
    }
    this.formVersion.update((v) => v + 1);
  }

  getColumnLabel(col: FormTableColumn): string {
    const isCorr = typeof this.isCorrigendum === 'function'
      ? this.isCorrigendum()
      : (typeof this.resolvedDef === 'function' ? this.resolvedDef()?.formCode === 'FORM_03_CORRIGENDUM' : false);
    if (isCorr) {
      if (col.key === 'as_per_tender_doc') return 'AS PER TENDER DOCUMENT (BASELINE)';
      if (col.key === 'as_per_corrigendum') return 'AS PER CORRIGENDUM (UPDATES)';
    }
    if (col.label.includes('[EUR]') || col.label.includes('(€)')) {
      return col.label;
    }
    if (col.type === 'currency' && !col.label.includes('(') && !col.label.includes('[')) {
      return `${col.label} (${this.tableCurrencySymbol()})`;
    }
    return col.label;
  }

  /**
   * Returns the minimum selectable Date for a given date/datetime field.
   * If the field is an opening date and its closing date is filled,
   * all dates prior to the closing date will be disabled in the datepicker.
   */
  getMinDate(fieldKey: string): Date | null {
    this.formVersion();
    const def = this.resolvedDef();
    if (!def) return null;
    const availableKeys = def.fields.map((f) => f.key);
    const closingKey = getClosingDateKeyForField(fieldKey, availableKeys);
    if (!closingKey) return null;

    const closingVal = this.formGroup()?.get(closingKey)?.value;
    const closingDate = toValidDate(closingVal);
    if (!closingDate) return null;

    const currentField = def.fields.find((f) => f.key === fieldKey);
    if (currentField?.type === 'date') {
      return new Date(closingDate.getFullYear(), closingDate.getMonth(), closingDate.getDate());
    }

    return closingDate;
  }

  /**
   * Returns human-readable label of the closing date field associated with an opening date field.
   */
  getClosingDateLabel(fieldKey: string): string {
    const def = this.resolvedDef();
    if (!def) return 'Closing Date & Time';
    const availableKeys = def.fields.map((f) => f.key);
    const closingKey = getClosingDateKeyForField(fieldKey, availableKeys);
    if (!closingKey) return 'Closing Date & Time';
    const field = def.fields.find((f) => f.key === closingKey);
    return field?.label || 'Closing Date & Time';
  }

  loadFromSupplierQuotation(showNotification = true): void {
    const pId = this.projectId();
    if (!pId || !this.supplierQuotationService) return;

    this.fetchingSupplierQuotation.set(true);
    this.supplierQuotationService.getLatest(pId).subscribe({
      next: (res: unknown) => {
        this.fetchingSupplierQuotation.set(false);
        const data = unwrapLatestApiRecord(res) || {};
        const rawItems = Array.isArray(data['items']) ? (data['items'] as Array<Record<string, unknown>>) : [];

        if (rawItems.length === 0) {
          if (showNotification) {
            this.messageService.add({
              severity: 'warn',
              summary: 'No Supplier Quotation Items',
              detail: 'No items found in latest Quotation from Supplier for this project.',
            });
          }
          return;
        }

        const def = this.resolvedDef();
        if (!def || !def.tableConfig) return;

        const rowsArray = new FormArray<FormGroup>([]);
        const globalDutyVal = this.formGroup()?.get('custom_duty_pct')?.value;
        const defaultDuty =
          globalDutyVal !== undefined &&
          globalDutyVal !== null &&
          String(globalDutyVal).trim() !== '' &&
          Number.isFinite(Number(globalDutyVal))
            ? Number(globalDutyVal)
            : '';
        let totalEur = 0;

        for (let i = 0; i < rawItems.length; i++) {
          const item = rawItems[i];
          const desc = String(item['description'] || `Item ${i + 1}`).trim();
          const icode = String(item['item_code'] || item['hsn_sac'] || `ITEM-${i + 1}`).trim();
          const pEur = Number(item['price_per_unit_eur'] ?? item['unit_price'] ?? 0);
          const qty = Number(item['quantity'] ?? 1);

          totalEur += pEur * qty;

          const rowData: Record<string, unknown> = {
            sr_no: i + 1,
            description: desc,
            item_code: icode,
            price_per_unit_eur: pEur,
            quantity: qty,
            total_price_eur: pEur * qty,
            customs_duty_rate: defaultDuty,
          };

          rowsArray.push(this.createTableRowGroup(def, rowData));
        }

        this.tableFormArray.set(rowsArray);
        this.tableVersion.update((v) => v + 1);

        const totalEurCtrl = this.formGroup()?.get('total_amount_eur');
        if (totalEurCtrl && totalEur > 0) {
          totalEurCtrl.setValue(Number(totalEur.toFixed(2)), { emitEvent: false });
        }

        if (showNotification) {
          this.messageService.add({
            severity: 'success',
            summary: 'Quotation Data Loaded',
            detail: `Imported ${rawItems.length} line items from latest Quotation from Supplier.`,
          });
        }
      },
      error: () => {
        this.fetchingSupplierQuotation.set(false);
        if (showNotification) {
          this.messageService.add({
            severity: 'info',
            summary: 'Supplier Quotation Unavailable',
            detail: 'Could not fetch latest supplier quotation items for this project.',
          });
        }
      },
    });
  }

  // ── Quotation from Supplier (FORM_11_SUPPLIER_QUOTATION): Fetch Sr. No., Description & Quantity from RFQ or Query from Customer ──

  getSupplierQuotationSourceStepName(step?: ProjectStep | null): string {
    const target =
      step ??
      (typeof this.supplierQuotationLinkedStep === 'function'
        ? this.supplierQuotationLinkedStep()
        : null);
    const code = target ? resolveStepFormCode(target) : null;
    if (code === 'FORM_09_RFQ') return 'Request for Quotation (RFQ)';
    if (code === 'FORM_08_CUSTOMER_QUERY') return 'Query from Customer';
    return 'RFQ / Query from Customer';
  }

  readonly supplierQuotationSourceStepName = computed(() =>
    this.getSupplierQuotationSourceStepName(),
  );

  readonly supplierQuotationFetchButtonLabel = computed(() => {
    const linked = this.supplierQuotationLinkedStep();
    const code = linked ? resolveStepFormCode(linked) : null;
    if (code === 'FORM_09_RFQ') return 'Fetch from RFQ';
    if (code === 'FORM_08_CUSTOMER_QUERY') return 'Fetch from Query from Customer';
    return 'Fetch from RFQ / Customer Query';
  });

  extractRfqOrQueryItems(source: unknown): Array<Record<string, unknown>> {
    if (!source || typeof source !== 'object') return [];

    const rec = source as Record<string, unknown>;
    let data: Record<string, unknown> = {};
    if (typeof rec['data'] === 'string') {
      try {
        data = JSON.parse(rec['data']) as Record<string, unknown>;
      } catch {
        data = {};
      }
    } else if (rec['data'] && typeof rec['data'] === 'object') {
      data = rec['data'] as Record<string, unknown>;
    }

    const unwrapped = unwrapLatestApiRecord(source) || {};
    const rawItems = Array.isArray(data['items'])
      ? (data['items'] as Array<Record<string, unknown>>)
      : Array.isArray(rec['items'])
        ? (rec['items'] as Array<Record<string, unknown>>)
        : Array.isArray(unwrapped['items'])
          ? (unwrapped['items'] as Array<Record<string, unknown>>)
          : [];

    return rawItems.filter((item) => {
      if (!item || typeof item !== 'object') return false;
      const desc = String(item['description'] ?? '').trim();
      const rawQty = item['quantity'];
      const hasQty = rawQty !== null && rawQty !== undefined && String(rawQty).trim() !== '';
      return Boolean(desc) || hasQty;
    });
  }

  private findLatestFilledStepByFormCode(formCode: string): ProjectStep | null {
    const inMemory =
      typeof this.existingSteps === 'function' ? this.existingSteps() : this.existingSteps;
    if (!Array.isArray(inMemory) || inMemory.length === 0) return null;

    const candidates = inMemory.filter(
      (s) => resolveStepFormCode(s) === formCode && this.extractRfqOrQueryItems(s).length > 0,
    );
    if (candidates.length === 0) return null;

    return candidates.sort((a, b) => {
      const timeA = new Date(a.updated_at || a.created_at || 0).getTime();
      const timeB = new Date(b.updated_at || b.created_at || 0).getTime();
      if (timeA !== timeB) return timeB - timeA;
      return (b.id ?? 0) - (a.id ?? 0);
    })[0];
  }

  private pickLatestFilledApiRecord(
    records: unknown,
  ): Record<string, unknown> | null {
    const list = Array.isArray(records)
      ? (records as Array<Record<string, unknown>>)
      : (() => {
          const single = unwrapLatestApiRecord(records);
          return single ? [single] : [];
        })();

    const filled = list.filter((rec) => this.extractRfqOrQueryItems(rec).length > 0);
    if (filled.length === 0) return null;

    return filled.sort((a, b) => {
      const timeA = new Date(String(a['updated_at'] || a['created_at'] || 0)).getTime();
      const timeB = new Date(String(b['updated_at'] || b['created_at'] || 0)).getTime();
      if (timeA !== timeB) return timeB - timeA;
      return Number(b['id'] ?? 0) - Number(a['id'] ?? 0);
    })[0];
  }

  resolveLinkedStepForSupplierQuotation(): ProjectStep | null {
    const rfqStep = this.findLatestFilledStepByFormCode('FORM_09_RFQ');
    if (rfqStep) {
      this.supplierQuotationLinkedStep?.set?.(rfqStep);
      return rfqStep;
    }

    const queryStep = this.findLatestFilledStepByFormCode('FORM_08_CUSTOMER_QUERY');
    if (queryStep) {
      this.supplierQuotationLinkedStep?.set?.(queryStep);
      return queryStep;
    }

    this.supplierQuotationLinkedStep?.set?.(null);
    return null;
  }

  populateSupplierQuotationItemsTable(items: Array<Record<string, unknown>>): void {
    const def = typeof this.resolvedDef === 'function' ? this.resolvedDef() : null;
    if (!def || !def.tableConfig) return;

    const rowsArray = new FormArray<FormGroup>([]);
    items.forEach((item, idx) => {
      const srNo =
        item['sr_no'] !== null && item['sr_no'] !== undefined && String(item['sr_no']).trim() !== ''
          ? Number(item['sr_no'])
          : idx + 1;
      const desc = String(item['description'] ?? '').trim();
      const rawQty = item['quantity'];
      const parsedQty =
        rawQty !== null && rawQty !== undefined && String(rawQty).trim() !== ''
          ? Number(rawQty)
          : null;
      const qty = parsedQty !== null && Number.isFinite(parsedQty) ? parsedQty : null;

      const rowData: Record<string, unknown> = {
        sr_no: Number.isFinite(srNo) ? srNo : idx + 1,
        description: desc,
        hsn_sac: '',
        quantity: qty,
        unit_price: null,
        total_amount: null,
      };

      rowsArray.push(this.createTableRowGroup(def, rowData));
    });

    this.tableFormArray.set(rowsArray);
    this.tableVersion?.update?.((v) => v + 1);
    this.cdr?.markForCheck?.();
  }

  loadForSupplierQuotation(showNotification = true): void {
    const rfqStep = this.findLatestFilledStepByFormCode('FORM_09_RFQ');
    if (rfqStep) {
      const items = this.extractRfqOrQueryItems(rfqStep);
      this.supplierQuotationLinkedStep?.set?.(rfqStep);
      this.populateSupplierQuotationItemsTable(items);
      if (showNotification) {
        this.messageService?.add?.({
          severity: 'success',
          summary: 'RFQ Items Loaded',
          detail: `Imported ${items.length} item${items.length === 1 ? '' : 's'} (Sr. No., Description, Quantity) from Request for Quotation (RFQ).`,
        });
      }
      return;
    }

    const pId = typeof this.projectId === 'function' ? this.projectId() : (this.projectId as unknown as number);
    const rfq$ =
      pId && this.quotationRequestService?.getByProject
        ? this.quotationRequestService.getByProject(pId).pipe(catchError(() => of([])))
        : of([]);

    const queryStep = this.findLatestFilledStepByFormCode('FORM_08_CUSTOMER_QUERY');

    this.fetchingSupplierQuotationSource?.set?.(true);
    rfq$.subscribe({
      next: (rfqRes) => {
        const latestRfq = this.pickLatestFilledApiRecord(rfqRes);
        if (latestRfq) {
          this.fetchingSupplierQuotationSource?.set?.(false);
          const items = this.extractRfqOrQueryItems(latestRfq);
          const rfqDef = getFormDefinition('FORM_09_RFQ');
          const syntheticStep: ProjectStep = rfqDef
            ? normalizeBackendEntityToStep(latestRfq, rfqDef, pId)
            : {
                id: Number(latestRfq['id'] ?? 0) || null,
                project_id: pId,
                step_number: 2,
                step_name: 'Request for Quotation (RFQ)',
                description: '',
                form_code: 'FORM_09_RFQ',
                status: 'completed',
                progress_percentage: 100,
                completed_at: null,
                data: latestRfq,
              };
          this.supplierQuotationLinkedStep?.set?.(syntheticStep);
          this.populateSupplierQuotationItemsTable(items);
          if (showNotification) {
            this.messageService?.add?.({
              severity: 'success',
              summary: 'RFQ Items Loaded',
              detail: `Imported ${items.length} item${items.length === 1 ? '' : 's'} (Sr. No., Description, Quantity) from Request for Quotation (RFQ).`,
            });
          }
          return;
        }

        // RFQ is not filled -> fallback to Query from Customer
        if (queryStep) {
          this.fetchingSupplierQuotationSource?.set?.(false);
          const items = this.extractRfqOrQueryItems(queryStep);
          this.supplierQuotationLinkedStep?.set?.(queryStep);
          this.populateSupplierQuotationItemsTable(items);
          if (showNotification) {
            this.messageService?.add?.({
              severity: 'success',
              summary: 'Customer Query Items Loaded',
              detail: `RFQ is not filled. Imported ${items.length} item${items.length === 1 ? '' : 's'} (Sr. No., Description, Quantity) from Query from Customer.`,
            });
          }
          return;
        }

        if (!pId || !this.customerQueryService?.getLatest) {
          this.fetchingSupplierQuotationSource?.set?.(false);
          this.supplierQuotationLinkedStep?.set?.(null);
          if (showNotification) {
            this.messageService?.add?.({
              severity: 'warn',
              summary: 'No Source Items Found',
              detail: 'No items found in Request for Quotation (RFQ) or Query from Customer for this project.',
            });
          }
          return;
        }

        this.customerQueryService.getLatest(pId).pipe(catchError(() => of(null))).subscribe({
          next: (queryRes) => {
            this.fetchingSupplierQuotationSource?.set?.(false);
            const latestQuery = this.pickLatestFilledApiRecord(queryRes);
            if (latestQuery) {
              const items = this.extractRfqOrQueryItems(latestQuery);
              const queryDef = getFormDefinition('FORM_08_CUSTOMER_QUERY');
              const syntheticStep: ProjectStep = queryDef
                ? normalizeBackendEntityToStep(latestQuery, queryDef, pId)
                : {
                    id: Number(latestQuery['id'] ?? 0) || null,
                    project_id: pId,
                    step_number: 1,
                    step_name: 'Query from Customer',
                    description: '',
                    form_code: 'FORM_08_CUSTOMER_QUERY',
                    status: 'completed',
                    progress_percentage: 100,
                    completed_at: null,
                    data: latestQuery,
                  };
              this.supplierQuotationLinkedStep?.set?.(syntheticStep);
              this.populateSupplierQuotationItemsTable(items);
              if (showNotification) {
                this.messageService?.add?.({
                  severity: 'success',
                  summary: 'Customer Query Items Loaded',
                  detail: `RFQ is not filled. Imported ${items.length} item${items.length === 1 ? '' : 's'} (Sr. No., Description, Quantity) from Query from Customer.`,
                });
              }
            } else {
              this.supplierQuotationLinkedStep?.set?.(null);
              if (showNotification) {
                this.messageService?.add?.({
                  severity: 'warn',
                  summary: 'No Source Items Found',
                  detail: 'No items found in Request for Quotation (RFQ) or Query from Customer for this project.',
                });
              }
            }
          },
          error: () => {
            this.fetchingSupplierQuotationSource?.set?.(false);
            this.supplierQuotationLinkedStep?.set?.(null);
          },
        });
      },
      error: () => {
        this.fetchingSupplierQuotationSource?.set?.(false);
      },
    });
  }

  // ── RFQ (FORM_09_RFQ): Fetch Sr. No., Description & Quantity from Query from Customer ──

  populateRfqItemsTable(items: Array<Record<string, unknown>>): void {
    const def = typeof this.resolvedDef === 'function' ? this.resolvedDef() : null;
    if (!def || !def.tableConfig) return;

    const rowsArray = new FormArray<FormGroup>([]);
    items.forEach((item, idx) => {
      const srNo =
        item['sr_no'] !== null && item['sr_no'] !== undefined && String(item['sr_no']).trim() !== ''
          ? Number(item['sr_no'])
          : idx + 1;
      const desc = String(item['description'] ?? '').trim();
      const rawQty = item['quantity'];
      const parsedQty =
        rawQty !== null && rawQty !== undefined && String(rawQty).trim() !== ''
          ? Number(rawQty)
          : null;
      const qty = parsedQty !== null && Number.isFinite(parsedQty) ? parsedQty : null;

      const rowData: Record<string, unknown> = {
        sr_no: Number.isFinite(srNo) ? srNo : idx + 1,
        description: desc,
        quantity: qty,
      };

      rowsArray.push(this.createTableRowGroup(def, rowData));
    });

    this.tableFormArray.set(rowsArray);
    this.tableVersion?.update?.((v) => v + 1);
    this.cdr?.markForCheck?.();
  }

  loadForRfq(showNotification = true): void {
    const queryStep = this.findLatestFilledStepByFormCode('FORM_08_CUSTOMER_QUERY');
    if (queryStep) {
      const items = this.extractRfqOrQueryItems(queryStep);
      this.populateRfqItemsTable(items);
      if (showNotification) {
        this.messageService?.add?.({
          severity: 'success',
          summary: 'Customer Query Items Loaded',
          detail: `Imported ${items.length} item${items.length === 1 ? '' : 's'} (Sr. No., Description, Quantity) from Query from Customer.`,
        });
      }
      return;
    }

    const pId = typeof this.projectId === 'function' ? this.projectId() : (this.projectId as unknown as number);
    if (!pId || !this.customerQueryService?.getLatest) {
      if (showNotification) {
        this.messageService?.add?.({
          severity: 'warn',
          summary: 'No Customer Query Items Found',
          detail: 'No items found in Query from Customer for this project.',
        });
      }
      return;
    }

    this.fetchingRfqSource?.set?.(true);
    this.customerQueryService.getLatest(pId).pipe(catchError(() => of(null))).subscribe({
      next: (queryRes) => {
        this.fetchingRfqSource?.set?.(false);
        const latestQuery = this.pickLatestFilledApiRecord(queryRes);
        if (latestQuery) {
          const items = this.extractRfqOrQueryItems(latestQuery);
          this.populateRfqItemsTable(items);
          if (showNotification) {
            this.messageService?.add?.({
              severity: 'success',
              summary: 'Customer Query Items Loaded',
              detail: `Imported ${items.length} item${items.length === 1 ? '' : 's'} (Sr. No., Description, Quantity) from Query from Customer.`,
            });
          }
        } else if (showNotification) {
          this.messageService?.add?.({
            severity: 'warn',
            summary: 'No Customer Query Items Found',
            detail: 'No items found in Query from Customer for this project.',
          });
        }
      },
      error: () => {
        this.fetchingRfqSource?.set?.(false);
      },
    });
  }

  extractCorrigendumItems(
    corr: Record<string, unknown> | null,
  ): Array<{ description: string; quantity: number | null; unit?: string; hsn_sac?: string }> {
    if (!corr) return [];

    const rawQItems = (corr['corrigendum_quantity_items'] || corr['quantity_items']) as
      | Array<Record<string, unknown>>
      | undefined;
    if (Array.isArray(rawQItems) && rawQItems.length > 0) {
      return rawQItems.map((q) => ({
        description: String(
          q['corrigendum_description'] || q['description'] || q['original_description'] || '',
        ).trim(),
        quantity:
          q['corrigendum_quantity'] !== null && q['corrigendum_quantity'] !== undefined
            ? Number(q['corrigendum_quantity'])
            : q['quantity'] !== null && q['quantity'] !== undefined
              ? Number(q['quantity'])
              : q['original_quantity'] !== null && q['original_quantity'] !== undefined
                ? Number(q['original_quantity'])
                : null,
        unit: String(q['corrigendum_unit'] || q['unit'] || q['original_unit'] || '').trim(),
        hsn_sac: String(q['hsn_sac'] || '').trim(),
      }));
    }

    if (Array.isArray(corr['items'])) {
      const rawCorrItems = corr['items'] as Array<Record<string, unknown>>;
      const row3 = rawCorrItems.find((r) => Number(r['sr_no']) === 3);
      if (row3) {
        const parsed = this.parseQuantityItemsFromRow(row3);
        if (parsed.length > 0) {
          return parsed.map((p) => ({
            description: p.corrigendum_description || p.original_description,
            quantity: p.corrigendum_quantity !== null ? p.corrigendum_quantity : p.original_quantity,
            unit: p.corrigendum_unit || p.original_unit,
            hsn_sac: '',
          }));
        }
      } else if (rawCorrItems.some((it) => it['description'] && it['quantity'] !== undefined)) {
        return rawCorrItems.map((it) => ({
          description: String(it['description'] || '').trim(),
          quantity:
            it['quantity'] !== null && it['quantity'] !== undefined ? Number(it['quantity']) : null,
          unit: String(it['unit'] || '').trim(),
          hsn_sac: String(it['hsn_sac'] || '').trim(),
        }));
      }
    }

    return [];
  }

  populatePqbPricingTable(items: Array<Record<string, unknown>>): void {
    const def = typeof this.resolvedDef === 'function' ? this.resolvedDef() : null;
    if (!def || !def.tableConfig) return;

    const rowsArray = new FormArray<FormGroup>([]);
    items.forEach((item, idx) => {
      const desc = String(
        item['corrigendum_description'] ||
        item['description'] ||
        item['original_description'] ||
        `Item ${idx + 1}`,
      ).trim();
      const qty =
        item['corrigendum_quantity'] !== null && item['corrigendum_quantity'] !== undefined
          ? Number(item['corrigendum_quantity'])
          : item['quantity'] !== null && item['quantity'] !== undefined
            ? Number(item['quantity'])
            : item['original_quantity'] !== null && item['original_quantity'] !== undefined
              ? Number(item['original_quantity'])
              : null;
      const unit = String(
        item['corrigendum_unit'] ||
        item['unit'] ||
        item['original_unit'] ||
        '',
      ).trim();
      const hsn = String(item['hsn_sac'] || '').trim();
      const unitPrice =
        item['unit_price'] !== null && item['unit_price'] !== undefined ? Number(item['unit_price']) : null;
      const totalAmt = qty !== null && unitPrice !== null ? qty * unitPrice : null;

      rowsArray.push(
        this.createTableRowGroup(def, {
          sr_no: idx + 1,
          description: desc,
          unit: unit,
          hsn_sac: hsn,
          quantity: qty,
          unit_price: unitPrice,
          total_amount: totalAmt,
          ...item,
        }),
      );
    });

    if (rowsArray.length > 0) {
      this.tableFormArray.set(rowsArray);
      this.tableVersion.update((v) => v + 1);
      this.cdr.markForCheck();
    }
  }

  isCorrigendumAvailable(): boolean {
    if (typeof this.hasCorrigendumStep === 'function') {
      try {
        if (this.hasCorrigendumStep()) return true;
      } catch {
        // Outside reactive context in unit test
      }
    }
    const inMemory = typeof this.existingSteps === 'function' ? this.existingSteps() : this.existingSteps;
    if (Array.isArray(inMemory) && inMemory.length > 0) {
      return inMemory.some(
        (s) =>
          s.form_code === 'FORM_03_CORRIGENDUM' ||
          (s.step_name && s.step_name.toLowerCase().includes('corrigendum')),
      );
    }
    return false;
  }

  loadFromNationalPreQualificationBid(showNotification = true): void {
    const pId = this.projectId();
    if (!pId) return;

    const isLte = typeof this.isLimitedTenderEnquiry === 'function'
      ? this.isLimitedTenderEnquiry()
      : (typeof this.resolvedDef === 'function' ? this.resolvedDef()?.formCode === 'FORM_04_LTE' : false);
    const isSte = typeof this.isSingleTenderEnquiry === 'function'
      ? this.isSingleTenderEnquiry()
      : (typeof this.resolvedDef === 'function'
        ? this.resolvedDef()?.formCode === 'FORM_33_STE'
        : false);
    if (isLte || isSte) {
      this.fetchFromNationalPqb(pId, showNotification);
      return;
    }

    if (this.isCorrigendumAvailable()) {
      this.fetchFromCorrigendum(pId, showNotification);
    } else {
      this.fetchFromNationalPqb(pId, showNotification);
    }
  }

  private fetchFromCorrigendum(pId: number, showNotification: boolean): void {
    if (!this.formApiService) {
      this.fetchingNationalPqb.set(false);
      return;
    }

    this.fetchingNationalPqb.set(true);

    this.formApiService
      .getLatestCorrigendum(pId)
      .pipe(finalize(() => this.fetchingNationalPqb.set(false)))
      .subscribe({
        next: (corr) => {
          const unwrappedCorr = unwrapLatestApiRecord(corr);
          if (unwrappedCorr) {
            const corrItems = this.extractCorrigendumItems(unwrappedCorr);
            const refTitle = String(unwrappedCorr['ref_title'] || unwrappedCorr['tender_title'] || '').trim();
            const refNo = String(unwrappedCorr['against_ref_no'] || '').trim();
            const rawIssueDate =
              unwrappedCorr['tender_issue_date'] || unwrappedCorr['ref_issue_date'] || unwrappedCorr['issue_date'];
            const directClosing = unwrappedCorr['closing_date_time'] || unwrappedCorr['pqb_closing_date_time'];
            const directOpening = unwrappedCorr['opening_date_time'] || unwrappedCorr['pqb_opening_date_time'];

            let specClosingDt: Date | null = null;
            let specOpeningDt: Date | null = null;
            if (Array.isArray(unwrappedCorr['items'])) {
              const rawCorrItems = unwrappedCorr['items'] as Array<Record<string, unknown>>;
              const row1 = rawCorrItems.find((r) => Number(r['sr_no']) === 1);
              if (row1) {
                const closeStr = this.extractDateFromSpecRow(
                  row1,
                  /^CLOSING\s*DATE\s*(&|AND)?\s*TIME:\s*/i,
                );
                if (closeStr) {
                  specClosingDt = parseLocalDateTime(closeStr);
                }
              }

              const row2 = rawCorrItems.find((r) => Number(r['sr_no']) === 2);
              if (row2) {
                const openStr = this.extractDateFromSpecRow(
                  row2,
                  /^OPENING\s*DATE\s*(&|AND)?\s*TIME:\s*/i,
                );
                if (openStr) {
                  specOpeningDt = parseLocalDateTime(openStr);
                }
              }
            }

            const hasCorrData = Boolean(
              corrItems.length > 0 ||
              refTitle ||
              refNo ||
              rawIssueDate ||
              directClosing ||
              directOpening ||
              specClosingDt ||
              specOpeningDt,
            );

            if (!hasCorrData) {
              this.pqbAutoPatched?.set?.(false);
              this.cdr?.markForCheck?.();
              if (showNotification) {
                this.messageService.add({
                  severity: 'warn',
                  summary: 'Corrigendum Not Found',
                  detail: 'No latest Corrigendum found for this project to patch.',
                });
              }
              return;
            }

            if (corrItems.length > 0) {
              this.populatePqbPricingTable(corrItems);
            }

            const fg = this.formGroup();
            if (fg) {
              const patchPayload: Record<string, unknown> = {};
              if (refTitle && fg.get('pqb_title')) {
                patchPayload['pqb_title'] = refTitle;
              }
              if (refNo && fg.get('pqb_no')) {
                patchPayload['pqb_no'] = refNo;
              }
              if (rawIssueDate && fg.get('pqb_issue_date') && !fg.get('pqb_issue_date')?.value) {
                patchPayload['pqb_issue_date'] = parseLocalDate(rawIssueDate as string | Date);
              }
              if (
                directClosing &&
                fg.get('pqb_closing_date_time') &&
                !fg.get('pqb_closing_date_time')?.value
              ) {
                patchPayload['pqb_closing_date_time'] = parseLocalDateTime(
                  directClosing as string | Date,
                );
              } else if (
                specClosingDt &&
                fg.get('pqb_closing_date_time') &&
                !fg.get('pqb_closing_date_time')?.value
              ) {
                patchPayload['pqb_closing_date_time'] = specClosingDt;
              }

              if (
                directOpening &&
                fg.get('pqb_opening_date_time') &&
                !fg.get('pqb_opening_date_time')?.value
              ) {
                patchPayload['pqb_opening_date_time'] = parseLocalDateTime(
                  directOpening as string | Date,
                );
              } else if (
                specOpeningDt &&
                fg.get('pqb_opening_date_time') &&
                !fg.get('pqb_opening_date_time')?.value
              ) {
                patchPayload['pqb_opening_date_time'] = specOpeningDt;
              }

              if (fg.get('total_no_corrigendum_issued')) {
                const inMemory =
                  typeof this.existingSteps === 'function' ? this.existingSteps() : this.existingSteps;
                const count = Array.isArray(inMemory)
                  ? inMemory.filter(
                    (s) =>
                      s.form_code === 'FORM_03_CORRIGENDUM' ||
                      (s.step_name && s.step_name.toLowerCase().includes('corrigendum')),
                  ).length
                  : 0;
                patchPayload['total_no_corrigendum_issued'] = count > 0 ? count : 1;
              }

              fg.patchValue(patchPayload);
              fg.markAsDirty();
              this.formVersion.update((v) => v + 1);
            }

            this.pqbAutoPatched?.set?.(true);
            this.cdr?.markForCheck?.();

            if (showNotification) {
              this.messageService.add({
                severity: 'success',
                summary: 'Requirements Loaded from Corrigendum',
                detail: `Loaded ${corrItems.length} line items from latest Corrigendum.`,
              });
            }
          } else {
            this.pqbAutoPatched?.set?.(false);
            this.cdr?.markForCheck?.();
            if (showNotification) {
              this.messageService.add({
                severity: 'warn',
                summary: 'Corrigendum Not Found',
                detail: 'No latest Corrigendum found for this project to patch.',
              });
            }
          }
        },
        error: () => {
          this.pqbAutoPatched?.set?.(false);
          this.cdr?.markForCheck?.();
          if (showNotification) {
            this.messageService.add({
              severity: 'info',
              summary: 'Corrigendum Unavailable',
              detail: 'Could not fetch latest Corrigendum for this project.',
            });
          }
        },
      });
  }

  private extractDateFromSpecRow(
    row: Record<string, unknown> | undefined,
    prefixRegex: RegExp,
  ): string {
    if (!row) return '';
    const corrVal = String(row['as_per_corrigendum'] || '').replace(prefixRegex, '').trim();
    if (corrVal && !corrVal.toLowerCase().startsWith('as per')) {
      return corrVal;
    }
    const docVal = String(row['as_per_tender_doc'] || '').replace(prefixRegex, '').trim();
    if (docVal && !docVal.toLowerCase().startsWith('as per')) {
      return docVal;
    }
    return '';
  }

  private fetchFromNationalPqb(pId: number, showNotification: boolean): void {
    const pqbDef = getFormDefinition('FORM_01_PQB');
    if (!this.preQualificationBidService && (!pqbDef || !this.formApiService)) {
      this.fetchingNationalPqb.set(false);
      return;
    }

    this.fetchingNationalPqb.set(true);

    const fetchLatestPqb$: Observable<PreQualificationBid | ProjectStep | null> =
      this.preQualificationBidService && typeof this.preQualificationBidService.getLatest === 'function'
        ? this.preQualificationBidService.getLatest(pId)
        : pqbDef && this.formApiService && typeof this.formApiService.getLatestEntry === 'function'
          ? this.formApiService.getLatestEntry(pqbDef, pId)
          : of(null);

    fetchLatestPqb$
      .pipe(finalize(() => this.fetchingNationalPqb.set(false)))
      .subscribe({
        next: (pqb) => {
          const data = unwrapLatestApiRecord(pqb);
          if (!data) {
            this.pqbAutoPatched?.set?.(false);
            this.cdr?.markForCheck?.();
            if (showNotification) {
              this.messageService.add({
                severity: 'warn',
                summary: 'National PQB Not Found',
                detail: 'No latest National Pre-Qualification Bid found for this project to patch.',
              });
            }
            return;
          }

          const title = String(
            data['pqb_title'] ||
            data['pqbTitle'] ||
            data['title'] ||
            data['tender_title'] ||
            data['bid_title'] ||
            data['name'] ||
            '',
          ).trim();

          const no = String(
            data['pqb_no'] ||
            data['pqbNo'] ||
            data['pqb_number'] ||
            data['pqbNumber'] ||
            data['bid_no'] ||
            data['bid_number'] ||
            data['number'] ||
            '',
          ).trim();

          const rawIssueDate =
            data['pqb_issuing_date'] || data['pqb_issue_date'] || data['issue_date'];
          const rawClosing = data['pqb_closing_date_time'] || data['closing_date_time'];
          const rawOpening = data['pqb_opening_date_time'] || data['opening_date_time'];

          const pqbItems =
            ((data['items'] || data['table_items'] || data['requirements'] || []) as Array<
              Record<string, unknown>
            >) || [];

          const hasPqbData = Boolean(
            title || no || rawIssueDate || rawClosing || rawOpening || pqbItems.length > 0,
          );

          if (!hasPqbData) {
            this.pqbAutoPatched?.set?.(false);
            this.cdr?.markForCheck?.();
            if (showNotification) {
              this.messageService.add({
                severity: 'warn',
                summary: 'National PQB Not Found',
                detail: 'No latest National Pre-Qualification Bid found for this project to patch.',
              });
            }
            return;
          }

          const fg = this.formGroup();
          if (fg) {
            const patchPayload: Record<string, unknown> = {};
            if (title && fg.get('pqb_title')) {
              patchPayload['pqb_title'] = title;
            }
            if (no && fg.get('pqb_no')) {
              patchPayload['pqb_no'] = no;
            }
            if (title && fg.get('tender_title')) {
              patchPayload['tender_title'] = title;
            }

            if (rawIssueDate && fg.get('pqb_issue_date') && !fg.get('pqb_issue_date')?.value) {
              patchPayload['pqb_issue_date'] = parseLocalDate(rawIssueDate as string | Date);
            }

            if (
              rawClosing &&
              fg.get('pqb_closing_date_time') &&
              !fg.get('pqb_closing_date_time')?.value
            ) {
              patchPayload['pqb_closing_date_time'] = parseLocalDateTime(rawClosing as string | Date);
            }

            if (
              rawOpening &&
              fg.get('pqb_opening_date_time') &&
              !fg.get('pqb_opening_date_time')?.value
            ) {
              patchPayload['pqb_opening_date_time'] = parseLocalDateTime(rawOpening as string | Date);
            }

            if (fg.get('total_no_corrigendum_issued')) {
              const curVal = fg.get('total_no_corrigendum_issued')?.value;
              if (curVal === null || curVal === undefined || curVal === '' || curVal === 0) {
                patchPayload['total_no_corrigendum_issued'] = 0;
              }
            }

            fg.patchValue(patchPayload);
            fg.markAsDirty();
            this.formVersion.update((v) => v + 1);
          }

          this.pqbAutoPatched?.set?.(true);
          this.cdr?.markForCheck?.();

          if (pqbItems.length > 0) {
            this.populatePqbPricingTable(pqbItems);
            if (showNotification) {
              const isLte = (typeof this.isLimitedTenderEnquiry === 'function' && this.isLimitedTenderEnquiry()) ||
                (typeof this.resolvedDef === 'function' ? this.resolvedDef()?.formCode === 'FORM_04_LTE' : false);
              const isSte = (typeof this.isSingleTenderEnquiry === 'function' && this.isSingleTenderEnquiry()) ||
                (typeof this.resolvedDef === 'function' ? this.resolvedDef()?.formCode === 'FORM_33_STE' : false);
              this.messageService.add({
                severity: 'success',
                summary: 'Requirements Loaded from National PQB',
                detail: isSte
                  ? `Loaded PQB No. "${no}", Title "${title}", and ${pqbItems.length} requirement items from latest National Pre-Qualification Bid.`
                  : isLte
                    ? `Loaded PQB No. "${no}" and ${pqbItems.length} requirement items from latest National Pre-Qualification Bid.`
                    : `Loaded ${pqbItems.length} items from latest National Pre-Qualification Bid.`,
              });
            }
          } else if (showNotification && (title || no)) {
            const isSte = (typeof this.isSingleTenderEnquiry === 'function' && this.isSingleTenderEnquiry()) ||
              (typeof this.resolvedDef === 'function' ? this.resolvedDef()?.formCode === 'FORM_33_STE' : false);
            this.messageService.add({
              severity: 'success',
              summary: isSte ? 'STE Details Patched' : 'PQB Details Patched',
              detail: isSte
                ? `Patched Tender Title "${title}" and PQB No. "${no}" from latest National PQB.`
                : `Patched PQB Title "${title}" and PQB No. "${no}" from latest National PQB.`,
            });
          } else if (showNotification) {
            this.messageService.add({
              severity: 'warn',
              summary: 'National PQB Not Found',
              detail: 'No latest National Pre-Qualification Bid found for this project to patch.',
            });
          }
        },
        error: () => {
          this.pqbAutoPatched?.set?.(false);
          this.cdr?.markForCheck?.();
          if (showNotification) {
            this.messageService.add({
              severity: 'info',
              summary: 'National PQB Unavailable',
              detail: 'Could not fetch latest National Pre-Qualification Bid for this project.',
            });
          }
        },
      });
  }

  // ── Form 30: Techno Commercial Tender Auto-Patching (National PQB / PQB Bid Document) ─
  getTechnoCommercialPqbSourceStepName(): string {
    const linked =
      typeof this.technoCommercialLinkedPqbStep === 'function'
        ? this.technoCommercialLinkedPqbStep()
        : null;
    if (linked) {
      return (
        linked.step_name ||
        (linked.form_code ? getFormDefinition(linked.form_code)?.name : null) ||
        (this.isPqbBidDocStep(linked)
          ? 'latest Bid Document for PQB'
          : 'latest National Pre-Qualification Bid (PQB)')
      );
    }
    const available = this.getAvailablePqbStepForTechnoCommercial();
    if (available) {
      return (
        available.step_name ||
        (available.form_code ? getFormDefinition(available.form_code)?.name : null) ||
        (this.isPqbBidDocStep(available)
          ? 'latest Bid Document for PQB'
          : 'latest National Pre-Qualification Bid (PQB)')
      );
    }
    if (this.isPqbBidDocAvailable()) {
      return 'latest Bid Document for PQB';
    }
    return 'latest National Pre-Qualification Bid (PQB)';
  }

  getTechnoCommercialPqbFetchButtonLabel(): string {
    const linked =
      typeof this.technoCommercialLinkedPqbStep === 'function'
        ? this.technoCommercialLinkedPqbStep()
        : null;
    if (linked) {
      return this.isPqbBidDocStep(linked) ? 'Fetch from Bid Doc PQB' : 'Fetch from National PQB';
    }
    const available = this.getAvailablePqbStepForTechnoCommercial();
    if (available) {
      return this.isPqbBidDocStep(available) ? 'Fetch from Bid Doc PQB' : 'Fetch from National PQB';
    }
    if (this.isPqbBidDocAvailable()) {
      return 'Fetch from Bid Doc PQB';
    }
    return 'Fetch from National PQB';
  }

  isPqbBidDocStep(s: ProjectStep | null | undefined): boolean {
    return resolveStepFormCode(s) === 'FORM_02_PQB_BID_DOCUMENT';
  }

  isPqbOrPqbBidDocStep(s: ProjectStep | null | undefined): boolean {
    return this.isNationalPqbStep(s) || this.isPqbBidDocStep(s);
  }

  isPqbBidDocAvailable(): boolean {
    const inMemory = typeof this.existingSteps === 'function' ? this.existingSteps() : this.existingSteps;
    if (Array.isArray(inMemory) && inMemory.length > 0) {
      return inMemory.some((s) => this.isPqbBidDocStep(s));
    }
    return false;
  }

  isNationalPqbAvailable(): boolean {
    const inMemory = typeof this.existingSteps === 'function' ? this.existingSteps() : this.existingSteps;
    if (Array.isArray(inMemory) && inMemory.length > 0) {
      return inMemory.some((s) => this.isNationalPqbStep(s));
    }
    return false;
  }

  private unwrapStepRecord(
    source: ProjectStep | PreQualificationBid | Record<string, unknown> | null | undefined,
  ): { raw: Record<string, unknown>; inner: Record<string, unknown>; merged: Record<string, unknown> } {
    if (!source || typeof source !== 'object') {
      return { raw: {}, inner: {}, merged: {} };
    }
    const raw = source as unknown as Record<string, unknown>;
    let inner: Record<string, unknown> = {};
    if (typeof raw['data'] === 'string') {
      try {
        const parsed = JSON.parse(raw['data']);
        if (parsed && typeof parsed === 'object') {
          inner = parsed as Record<string, unknown>;
        }
      } catch {
        inner = {};
      }
    } else if (raw['data'] && typeof raw['data'] === 'object') {
      inner = { ...(raw['data'] as Record<string, unknown>) };
    }
    return { raw, inner, merged: { ...inner, ...raw } };
  }

  extractPqbNoFromSource(
    source: ProjectStep | PreQualificationBid | Record<string, unknown> | null | undefined,
  ): string {
    const { raw, inner, merged } = this.unwrapStepRecord(source);
    return String(
      inner['pqb_no'] ||
      raw['pqb_no'] ||
      merged['pqbNo'] ||
      merged['pqb_number'] ||
      merged['pqbNumber'] ||
      merged['bid_no'] ||
      merged['bid_number'] ||
      merged['number'] ||
      '',
    ).trim();
  }

  extractPqbItemsFromSource(
    source: ProjectStep | PreQualificationBid | Record<string, unknown> | null | undefined,
  ): Array<Record<string, unknown>> {
    const { raw, inner } = this.unwrapStepRecord(source);
    const candidateArrays: unknown[] = [
      inner['items'],
      inner['requirements'],
      inner['requirement_items'],
      inner['pqb_items'],
      inner['bid_items'],
      inner['line_items'],
      inner['table_items'],
      inner['materials'],
      inner['pricing_items'],
      inner['pricing'],
      raw['items'],
      raw['requirements'],
      raw['requirement_items'],
      raw['pqb_items'],
      raw['bid_items'],
      raw['line_items'],
      raw['table_items'],
      raw['materials'],
      raw['pricing_items'],
      raw['pricing'],
    ];

    for (const candidate of candidateArrays) {
      if (Array.isArray(candidate) && candidate.length > 0) {
        const nonEmpty = (candidate as Array<Record<string, unknown>>).filter(
          (row) => row && typeof row === 'object' && !isTableRowEmpty(row),
        );
        if (nonEmpty.length > 0) {
          return nonEmpty;
        }
      }
    }

    return [];
  }

  hasPqbDataForTechnoCommercial(
    source: ProjectStep | PreQualificationBid | Record<string, unknown> | null | undefined,
  ): boolean {
    if (!source) return false;
    return Boolean(this.extractPqbNoFromSource(source)) || this.extractPqbItemsFromSource(source).length > 0;
  }

  pickLatestPqbCandidate(candidates: ProjectStep[]): ProjectStep | undefined {
    if (!candidates || candidates.length === 0) return undefined;

    const getTimestamp = (dtStr?: string | null): number => {
      if (dtStr) {
        const t = new Date(dtStr).getTime();
        if (!isNaN(t) && t > 0) return t;
      }
      return 0;
    };

    const sorted = [...candidates].sort((a, b) => {
      // 1. Prefer explicit pipeline step_order when present on both steps (authoritative latest step in pipeline)
      const stepOrderA = Number(a.step_order) || 0;
      const stepOrderB = Number(b.step_order) || 0;
      if (stepOrderA > 0 && stepOrderB > 0 && stepOrderA !== stepOrderB) {
        return stepOrderB - stepOrderA;
      }

      // 2. Prefer explicit updated_at / created_at timestamps when present on both steps
      const editTimeA = getTimestamp(a.updated_at || a.created_at);
      const editTimeB = getTimestamp(b.updated_at || b.created_at);
      if (editTimeA > 0 && editTimeB > 0 && editTimeA !== editTimeB) {
        return editTimeB - editTimeA;
      }

      // 3. Prefer explicit step_number sequence over completed_at (avoids backend timezone skew)
      const stepNumA = Number(a.step_number) || 0;
      const stepNumB = Number(b.step_number) || 0;
      if (stepNumA > 0 && stepNumB > 0 && stepNumA !== stepNumB) {
        return stepNumB - stepNumA;
      }

      // 4. Compare completed_at only when present on both steps
      const completedA = getTimestamp(a.completed_at);
      const completedB = getTimestamp(b.completed_at);
      if (completedA > 0 && completedB > 0 && completedA !== completedB) {
        return completedB - completedA;
      }

      // 5. Completed steps take precedence over incomplete drafts when timestamps/order tie
      if (a.status === 'completed' && b.status !== 'completed') return -1;
      if (b.status === 'completed' && a.status !== 'completed') return 1;

      // 6. Prefer candidate with inline PQB data as tiebreaker
      const hasDataA = this.hasPqbDataForTechnoCommercial(a) ? 1 : 0;
      const hasDataB = this.hasPqbDataForTechnoCommercial(b) ? 1 : 0;
      if (hasDataA !== hasDataB) return hasDataB - hasDataA;

      // 7. When timestamps & step order are equal, Bid Document for PQB is downstream of National PQB
      const stageA = this.isPqbBidDocStep(a) ? 2 : 1;
      const stageB = this.isPqbBidDocStep(b) ? 2 : 1;
      if (stageA !== stageB) return stageB - stageA;

      return (Number(b.id) || 0) - (Number(a.id) || 0);
    });

    return sorted[0];
  }

  resolveLatestPqbStepFromList(steps: ProjectStep[]): ProjectStep | null {
    if (!Array.isArray(steps) || steps.length === 0) return null;

    const currentStep = typeof this.step === 'function' ? this.step() : null;
    const candidates = steps.filter((s) => {
      if (currentStep && s.id && currentStep.id && s.id === currentStep.id) {
        return false;
      }
      return this.isPqbOrPqbBidDocStep(s);
    });
    if (candidates.length === 0) return null;

    // When editing an existing step, prefer PQB steps strictly preceding it in the pipeline
    const currentOrder = currentStep ? Number(currentStep.step_order ?? currentStep.step_number ?? 0) : 0;
    let scoped = candidates;
    if (currentOrder > 0) {
      const prior = candidates.filter((s) => {
        const ord = Number(s.step_order ?? s.step_number ?? 0);
        return ord > 0 && ord < currentOrder;
      });
      if (prior.length > 0) {
        scoped = prior;
      }
    }

    return this.pickLatestPqbCandidate(scoped) || scoped[0];
  }

  getAvailablePqbStepForTechnoCommercial(): ProjectStep | null {
    const inMemory = typeof this.existingSteps === 'function' ? this.existingSteps() : this.existingSteps;
    const steps: ProjectStep[] = Array.isArray(inMemory) ? inMemory : [];
    return this.resolveLatestPqbStepFromList(steps);
  }

  private lookupUnitFromInMemoryNationalPqb(description: string): string {
    const needle = description.trim().toLowerCase();
    if (!needle) return '';

    const inMemory = typeof this.existingSteps === 'function' ? this.existingSteps() : this.existingSteps;
    if (!Array.isArray(inMemory) || inMemory.length === 0) return '';

    const pqbSteps = inMemory.filter((s) => this.isNationalPqbStep(s));
    const latestPqb = this.pickLatestPqbCandidate(pqbSteps);
    if (!latestPqb) return '';

    const pqbItems = this.extractPqbItemsFromSource(latestPqb);
    const match = pqbItems.find((it) => {
      const itDesc = String(it['description'] || '').trim().toLowerCase();
      return itDesc === needle;
    });
    if (!match) return '';

    return String(
      match['unit'] || match['original_unit'] || '',
    ).trim();
  }

  populateTechnoCommercialRequirementsTable(items: Array<Record<string, unknown>>): void {
    const def = typeof this.resolvedDef === 'function' ? this.resolvedDef() : null;
    if (!def || !def.tableConfig) return;

    const rowsArray = new FormArray<FormGroup>([]);
    items.forEach((item, idx) => {
      const desc = String(
        item['corrigendum_description'] ||
        item['description'] ||
        item['original_description'] ||
        `Item ${idx + 1}`,
      ).trim();

      const qty =
        item['corrigendum_quantity'] !== null && item['corrigendum_quantity'] !== undefined
          ? Number(item['corrigendum_quantity'])
          : item['quantity'] !== null && item['quantity'] !== undefined
            ? Number(item['quantity'])
            : item['original_quantity'] !== null && item['original_quantity'] !== undefined
              ? Number(item['original_quantity'])
              : null;

      let unit = String(
        item['corrigendum_unit'] ||
        item['unit'] ||
        item['uom'] ||
        item['unit_of_measurement'] ||
        item['original_unit'] ||
        '',
      ).trim();

      if (!unit && desc) {
        unit = this.lookupUnitFromInMemoryNationalPqb(desc);
      }

      rowsArray.push(
        this.createTableRowGroup(def, {
          sr_no: idx + 1,
          description: desc,
          unit,
          quantity: qty,
        }),
      );
    });

    if (rowsArray.length > 0) {
      this.tableFormArray.set(rowsArray);
      this.tableVersion.update((v) => v + 1);
      this.cdr?.markForCheck?.();
    }
  }

  loadForTechnoCommercialTender(showNotification = true): void {
    if (typeof this.fetchingTechnoCommercialPqb === 'function' && this.fetchingTechnoCommercialPqb()) return;
    const pId = typeof this.projectId === 'function' ? this.projectId() : (this.projectId as unknown as number);
    if (!pId) return;

    const availableStep = this.getAvailablePqbStepForTechnoCommercial();
    if (availableStep) {
      if (this.isPqbBidDocStep(availableStep)) {
        this.fetchLatestPqbBidDocForTechnoCommercial(pId, availableStep, showNotification);
      } else {
        this.fetchLatestNationalPqbForTechnoCommercial(pId, availableStep, showNotification);
      }
      return;
    }

    // When existingSteps has no PQB / PQB Bid Doc step (e.g. opened from Form Entries view),
    // inspect project pipeline steps first so we ONLY call the single latest PQB step's API.
    if (this.projectStepService && typeof this.projectStepService.getSteps === 'function') {
      this.fetchingTechnoCommercialPqb.set(true);
      this.projectStepService
        .getSteps(pId)
        .pipe(
          timeout({ each: 4000, with: () => of([] as ProjectStep[]) }),
          catchError(() => of([] as ProjectStep[])),
        )
        .subscribe({
          next: (allSteps) => {
            this.fetchingTechnoCommercialPqb.set(false);
            const resolvedStep = this.resolveLatestPqbStepFromList(allSteps || []);
            if (resolvedStep) {
              if (this.isPqbBidDocStep(resolvedStep)) {
                this.fetchLatestPqbBidDocForTechnoCommercial(pId, resolvedStep, showNotification);
              } else {
                this.fetchLatestNationalPqbForTechnoCommercial(pId, resolvedStep, showNotification);
              }
              return;
            }
            if (Array.isArray(allSteps) && allSteps.length > 0) {
              if (showNotification) {
                this.messageService?.add({
                  severity: 'warn',
                  summary: 'PQB Not Found',
                  detail:
                    'No National Pre-Qualification Bid (PQB) or Bid Document for PQB step found in this project.',
                });
              }
              return;
            }
            // Fallback: call ONLY ONE endpoint (National PQB) — never both at once
            this.fetchLatestNationalPqbForTechnoCommercial(pId, null, showNotification);
          },
          error: () => {
            this.fetchingTechnoCommercialPqb.set(false);
            this.fetchLatestNationalPqbForTechnoCommercial(pId, null, showNotification);
          },
        });
      return;
    }

    // No pipeline steps available: call ONLY ONE endpoint (Bid Doc PQB if known, else National PQB)
    if (this.isPqbBidDocAvailable()) {
      this.fetchLatestPqbBidDocForTechnoCommercial(pId, null, showNotification);
    } else {
      this.fetchLatestNationalPqbForTechnoCommercial(pId, null, showNotification);
    }
  }

  private fetchLatestPqbBidDocForTechnoCommercial(
    pId: number,
    availableStep: ProjectStep | null,
    showNotification: boolean,
  ): void {
    const pqbBidDocDef = getFormDefinition('FORM_02_PQB_BID_DOCUMENT');
    if (!pqbBidDocDef || !this.formApiService || typeof this.formApiService.getLatestEntry !== 'function') {
      if (availableStep && this.hasPqbDataForTechnoCommercial(availableStep)) {
        this.applyPqbStepToTechnoCommercial(availableStep, showNotification);
      }
      this.fetchingTechnoCommercialPqb.set(false);
      return;
    }

    this.fetchingTechnoCommercialPqb.set(true);

    this.formApiService
      .getLatestEntry(pqbBidDocDef, pId)
      .pipe(
        catchError(() => of(null)),
        finalize(() => this.fetchingTechnoCommercialPqb.set(false)),
      )
      .subscribe({
        next: (latestBidDoc) => {
          const candidate =
            latestBidDoc && this.hasPqbDataForTechnoCommercial(latestBidDoc)
              ? latestBidDoc
              : availableStep && this.hasPqbDataForTechnoCommercial(availableStep)
                ? availableStep
                : latestBidDoc;

          if (candidate && this.hasPqbDataForTechnoCommercial(candidate)) {
            this.applyPqbStepToTechnoCommercial(candidate, showNotification);
          } else {
            this.technoCommercialLinkedPqbStep?.set?.(null);
            this.cdr?.markForCheck?.();
            if (showNotification) {
              this.messageService?.add({
                severity: 'warn',
                summary: 'Bid Document for PQB Not Found',
                detail: 'No latest Bid Document for PQB found for this project to patch.',
              });
            }
          }
        },
        error: () => {
          if (availableStep && this.hasPqbDataForTechnoCommercial(availableStep)) {
            this.applyPqbStepToTechnoCommercial(availableStep, showNotification);
          } else {
            this.technoCommercialLinkedPqbStep?.set?.(null);
            this.cdr?.markForCheck?.();
            if (showNotification) {
              this.messageService?.add({
                severity: 'info',
                summary: 'Bid Document for PQB Unavailable',
                detail: 'Could not fetch latest Bid Document for PQB for this project.',
              });
            }
          }
        },
      });
  }

  private fetchLatestNationalPqbForTechnoCommercial(
    pId: number,
    availableStep: ProjectStep | null,
    showNotification: boolean,
  ): void {
    const pqbDef = getFormDefinition('FORM_01_PQB');
    const fetchLatestPqb$: Observable<PreQualificationBid | ProjectStep | null> | null =
      this.preQualificationBidService && typeof this.preQualificationBidService.getLatest === 'function'
        ? this.preQualificationBidService.getLatest(pId)
        : pqbDef && this.formApiService && typeof this.formApiService.getLatestEntry === 'function'
          ? this.formApiService.getLatestEntry(pqbDef, pId)
          : null;

    if (!fetchLatestPqb$) {
      if (availableStep && this.hasPqbDataForTechnoCommercial(availableStep)) {
        this.applyPqbStepToTechnoCommercial(availableStep, showNotification);
      }
      this.fetchingTechnoCommercialPqb.set(false);
      return;
    }

    this.fetchingTechnoCommercialPqb.set(true);

    fetchLatestPqb$
      .pipe(
        catchError(() => of(null)),
        finalize(() => this.fetchingTechnoCommercialPqb.set(false)),
      )
      .subscribe({
        next: (latestPqb) => {
          const validLatestPqb = unwrapLatestApiRecord(latestPqb);
          const convertedLatest = validLatestPqb
            ? this.convertPqbToProjectStep(
                validLatestPqb,
                availableStep || undefined,
                pId,
              )
            : null;

          const candidate =
            convertedLatest && this.hasPqbDataForTechnoCommercial(convertedLatest)
              ? convertedLatest
              : availableStep && this.hasPqbDataForTechnoCommercial(availableStep)
                ? availableStep
                : convertedLatest;

          if (candidate && this.hasPqbDataForTechnoCommercial(candidate)) {
            this.applyPqbStepToTechnoCommercial(candidate, showNotification);
          } else {
            this.technoCommercialLinkedPqbStep?.set?.(null);
            this.cdr?.markForCheck?.();
            if (showNotification) {
              this.messageService?.add({
                severity: 'warn',
                summary: 'National PQB Not Found',
                detail: 'No latest National Pre-Qualification Bid found for this project to patch.',
              });
            }
          }
        },
        error: () => {
          if (availableStep && this.hasPqbDataForTechnoCommercial(availableStep)) {
            this.applyPqbStepToTechnoCommercial(availableStep, showNotification);
          } else {
            this.technoCommercialLinkedPqbStep?.set?.(null);
            this.cdr?.markForCheck?.();
            if (showNotification) {
              this.messageService?.add({
                severity: 'info',
                summary: 'National PQB Unavailable',
                detail: 'Could not fetch latest National Pre-Qualification Bid for this project.',
              });
            }
          }
        },
      });
  }

  private fetchLatestPqbFallbackForTechnoCommercial(
    pId: number,
    showNotification: boolean,
  ): void {
    // Call ONLY ONE endpoint (never call both PQB endpoints at the same time)
    if (this.isPqbBidDocAvailable()) {
      this.fetchLatestPqbBidDocForTechnoCommercial(pId, null, showNotification);
    } else {
      this.fetchLatestNationalPqbForTechnoCommercial(pId, null, showNotification);
    }
  }

  private applyPqbStepToTechnoCommercial(
    step: ProjectStep,
    showNotification: boolean,
  ): void {
    this.technoCommercialLinkedPqbStep.set(step);
    const pqbNo = this.extractPqbNoFromSource(step);

    const fg = this.formGroup();
    if (fg && pqbNo && fg.get('pqb_no')) {
      const currentPqbNo = String(fg.get('pqb_no')?.value || '').trim();
      if (showNotification || !currentPqbNo) {
        fg.patchValue({ pqb_no: pqbNo });
        fg.get('pqb_no')?.markAsDirty();
        this.formVersion.update((v) => v + 1);
        this.cdr?.markForCheck?.();
      }
    }

    const pqbItems = this.extractPqbItemsFromSource(step);
    const currentRowsCount = typeof this.tableFormArray === 'function' ? this.tableFormArray().length : 0;
    if (pqbItems.length > 0 && (showNotification || currentRowsCount === 0)) {
      this.populateTechnoCommercialRequirementsTable(pqbItems);
    }

    if (showNotification) {
      const sourceName =
        step.step_name ||
        (step.form_code ? getFormDefinition(step.form_code)?.name : null) ||
        (this.isPqbBidDocStep(step)
          ? 'Bid Document for PQB'
          : 'National Pre-Qualification Bid (PQB)');

      if (pqbItems.length > 0) {
        this.messageService?.add({
          severity: 'success',
          summary: 'Requirements Loaded from PQB',
          detail: pqbNo
            ? `Loaded PQB No. "${pqbNo}" and ${pqbItems.length} requirement items from latest ${sourceName}.`
            : `Loaded ${pqbItems.length} requirement items from latest ${sourceName}.`,
        });
      } else if (pqbNo) {
        this.messageService?.add({
          severity: 'success',
          summary: 'PQB No. Patched',
          detail: `Patched PQB No. "${pqbNo}" from latest ${sourceName}.`,
        });
      }
    }
  }

  resolveLinkedPqbStepForTechnoCommercial(): void {
    if (this.technoCommercialLinkedPqbStep()) return;
    const step = this.getAvailablePqbStepForTechnoCommercial();
    if (step) {
      this.technoCommercialLinkedPqbStep.set(step);
    }
  }

  // ── Form 29: Bid Document - Techno Commercial Tender Auto-Patching ───
  // Tender Title, Tender No., and Tender Issue Date <- Techno Commercial Tender (FORM_30_TECHNO_COMMERCIAL_TENDER)
  // Requirements data <- Latest of Bid Document for PQB (FORM_02_PQB_BID_DOCUMENT) / National Pre-Qualification Bid (FORM_01_PQB)
  getBidDocTechnoPqbSourceStepName(): string {
    const linked =
      typeof this.bidDocTechnoLinkedPqbBidDocStep === 'function'
        ? this.bidDocTechnoLinkedPqbBidDocStep()
        : null;
    if (linked) {
      return (
        linked.step_name ||
        (linked.form_code ? getFormDefinition(linked.form_code)?.name : null) ||
        (this.isPqbBidDocStep(linked)
          ? 'latest Bid Document for PQB'
          : 'latest National Pre-Qualification Bid (PQB)')
      );
    }
    const available = this.getAvailablePqbStepForBidDocTechnoCommercial();
    if (available) {
      return (
        available.step_name ||
        (available.form_code ? getFormDefinition(available.form_code)?.name : null) ||
        (this.isPqbBidDocStep(available)
          ? 'latest Bid Document for PQB'
          : 'latest National Pre-Qualification Bid (PQB)')
      );
    }
    if (this.isPqbBidDocAvailable()) {
      return 'latest Bid Document for PQB';
    }
    if (this.isNationalPqbAvailable()) {
      return 'latest National Pre-Qualification Bid (PQB)';
    }
    return 'latest Bid Document for PQB / National Pre-Qualification Bid (PQB)';
  }

  getBidDocTechnoPqbFetchButtonLabel(): string {
    const linked =
      typeof this.bidDocTechnoLinkedPqbBidDocStep === 'function'
        ? this.bidDocTechnoLinkedPqbBidDocStep()
        : null;
    if (linked) {
      return this.isPqbBidDocStep(linked) ? 'Fetch from Bid Doc PQB' : 'Fetch from National PQB';
    }
    const available = this.getAvailablePqbStepForBidDocTechnoCommercial();
    if (available) {
      return this.isPqbBidDocStep(available) ? 'Fetch from Bid Doc PQB' : 'Fetch from National PQB';
    }
    if (this.isPqbBidDocAvailable()) {
      return 'Fetch from Bid Doc PQB';
    }
    if (this.isNationalPqbAvailable()) {
      return 'Fetch from National PQB';
    }
    return 'Fetch from Bid Doc PQB / PQB';
  }

  private getPqbSourceDisplayName(step: ProjectStep): string {
    return (
      step.step_name ||
      (step.form_code ? getFormDefinition(step.form_code)?.name : null) ||
      (this.isPqbBidDocStep(step)
        ? 'Bid Document for PQB'
        : 'National Pre-Qualification Bid (PQB)')
    );
  }

  isTechnoCommercialTenderStep(s: ProjectStep | null | undefined): boolean {
    return resolveStepFormCode(s) === 'FORM_30_TECHNO_COMMERCIAL_TENDER';
  }

  extractTechnoCommercialDetails(
    source: ProjectStep | Record<string, unknown> | null | undefined,
  ): { tender_title: string; tender_no: string; tender_issue_date: string } {
    const { raw, inner, merged } = this.unwrapStepRecord(source);

    const tender_title = String(
      inner['tender_title'] ||
      raw['tender_title'] ||
      merged['techno_title'] ||
      merged['title'] ||
      '',
    ).trim();

    const tender_no = String(
      inner['tender_no'] ||
      raw['tender_no'] ||
      '',
    ).trim();

    const rawIssueDate =
      inner['tender_issue_date'] ??
      raw['tender_issue_date'] ??
      null;

    const tender_issue_date = rawIssueDate
      ? formatLocalDate(rawIssueDate as string | Date) || String(rawIssueDate).trim()
      : '';

    return { tender_title, tender_no, tender_issue_date };
  }

  hasTechnoCommercialTenderDetails(
    source: ProjectStep | Record<string, unknown> | null | undefined,
  ): boolean {
    if (!source) return false;
    const details = this.extractTechnoCommercialDetails(source);
    return Boolean(details.tender_title || details.tender_no || details.tender_issue_date);
  }

  getAvailableTechnoCommercialTenderStep(): ProjectStep | null {
    const inMemory = typeof this.existingSteps === 'function' ? this.existingSteps() : this.existingSteps;
    const steps: ProjectStep[] = Array.isArray(inMemory) ? inMemory : [];

    const candidates = steps.filter((s) => this.isTechnoCommercialTenderStep(s));
    if (candidates.length === 0) return null;

    const validCandidates = candidates.filter((s) => this.hasTechnoCommercialTenderDetails(s));
    const pool = validCandidates.length > 0 ? validCandidates : candidates;

    const getStepTimestamp = (s: ProjectStep): number => {
      const dtStr = s.updated_at || s.created_at || s.completed_at;
      if (dtStr) {
        const t = new Date(dtStr).getTime();
        if (!isNaN(t) && t > 0) return t;
      }
      return 0;
    };

    const sorted = [...pool].sort((a, b) => {
      const hasA = this.hasTechnoCommercialTenderDetails(a) ? 1 : 0;
      const hasB = this.hasTechnoCommercialTenderDetails(b) ? 1 : 0;
      if (hasA !== hasB) return hasB - hasA;

      const timeDiff = getStepTimestamp(b) - getStepTimestamp(a);
      if (timeDiff !== 0) return timeDiff;

      if (a.status === 'completed' && b.status !== 'completed') return -1;
      if (b.status === 'completed' && a.status !== 'completed') return 1;

      const orderDiff = (b.step_number ?? b.step_order ?? 0) - (a.step_number ?? a.step_order ?? 0);
      if (orderDiff !== 0) return orderDiff;

      return (Number(b.id) || 0) - (Number(a.id) || 0);
    });

    return sorted[0] || null;
  }

  getAvailablePqbBidDocStep(): ProjectStep | null {
    const inMemory = typeof this.existingSteps === 'function' ? this.existingSteps() : this.existingSteps;
    const steps: ProjectStep[] = Array.isArray(inMemory) ? inMemory : [];

    const candidates = steps.filter((s) => this.isPqbBidDocStep(s));
    if (candidates.length === 0) return null;

    return this.pickLatestPqbCandidate(candidates) || candidates[0];
  }

  getAvailablePqbStepForBidDocTechnoCommercial(): ProjectStep | null {
    const inMemory = typeof this.existingSteps === 'function' ? this.existingSteps() : this.existingSteps;
    const steps: ProjectStep[] = Array.isArray(inMemory) ? inMemory : [];
    return this.resolveLatestPqbStepFromList(steps);
  }

  private fetchLatestPqbBidDocCandidate$(
    pId: number,
    fallbackStep: ProjectStep | null,
  ): Observable<ProjectStep | null> {
    const pqbBidDocDef = getFormDefinition('FORM_02_PQB_BID_DOCUMENT');
    const hasFormApi = Boolean(
      this.formApiService && typeof this.formApiService.getLatestEntry === 'function',
    );
    if (!pqbBidDocDef || !hasFormApi) {
      return of(
        fallbackStep && this.extractPqbItemsFromSource(fallbackStep).length > 0
          ? fallbackStep
          : null,
      );
    }

    return this.formApiService.getLatestEntry(pqbBidDocDef, pId).pipe(
      catchError(() => of(null)),
      map((latestBidDoc) => {
        if (latestBidDoc && this.extractPqbItemsFromSource(latestBidDoc).length > 0) {
          return latestBidDoc;
        }
        return fallbackStep && this.extractPqbItemsFromSource(fallbackStep).length > 0
          ? fallbackStep
          : null;
      }),
    );
  }

  private fetchLatestNationalPqbCandidate$(
    pId: number,
    fallbackStep: ProjectStep | null,
  ): Observable<ProjectStep | null> {
    const pqbDef = getFormDefinition('FORM_01_PQB');
    const hasPqbService = Boolean(
      this.preQualificationBidService && typeof this.preQualificationBidService.getLatest === 'function',
    );
    const hasFormApi = Boolean(
      this.formApiService && typeof this.formApiService.getLatestEntry === 'function',
    );

    const fetch$: Observable<PreQualificationBid | ProjectStep | null> | null = hasPqbService
      ? this.preQualificationBidService!.getLatest(pId)
      : pqbDef && hasFormApi
        ? this.formApiService.getLatestEntry(pqbDef, pId)
        : null;

    if (!fetch$) {
      return of(
        fallbackStep && this.extractPqbItemsFromSource(fallbackStep).length > 0
          ? fallbackStep
          : null,
      );
    }

    return fetch$.pipe(
      catchError(() => of(null)),
      map((latestPqb) => {
        const validLatestPqb = unwrapLatestApiRecord(latestPqb);
        const converted = validLatestPqb
          ? this.convertPqbToProjectStep(
              validLatestPqb,
              fallbackStep || undefined,
              pId,
            )
          : null;
        if (converted && this.extractPqbItemsFromSource(converted).length > 0) {
          return converted;
        }
        return fallbackStep && this.extractPqbItemsFromSource(fallbackStep).length > 0
          ? fallbackStep
          : null;
      }),
    );
  }

  private fetchLatestPqbSourceFromResolvedStep$(
    pId: number,
    resolvedStep: ProjectStep,
  ): Observable<ProjectStep | null> {
    // Call ONLY the single latest step's endpoint (never call both PQB endpoints)
    if (this.isPqbBidDocStep(resolvedStep)) {
      return this.fetchLatestPqbBidDocCandidate$(pId, resolvedStep);
    }
    return this.fetchLatestNationalPqbCandidate$(pId, resolvedStep);
  }

  private fetchSingleDefaultPqbSourceForBidDocTechnoCommercial$(
    pId: number,
  ): Observable<ProjectStep | null> {
    // Never fire two PQB calls: pick the single applicable endpoint
    if (this.isPqbBidDocAvailable()) {
      return this.fetchLatestPqbBidDocCandidate$(pId, null);
    }
    if (this.isNationalPqbAvailable()) {
      return this.fetchLatestNationalPqbCandidate$(pId, null);
    }
    return this.fetchLatestNationalPqbCandidate$(pId, null);
  }

  private fetchLatestPqbSourceForBidDocTechnoCommercial$(
    pId: number,
    availablePqbStep: ProjectStep | null,
  ): Observable<ProjectStep | null> {
    if (availablePqbStep) {
      return this.fetchLatestPqbSourceFromResolvedStep$(pId, availablePqbStep);
    }

    if (this.projectStepService && typeof this.projectStepService.getSteps === 'function') {
      return this.projectStepService.getSteps(pId).pipe(
        timeout({ each: 4000, with: () => of([] as ProjectStep[]) }),
        catchError(() => of([] as ProjectStep[])),
        switchMap((allSteps) => {
          const resolvedStep = this.resolveLatestPqbStepFromList(allSteps || []);
          if (resolvedStep) {
            return this.fetchLatestPqbSourceFromResolvedStep$(pId, resolvedStep);
          }
          if (Array.isArray(allSteps) && allSteps.length > 0) {
            return of(null);
          }
          return this.fetchSingleDefaultPqbSourceForBidDocTechnoCommercial$(pId);
        }),
      );
    }

    return this.fetchSingleDefaultPqbSourceForBidDocTechnoCommercial$(pId);
  }

  populateBidDocTechnoCommercialItemsTable(items: Array<Record<string, unknown>>): void {
    const def = typeof this.resolvedDef === 'function' ? this.resolvedDef() : null;
    if (!def || !def.tableConfig) return;

    const rowsArray = new FormArray<FormGroup>([]);
    items.forEach((item, idx) => {
      const desc = String(
        item['corrigendum_description'] ||
        item['description'] ||
        item['original_description'] ||
        `Item ${idx + 1}`,
      ).trim();

      const hsn = String(item['hsn_sac'] || '').trim();

      const rawQty =
        item['corrigendum_quantity'] !== null && item['corrigendum_quantity'] !== undefined && item['corrigendum_quantity'] !== ''
          ? item['corrigendum_quantity']
          : item['quantity'] !== null && item['quantity'] !== undefined && item['quantity'] !== ''
            ? item['quantity']
            : item['qty'] !== null && item['qty'] !== undefined && item['qty'] !== ''
              ? item['qty']
              : item['original_quantity'] !== null && item['original_quantity'] !== undefined && item['original_quantity'] !== ''
                ? item['original_quantity']
                : null;
      const qty = rawQty !== null && !isNaN(Number(rawQty)) ? Number(rawQty) : null;

      const unitPrice =
        item['unit_price'] !== null && item['unit_price'] !== undefined && item['unit_price'] !== ''
          ? Number(item['unit_price'])
          : null;

      const totalAmt =
        qty !== null && unitPrice !== null ? Number((qty * unitPrice).toFixed(2)) : null;

      rowsArray.push(
        this.createTableRowGroup(def, {
          sr_no: idx + 1,
          description: desc,
          hsn_sac: hsn,
          quantity: qty,
          unit_price: unitPrice,
          total_amount: totalAmt,
        }),
      );
    });

    if (rowsArray.length > 0) {
      this.tableFormArray.set(rowsArray);
      this.tableVersion.update((v) => v + 1);
      this.cdr?.markForCheck?.();
    }
  }

  loadForBidDocumentTechnoCommercial(showNotification = true): void {
    if (
      typeof this.fetchingBidDocTechnoCommercial === 'function' &&
      this.fetchingBidDocTechnoCommercial()
    ) {
      return;
    }
    const pId = typeof this.projectId === 'function' ? this.projectId() : (this.projectId as unknown as number);
    if (!pId) return;

    const availableTechnoStep = this.getAvailableTechnoCommercialTenderStep();
    const availablePqbStep = this.getAvailablePqbStepForBidDocTechnoCommercial();

    const hasTechnoService = Boolean(
      this.technoCommercialTenderService &&
        typeof this.technoCommercialTenderService.getLatest === 'function',
    );
    const hasFormApi = Boolean(
      this.formApiService && typeof this.formApiService.getLatestEntry === 'function',
    );
    const hasPqbService = Boolean(
      this.preQualificationBidService && typeof this.preQualificationBidService.getLatest === 'function',
    );
    if (!hasTechnoService && !hasFormApi && !hasPqbService) {
      this.applySourcesToBidDocTechnoCommercial(
        availableTechnoStep && this.hasTechnoCommercialTenderDetails(availableTechnoStep)
          ? availableTechnoStep
          : null,
        availablePqbStep && this.extractPqbItemsFromSource(availablePqbStep).length > 0
          ? availablePqbStep
          : null,
        showNotification,
      );
      return;
    }

    const techno$: Observable<ProjectStep | null> = this.fetchLatestTechnoCommercialTender$(pId);
    const pqbSource$ = this.fetchLatestPqbSourceForBidDocTechnoCommercial$(pId, availablePqbStep);

    this.fetchingBidDocTechnoCommercial.set(true);

    forkJoin({ techno: techno$, pqbSource: pqbSource$ })
      .pipe(finalize(() => this.fetchingBidDocTechnoCommercial.set(false)))
      .subscribe({
        next: ({ techno, pqbSource }) => {
          const technoCandidate =
            techno && this.hasTechnoCommercialTenderDetails(techno)
              ? techno
              : availableTechnoStep && this.hasTechnoCommercialTenderDetails(availableTechnoStep)
                ? availableTechnoStep
                : null;

          this.applySourcesToBidDocTechnoCommercial(
            technoCandidate,
            pqbSource,
            showNotification,
          );
        },
        error: () => {
          this.applySourcesToBidDocTechnoCommercial(
            availableTechnoStep && this.hasTechnoCommercialTenderDetails(availableTechnoStep)
              ? availableTechnoStep
              : null,
            availablePqbStep && this.extractPqbItemsFromSource(availablePqbStep).length > 0
              ? availablePqbStep
              : null,
            showNotification,
          );
        },
      });
  }

  private fetchLatestTechnoCommercialTender$(pId: number): Observable<ProjectStep | null> {
    const technoDef = getFormDefinition('FORM_30_TECHNO_COMMERCIAL_TENDER');
    if (!technoDef) return of(null);

    if (
      this.technoCommercialTenderService &&
      typeof this.technoCommercialTenderService.getLatest === 'function'
    ) {
      return this.technoCommercialTenderService.getLatest(pId).pipe(
        map((tender) =>
          tender
            ? normalizeBackendEntityToStep(
                tender as unknown as Record<string, unknown>,
                technoDef,
                pId,
              )
            : null,
        ),
        catchError(() => of(null)),
      );
    }

    if (this.formApiService && typeof this.formApiService.getLatestEntry === 'function') {
      return this.formApiService.getLatestEntry(technoDef, pId).pipe(catchError(() => of(null)));
    }

    return of(null);
  }

  loadPqbBidDocItemsForBidDocTechnoCommercial(showNotification = true): void {
    if (
      typeof this.fetchingBidDocTechnoCommercial === 'function' &&
      this.fetchingBidDocTechnoCommercial()
    ) {
      return;
    }
    const pId = typeof this.projectId === 'function' ? this.projectId() : (this.projectId as unknown as number);
    if (!pId) return;

    const availablePqbStep = this.getAvailablePqbStepForBidDocTechnoCommercial();
    const hasFormApi = Boolean(
      this.formApiService && typeof this.formApiService.getLatestEntry === 'function',
    );
    const hasPqbService = Boolean(
      this.preQualificationBidService && typeof this.preQualificationBidService.getLatest === 'function',
    );

    if (!hasFormApi && !hasPqbService) {
      const items = availablePqbStep ? this.extractPqbItemsFromSource(availablePqbStep) : [];
      if (availablePqbStep && items.length > 0) {
        this.bidDocTechnoLinkedPqbBidDocStep.set(availablePqbStep);
        this.populateBidDocTechnoCommercialItemsTable(items);
        if (showNotification) {
          const sourceName = this.getPqbSourceDisplayName(availablePqbStep);
          this.messageService?.add({
            severity: 'success',
            summary: `Requirements Loaded from ${sourceName}`,
            detail: `Loaded ${items.length} requirement items from latest ${sourceName}.`,
          });
        }
      } else if (showNotification) {
        this.messageService?.add({
          severity: 'warn',
          summary: 'PQB Requirements Not Found',
          detail:
            'No Requirements data found in Bid Document for PQB or National Pre-Qualification Bid (PQB) for this project.',
        });
      }
      return;
    }

    this.fetchingBidDocTechnoCommercial.set(true);

    this.fetchLatestPqbSourceForBidDocTechnoCommercial$(pId, availablePqbStep)
      .pipe(finalize(() => this.fetchingBidDocTechnoCommercial.set(false)))
      .subscribe({
        next: (candidate) => {
          if (candidate && this.extractPqbItemsFromSource(candidate).length > 0) {
            const items = this.extractPqbItemsFromSource(candidate);
            this.bidDocTechnoLinkedPqbBidDocStep?.set?.(candidate);
            this.populateBidDocTechnoCommercialItemsTable(items);
            if (showNotification) {
              const sourceName = this.getPqbSourceDisplayName(candidate);
              this.messageService?.add({
                severity: 'success',
                summary: `Requirements Loaded from ${sourceName}`,
                detail: `Loaded ${items.length} requirement items from latest ${sourceName}.`,
              });
            }
          } else {
            this.bidDocTechnoLinkedPqbBidDocStep?.set?.(null);
            this.cdr?.markForCheck?.();
            if (showNotification) {
              this.messageService?.add({
                severity: 'warn',
                summary: 'PQB Requirements Not Found',
                detail:
                  'No Requirements data found in Bid Document for PQB or National Pre-Qualification Bid (PQB) for this project.',
              });
            }
          }
        },
        error: () => {
          if (availablePqbStep && this.extractPqbItemsFromSource(availablePqbStep).length > 0) {
            const items = this.extractPqbItemsFromSource(availablePqbStep);
            this.bidDocTechnoLinkedPqbBidDocStep?.set?.(availablePqbStep);
            this.populateBidDocTechnoCommercialItemsTable(items);
          } else {
            this.bidDocTechnoLinkedPqbBidDocStep?.set?.(null);
            this.cdr?.markForCheck?.();
            if (showNotification) {
              this.messageService?.add({
                severity: 'info',
                summary: 'PQB Requirements Unavailable',
                detail:
                  'Could not fetch latest Requirements data from Bid Document for PQB or National Pre-Qualification Bid (PQB) for this project.',
              });
            }
          }
        },
      });
  }

  private applySourcesToBidDocTechnoCommercial(
    technoStep: ProjectStep | null,
    pqbSourceStep: ProjectStep | null,
    showNotification: boolean,
  ): void {
    let patchedTenderFields = false;
    let patchedItemsCount = 0;

    if (technoStep) {
      this.bidDocTechnoLinkedTenderStep?.set?.(technoStep);
      const details = this.extractTechnoCommercialDetails(technoStep);
      const fg = this.formGroup();
      if (fg) {
        const patchPayload: Record<string, unknown> = {};

        if (details.tender_title && fg.get('tender_title')) {
          const cur = String(fg.get('tender_title')?.value || '').trim();
          if (showNotification || !cur) {
            patchPayload['tender_title'] = details.tender_title;
          }
        }
        if (details.tender_no && fg.get('tender_no')) {
          const cur = String(fg.get('tender_no')?.value || '').trim();
          if (showNotification || !cur) {
            patchPayload['tender_no'] = details.tender_no;
          }
        }
        if (details.tender_issue_date && fg.get('tender_issue_date')) {
          const cur = fg.get('tender_issue_date')?.value;
          const parsedDate = parseLocalDate(details.tender_issue_date);
          if (parsedDate && (showNotification || !cur)) {
            patchPayload['tender_issue_date'] = parsedDate;
          }
        }

        if (Object.keys(patchPayload).length > 0) {
          fg.patchValue(patchPayload);
          Object.keys(patchPayload).forEach((k) => fg.get(k)?.markAsDirty());
          const def = typeof this.resolvedDef === 'function' ? this.resolvedDef() : null;
          if (def) {
            validateDateSequence(fg, def.fields);
          }
          this.formVersion.update((v) => v + 1);
          this.cdr?.markForCheck?.();
          patchedTenderFields = true;
        }
      }
    } else {
      this.bidDocTechnoLinkedTenderStep?.set?.(null);
    }

    if (pqbSourceStep) {
      this.bidDocTechnoLinkedPqbBidDocStep?.set?.(pqbSourceStep);
      const pqbItems = this.extractPqbItemsFromSource(pqbSourceStep);
      const currentRowsCount = typeof this.tableFormArray === 'function' ? this.tableFormArray().length : 0;
      if (pqbItems.length > 0 && (showNotification || currentRowsCount === 0)) {
        this.populateBidDocTechnoCommercialItemsTable(pqbItems);
        patchedItemsCount = pqbItems.length;
      }
    } else {
      this.bidDocTechnoLinkedPqbBidDocStep?.set?.(null);
    }

    this.cdr?.markForCheck?.();

    if (showNotification) {
      const pqbSourceName = pqbSourceStep
        ? this.getPqbSourceDisplayName(pqbSourceStep)
        : 'Bid Document for PQB / National Pre-Qualification Bid (PQB)';

      if (patchedTenderFields && patchedItemsCount > 0) {
        this.messageService?.add({
          severity: 'success',
          summary: 'Bid Document Details Patched',
          detail: `Loaded Tender details from Techno Commercial Tender and ${patchedItemsCount} requirement items from ${pqbSourceName}.`,
        });
      } else if (patchedTenderFields) {
        this.messageService?.add({
          severity: 'success',
          summary: 'Tender Details Patched',
          detail: 'Loaded Tender Title, Tender No., and Tender Issue Date from latest Techno Commercial Tender.',
        });
      } else if (patchedItemsCount > 0) {
        this.messageService?.add({
          severity: 'success',
          summary: `Requirements Loaded from ${pqbSourceName}`,
          detail: `Loaded ${patchedItemsCount} requirement items from latest ${pqbSourceName}.`,
        });
      } else {
        this.messageService?.add({
          severity: 'warn',
          summary: 'Linked Steps Not Found',
          detail:
            'No Techno Commercial Tender, Bid Document for PQB, or National Pre-Qualification Bid (PQB) data found for this project to patch.',
        });
      }
    }
  }

  resolveLinkedStepsForBidDocTechnoCommercial(): void {
    if (!this.bidDocTechnoLinkedTenderStep()) {
      const techno = this.getAvailableTechnoCommercialTenderStep();
      if (techno) {
        this.bidDocTechnoLinkedTenderStep.set(techno);
      }
    }
    if (!this.bidDocTechnoLinkedPqbBidDocStep()) {
      const pqbStep = this.getAvailablePqbStepForBidDocTechnoCommercial();
      if (pqbStep) {
        this.bidDocTechnoLinkedPqbBidDocStep.set(pqbStep);
      }
    }

    if (
      (!this.bidDocTechnoLinkedTenderStep() || !this.bidDocTechnoLinkedPqbBidDocStep()) &&
      this.projectStepService &&
      typeof this.projectStepService.getSteps === 'function'
    ) {
      const pId = typeof this.projectId === 'function' ? this.projectId() : (this.projectId as unknown as number);
      if (!pId) return;
      this.projectStepService
        .getSteps(pId)
        .pipe(
          timeout({ each: 4000, with: () => of([] as ProjectStep[]) }),
          catchError(() => of([] as ProjectStep[])),
        )
        .subscribe((allSteps) => {
          const steps = allSteps || [];
          if (!this.bidDocTechnoLinkedTenderStep()) {
            const technoCandidates = steps.filter((s) => this.isTechnoCommercialTenderStep(s));
            if (technoCandidates.length > 0) {
              this.bidDocTechnoLinkedTenderStep.set(technoCandidates[technoCandidates.length - 1]);
            }
          }
          if (!this.bidDocTechnoLinkedPqbBidDocStep()) {
            const pqbStep = this.resolveLatestPqbStepFromList(steps);
            if (pqbStep) {
              this.bidDocTechnoLinkedPqbBidDocStep.set(pqbStep);
            }
          }
          this.cdr?.markForCheck?.();
        });
    }
  }

  // ── Form 5: Notification of Award of Contract (NAC) Auto-Patching ────
  // Awarded Materials + GST (%) <- Bid Document - STE / Bid Document - LTE /
  // Techno-Commercial Bid / Bid Document - ICB / Bid Document
  isBidDocTechnoCommercialStep(s: ProjectStep | null | undefined): boolean {
    return resolveStepFormCode(s) === 'FORM_29_BID_DOC_TECHNO_COMMERCIAL';
  }

  isBidDocIcbStep(s: ProjectStep | null | undefined): boolean {
    return resolveStepFormCode(s) === 'FORM_36_BID_DOC_ICB';
  }

  isBidDocGteStep(s: ProjectStep | null | undefined): boolean {
    return resolveStepFormCode(s) === 'FORM_38_BID_DOC_GTE';
  }

  isBidDocEoiStep(s: ProjectStep | null | undefined): boolean {
    return resolveStepFormCode(s) === 'FORM_39_BID_DOC_EOI';
  }

  isGenericBidDocumentStep(s: ProjectStep | null | undefined): boolean {
    return resolveStepFormCode(s) === 'FORM_15_BID_DOCUMENT';
  }

  isNacSourceBidDocStep(s: ProjectStep | null | undefined): boolean {
    const code = resolveStepFormCode(s);
    return Boolean(code && NAC_SOURCE_FORM_CODES.has(code));
  }

  private resolveNacSourceFormCode(s: ProjectStep | null | undefined): string | null {
    const code = resolveStepFormCode(s);
    return code && NAC_SOURCE_FORM_CODES.has(code) ? code : null;
  }

  hasNacSourceData(s: ProjectStep | Record<string, unknown> | null | undefined): boolean {
    if (!s) return false;
    if (this.extractPqbItemsFromSource(s).length > 0) return true;
    const { merged } = this.unwrapStepRecord(s);
    return extractGstRate(merged) !== null;
  }

  pickLatestNacBidDocCandidate(candidates: ProjectStep[]): ProjectStep | undefined {
    if (!candidates || candidates.length === 0) return undefined;

    const validCandidates = candidates.filter((s) => this.hasNacSourceData(s));
    const pool = validCandidates.length > 0 ? validCandidates : candidates;

    const getTimestamp = (dtStr: string | null | undefined): number => {
      if (dtStr) {
        const t = new Date(dtStr).getTime();
        if (!isNaN(t) && t > 0) return t;
      }
      return 0;
    };

    const sorted = [...pool].sort((a, b) => {
      const hasItemsA = this.extractPqbItemsFromSource(a).length > 0 ? 1 : 0;
      const hasItemsB = this.extractPqbItemsFromSource(b).length > 0 ? 1 : 0;
      if (hasItemsA !== hasItemsB) return hasItemsB - hasItemsA;

      const hasDataA = this.hasNacSourceData(a) ? 1 : 0;
      const hasDataB = this.hasNacSourceData(b) ? 1 : 0;
      if (hasDataA !== hasDataB) return hasDataB - hasDataA;

      // Prefer explicit pipeline step_order when present on both steps
      const stepOrderA = Number(a.step_order) || 0;
      const stepOrderB = Number(b.step_order) || 0;
      if (stepOrderA > 0 && stepOrderB > 0 && stepOrderA !== stepOrderB) {
        return stepOrderB - stepOrderA;
      }

      // Next, prefer explicit updated_at / created_at timestamps
      const editTimeA = getTimestamp(a.updated_at || a.created_at);
      const editTimeB = getTimestamp(b.updated_at || b.created_at);
      if (editTimeA !== editTimeB) return editTimeB - editTimeA;

      // Next, prefer step_number sequence over completed_at (which may have backend timezone skew)
      const stepNumA = Number(a.step_number) || 0;
      const stepNumB = Number(b.step_number) || 0;
      if (stepNumA !== stepNumB) return stepNumB - stepNumA;

      const completedTimeA = getTimestamp(a.completed_at);
      const completedTimeB = getTimestamp(b.completed_at);
      if (completedTimeA !== completedTimeB) return completedTimeB - completedTimeA;

      if (a.status === 'completed' && b.status !== 'completed') return -1;
      if (b.status === 'completed' && a.status !== 'completed') return 1;

      return (Number(b.id) || 0) - (Number(a.id) || 0);
    });

    return sorted[0];
  }

  getAvailableBidDocStepForNac(): ProjectStep | null {
    const inMemory = typeof this.existingSteps === 'function' ? this.existingSteps() : this.existingSteps;
    const steps: ProjectStep[] = Array.isArray(inMemory) ? inMemory : [];

    const candidates = steps.filter((s) => this.isNacSourceBidDocStep(s));
    if (candidates.length === 0) return null;

    return this.pickLatestNacBidDocCandidate(candidates) || candidates[0];
  }

  private formatBidDocDisplayName(step: ProjectStep): string {
    const canonical = this.resolveNacSourceFormCode(step);
    const canonicalName = canonical ? getFormDefinition(canonical)?.name : null;
    const rawName = (step.step_name || '').trim();
    const lowerRaw = rawName.toLowerCase();

    const isGenericRawName =
      !rawName ||
      lowerRaw === 'bid document' ||
      lowerRaw === 'bid doc' ||
      lowerRaw === 'bid submission';

    if (canonical && canonical !== 'FORM_15_BID_DOCUMENT' && isGenericRawName && canonicalName) {
      return canonicalName;
    }

    return (
      rawName ||
      canonicalName ||
      (step.form_code ? getFormDefinition(step.form_code)?.name : null) ||
      'latest Bid Document'
    );
  }

  private getEffectiveNacSourceStep(): ProjectStep | null {
    const available = this.getAvailableBidDocStepForNac();
    const linked = typeof this.nacLinkedStep === 'function' ? this.nacLinkedStep() : null;
    if (linked) {
      if (available) {
        const linkedCode = this.resolveNacSourceFormCode(linked);
        const availableCode = this.resolveNacSourceFormCode(available);
        if (availableCode && linkedCode && availableCode !== linkedCode) {
          return available;
        }
      }
      return linked;
    }
    return available;
  }

  getNacSourceStepName(): string {
    const target = this.getEffectiveNacSourceStep();
    if (target) {
      return this.formatBidDocDisplayName(target);
    }
    return 'latest Bid Document (STE / LTE / Techno-Commercial / ICB / GTE / EOI / Bid Document)';
  }

  getNacFetchButtonLabel(): string {
    const target = this.getEffectiveNacSourceStep();
    const canonical = this.resolveNacSourceFormCode(target);
    switch (canonical) {
      case 'FORM_34_BID_DOC_STE':
        return 'Fetch from Bid Doc STE';
      case 'FORM_31_BID_DOC_LTE':
        return 'Fetch from Bid Doc LTE';
      case 'FORM_29_BID_DOC_TECHNO_COMMERCIAL':
        return 'Fetch from Techno-Commercial Bid';
      case 'FORM_36_BID_DOC_ICB':
        return 'Fetch from Bid Doc ICB';
      case 'FORM_38_BID_DOC_GTE':
        return 'Fetch from Bid Doc GTE';
      case 'FORM_39_BID_DOC_EOI':
        return 'Fetch from Bid Doc EOI';
      case 'FORM_15_BID_DOCUMENT':
      default:
        return 'Fetch from Bid Document';
    }
  }

  populateNacAwardedMaterialsTable(items: Array<Record<string, unknown>>): void {
    const def = typeof this.resolvedDef === 'function' ? this.resolvedDef() : null;
    if (!def || !def.tableConfig) return;

    const rowsArray = new FormArray<FormGroup>([]);
    items.forEach((item, idx) => {
      const desc = String(
        item['corrigendum_description'] ||
        item['description'] ||
        item['original_description'] ||
        `Item ${idx + 1}`,
      ).trim();

      const qty =
        item['quantity'] !== null && item['quantity'] !== undefined && item['quantity'] !== ''
          ? Number(item['quantity'])
          : item['corrigendum_quantity'] !== null &&
              item['corrigendum_quantity'] !== undefined &&
              item['corrigendum_quantity'] !== ''
            ? Number(item['corrigendum_quantity'])
            : null;

      const rawUnitPrice =
        item['per_unit_price'] ?? item['unit_price'] ?? item['price_per_unit'] ?? null;
      const perUnitPrice =
        rawUnitPrice !== null && rawUnitPrice !== undefined && rawUnitPrice !== ''
          ? Number(rawUnitPrice)
          : null;

      const computedTotal =
        qty !== null && perUnitPrice !== null ? Number((qty * perUnitPrice).toFixed(2)) : null;

      const rawTotal = item['total_amount'] ?? item['total_price'] ?? null;
      const totalAmount =
        computedTotal !== null
          ? computedTotal
          : rawTotal !== null && rawTotal !== undefined && rawTotal !== ''
            ? Number(rawTotal)
            : null;

      rowsArray.push(
        this.createTableRowGroup(def, {
          sr_no: idx + 1,
          description: desc,
          quantity: qty,
          per_unit_price: perUnitPrice,
          total_amount: totalAmount,
        }),
      );
    });

    if (rowsArray.length > 0) {
      this.tableFormArray.set(rowsArray);
      this.tableVersion.update((v) => v + 1);
      this.cdr?.markForCheck?.();
    }
  }

  loadForNac(showNotification = true): void {
    if (typeof this.fetchingNacData === 'function' && this.fetchingNacData()) return;
    const pId = typeof this.projectId === 'function' ? this.projectId() : (this.projectId as unknown as number);
    if (!pId) return;

    const availableStep = this.getAvailableBidDocStepForNac();
    const canonicalCode = this.resolveNacSourceFormCode(availableStep);

    if (availableStep && canonicalCode) {
      this.fetchSingleBidDocForNac(pId, canonicalCode, availableStep, showNotification);
      return;
    }

    this.fetchLatestBidDocFallbackForNac(pId, showNotification);
  }

  private fetchSingleBidDocForNac(
    pId: number,
    formCode: string,
    availableStep: ProjectStep,
    showNotification: boolean,
  ): void {
    const sourceDef = getFormDefinition(formCode);
    if (!sourceDef || !this.formApiService || typeof this.formApiService.getLatestEntry !== 'function') {
      if (this.hasNacSourceData(availableStep)) {
        this.applyBidDocStepToNac(availableStep, showNotification);
      }
      this.fetchingNacData.set(false);
      return;
    }

    this.fetchingNacData.set(true);

    this.formApiService
      .getLatestEntry(sourceDef, pId)
      .pipe(
        catchError(() => of(null)),
        finalize(() => this.fetchingNacData.set(false)),
      )
      .subscribe({
        next: (latestStep) => {
          const candidate =
            latestStep && this.hasNacSourceData(latestStep)
              ? latestStep
              : this.hasNacSourceData(availableStep)
                ? availableStep
                : latestStep;

          if (candidate && this.hasNacSourceData(candidate)) {
            this.applyBidDocStepToNac(candidate, showNotification);
          } else {
            this.nacLinkedStep?.set?.(null);
            this.cdr?.markForCheck?.();
            if (showNotification) {
              this.messageService?.add({
                severity: 'warn',
                summary: 'Bid Document Not Found',
                detail: `No latest ${sourceDef.name} data found for this project to patch NAC.`,
              });
            }
          }
        },
        error: () => {
          if (this.hasNacSourceData(availableStep)) {
            this.applyBidDocStepToNac(availableStep, showNotification);
          } else {
            this.nacLinkedStep?.set?.(null);
            this.cdr?.markForCheck?.();
            if (showNotification) {
              this.messageService?.add({
                severity: 'info',
                summary: 'Bid Document Unavailable',
                detail: `Could not fetch latest ${sourceDef.name} for this project.`,
              });
            }
          }
        },
      });
  }

  private fetchLatestBidDocFallbackForNac(pId: number, showNotification: boolean): void {
    if (!this.formApiService || typeof this.formApiService.getLatestEntry !== 'function') {
      if (showNotification) {
        this.messageService?.add({
          severity: 'warn',
          summary: 'Bid Document Not Found',
          detail: 'No preceding Bid Document found for this project to patch NAC.',
        });
      }
      return;
    }

    const sourceCodes = [
      'FORM_34_BID_DOC_STE',
      'FORM_31_BID_DOC_LTE',
      'FORM_29_BID_DOC_TECHNO_COMMERCIAL',
      'FORM_36_BID_DOC_ICB',
      'FORM_38_BID_DOC_GTE',
      'FORM_39_BID_DOC_EOI',
      'FORM_15_BID_DOCUMENT',
    ] as const;

    const requests: Record<string, Observable<ProjectStep | null>> = {};
    for (const code of sourceCodes) {
      const def = getFormDefinition(code);
      requests[code] = def
        ? this.formApiService.getLatestEntry(def, pId).pipe(catchError(() => of(null)))
        : of(null);
    }

    this.fetchingNacData.set(true);

    forkJoin(requests)
      .pipe(finalize(() => this.fetchingNacData.set(false)))
      .subscribe({
        next: (results) => {
          const candidates = Object.values(results).filter(
            (s): s is ProjectStep => Boolean(s && this.hasNacSourceData(s)),
          );
          const latestCandidate = this.pickLatestNacBidDocCandidate(candidates);
          if (latestCandidate) {
            this.applyBidDocStepToNac(latestCandidate, showNotification);
          } else {
            this.nacLinkedStep?.set?.(null);
            this.cdr?.markForCheck?.();
            if (showNotification) {
              this.messageService?.add({
                severity: 'warn',
                summary: 'Bid Document Not Found',
                detail:
                  'No preceding Bid Document (STE, LTE, Techno-Commercial, ICB, GTE, EOI, or Bid Document) found for this project.',
              });
            }
          }
        },
        error: () => {
          this.nacLinkedStep?.set?.(null);
          this.cdr?.markForCheck?.();
          if (showNotification) {
            this.messageService?.add({
              severity: 'info',
              summary: 'Bid Document Unavailable',
              detail: 'Could not fetch latest Bid Document for this project.',
            });
          }
        },
      });
  }

  private applyBidDocStepToNac(step: ProjectStep, showNotification: boolean): void {
    this.nacLinkedStep.set(step);

    const { merged } = this.unwrapStepRecord(step);
    const gstRate = extractGstRate(merged);
    const fg = this.formGroup();
    let patchedGst = false;

    const sourceCurrency = extractStepCurrencyCode(merged);
    if (sourceCurrency && fg && fg.get('currency') && typeof this.onCurrencyChange === 'function') {
      const isDefaultOrPristine = !this.step?.() && Boolean(fg.get('currency')?.pristine);
      if (showNotification || isDefaultOrPristine) {
        this.onCurrencyChange(sourceCurrency);
      }
    }

    if (fg && gstRate !== null && fg.get('gst_pct')) {
      const curGst = fg.get('gst_pct')?.value;
      const isEmptyGst = curGst === null || curGst === undefined || curGst === '';
      if (showNotification || isEmptyGst) {
        fg.patchValue({ gst_pct: gstRate });
        fg.get('gst_pct')?.markAsDirty();
        this.formVersion.update((v) => v + 1);
        this.cdr?.markForCheck?.();
        patchedGst = true;
      }
    }

    const items = this.extractPqbItemsFromSource(step);
    const currentRowsCount = typeof this.tableFormArray === 'function' ? this.tableFormArray().length : 0;
    let patchedItemsCount = 0;

    if (items.length > 0 && (showNotification || currentRowsCount === 0)) {
      this.populateNacAwardedMaterialsTable(items);
      patchedItemsCount = items.length;
    }

    if (showNotification) {
      const sourceName = this.formatBidDocDisplayName(step);

      if (patchedItemsCount > 0 && patchedGst) {
        this.messageService?.add({
          severity: 'success',
          summary: 'Awarded Materials Loaded',
          detail: `Loaded ${patchedItemsCount} awarded materials and GST (${gstRate}%) from ${sourceName}.`,
        });
      } else if (patchedItemsCount > 0) {
        this.messageService?.add({
          severity: 'success',
          summary: 'Awarded Materials Loaded',
          detail: `Loaded ${patchedItemsCount} awarded materials from ${sourceName}.`,
        });
      } else if (patchedGst) {
        this.messageService?.add({
          severity: 'success',
          summary: 'GST Rate Patched',
          detail: `Patched GST (${gstRate}%) from ${sourceName}.`,
        });
      }
    }
  }

  resolveLinkedStepForNac(): void {
    const step = this.getAvailableBidDocStepForNac();
    if (step) {
      this.nacLinkedStep.set(step);
    }
  }

  // ── Form 31: Bid Document - Limited Tender Enquiry (LTE) ─────────────
  isLteStep(s: ProjectStep | null | undefined): boolean {
    return resolveStepFormCode(s) === 'FORM_04_LTE';
  }

  isSteStep(s: ProjectStep | null | undefined): boolean {
    return resolveStepFormCode(s) === 'FORM_33_STE';
  }

  isLteOrSteStep(s: ProjectStep | null | undefined): boolean {
    return this.isLteStep(s) || this.isSteStep(s);
  }

  isSingleTenderEnquiryAvailable(): boolean {
    const inMemory = typeof this.existingSteps === 'function' ? this.existingSteps() : this.existingSteps;
    if (Array.isArray(inMemory) && inMemory.length > 0) {
      return inMemory.some((s) => this.isSteStep(s));
    }
    return false;
  }

  isLimitedTenderEnquiryAvailable(): boolean {
    const inMemory = typeof this.existingSteps === 'function' ? this.existingSteps() : this.existingSteps;
    if (Array.isArray(inMemory) && inMemory.length > 0) {
      return inMemory.some((s) => this.isLteStep(s));
    }
    return false;
  }

  getAvailableEnquiryStep(): ProjectStep | null {
    const inMemory = typeof this.existingSteps === 'function' ? this.existingSteps() : this.existingSteps;
    const steps: ProjectStep[] = Array.isArray(inMemory) ? inMemory : [];

    const candidates = steps.filter((s) => this.isLteOrSteStep(s));
    if (candidates.length === 0) return null;

    return this.pickLatestLteOrSteCandidate(candidates) || candidates[0];
  }

  extractCandidateTenderTitle(s: ProjectStep | null | undefined): string {
    if (!s) return '';
    const d = (s.data as Record<string, unknown>) || {};
    const rec = s as unknown as Record<string, unknown>;
    return String(
      d['tender_title'] ||
      rec['tender_title'] ||
      d['title'] ||
      rec['title'] ||
      d['name'] ||
      rec['name'] ||
      '',
    ).trim();
  }

  hasTenderTitle(s: ProjectStep | null | undefined): boolean {
    return Boolean(this.extractCandidateTenderTitle(s));
  }

  extractCandidateTenderNo(s: ProjectStep | null | undefined): string {
    if (!s) return '';
    const d = (s.data as Record<string, unknown>) || {};
    const rec = s as unknown as Record<string, unknown>;
    return String(
      d['tender_no'] ||
      d['tender_enquiry_no'] ||
      rec['tender_no'] ||
      rec['tender_enquiry_no'] ||
      d['ste_no'] ||
      d['lte_no'] ||
      '',
    ).trim();
  }

  pickLatestLteOrSteCandidate(candidates: ProjectStep[]): ProjectStep | undefined {
    if (!candidates || candidates.length === 0) return undefined;

    const validCandidates = candidates.filter((s) => this.hasTenderTitle(s));
    const pool = validCandidates.length > 0 ? validCandidates : candidates;

    const getStepTimestamp = (s: ProjectStep): number => {
      const dtStr = s.updated_at || s.created_at || s.completed_at;
      if (dtStr) {
        const t = new Date(dtStr).getTime();
        if (!isNaN(t) && t > 0) return t;
      }
      return 0;
    };

    const getStepOrderNum = (s: ProjectStep): number => {
      return s.step_number ?? s.step_order ?? 0;
    };

    const sorted = [...pool].sort((a, b) => {
      const hasTitleA = this.hasTenderTitle(a) ? 1 : 0;
      const hasTitleB = this.hasTenderTitle(b) ? 1 : 0;
      if (hasTitleA !== hasTitleB) return hasTitleB - hasTitleA;

      const timeDiff = getStepTimestamp(b) - getStepTimestamp(a);
      if (timeDiff !== 0) return timeDiff;

      if (a.status === 'completed' && b.status !== 'completed') return -1;
      if (b.status === 'completed' && a.status !== 'completed') return 1;

      const idDiff = (Number(b.id) || 0) - (Number(a.id) || 0);
      if (idDiff !== 0) return idDiff;

      return getStepOrderNum(b) - getStepOrderNum(a);
    });

    return sorted[0];
  }

  loadForBidDocumentLte(showNotification = true): void {
    if (typeof this.fetchingBidDocLte === 'function' && this.fetchingBidDocLte()) return;
    const pId = typeof this.projectId === 'function' ? this.projectId() : (this.projectId as unknown as number);
    if (!pId) return;

    // Determine the available enquiry step in the project.
    // Call ONLY the available one (STE or LTE) - no need to call both!
    const availableStep = this.getAvailableEnquiryStep();
    const isSte = availableStep ? this.isSteStep(availableStep) : this.isSingleTenderEnquiryAvailable();

    if (isSte) {
      this.fetchFromSingleTenderEnquiry(pId, availableStep, showNotification);
    } else {
      this.fetchFromLimitedTenderEnquiry(pId, availableStep, showNotification);
    }
  }

  private fetchFromSingleTenderEnquiry(
    pId: number,
    availableStep: ProjectStep | null,
    showNotification: boolean,
  ): void {
    const steDef = getFormDefinition('FORM_33_STE');
    if (!steDef || !this.formApiService) {
      if (availableStep && this.hasTenderTitle(availableStep)) {
        this.applyEnquiryStepToBidDocLte(availableStep, showNotification);
      }
      this.fetchingBidDocLte.set(false);
      return;
    }

    this.fetchingBidDocLte.set(true);

    this.formApiService
      .getLatestEntry(steDef, pId)
      .pipe(
        catchError(() => of(null)),
        finalize(() => this.fetchingBidDocLte.set(false)),
      )
      .subscribe({
        next: (latestSte) => {
          const candidate =
            latestSte && this.hasTenderTitle(latestSte)
              ? latestSte
              : availableStep && this.hasTenderTitle(availableStep)
                ? availableStep
                : latestSte;

          if (candidate && this.hasTenderTitle(candidate)) {
            this.applyEnquiryStepToBidDocLte(candidate, showNotification);
          } else {
            this.bidDocLteLinkedStep?.set?.(null);
            this.cdr?.markForCheck?.();
            if (showNotification) {
              this.messageService?.add({
                severity: 'warn',
                summary: 'Single Tender Enquiry Not Found',
                detail: 'No latest Single Tender Enquiry found for this project to patch Tender Title.',
              });
            }
          }
        },
        error: () => {
          if (availableStep && this.hasTenderTitle(availableStep)) {
            this.applyEnquiryStepToBidDocLte(availableStep, showNotification);
          } else {
            this.bidDocLteLinkedStep?.set?.(null);
            this.cdr?.markForCheck?.();
            if (showNotification) {
              this.messageService?.add({
                severity: 'info',
                summary: 'Single Tender Enquiry Unavailable',
                detail: 'Could not fetch latest Single Tender Enquiry for this project.',
              });
            }
          }
        },
      });
  }

  private fetchFromLimitedTenderEnquiry(
    pId: number,
    availableStep: ProjectStep | null,
    showNotification: boolean,
  ): void {
    const lteDef = getFormDefinition('FORM_04_LTE');
    if (!lteDef || !this.formApiService) {
      if (availableStep && this.hasTenderTitle(availableStep)) {
        this.applyEnquiryStepToBidDocLte(availableStep, showNotification);
      }
      this.fetchingBidDocLte.set(false);
      return;
    }

    this.fetchingBidDocLte.set(true);

    this.formApiService
      .getLatestEntry(lteDef, pId)
      .pipe(
        catchError(() => of(null)),
        finalize(() => this.fetchingBidDocLte.set(false)),
      )
      .subscribe({
        next: (latestLte) => {
          const candidate =
            latestLte && this.hasTenderTitle(latestLte)
              ? latestLte
              : availableStep && this.hasTenderTitle(availableStep)
                ? availableStep
                : latestLte;

          if (candidate && this.hasTenderTitle(candidate)) {
            this.applyEnquiryStepToBidDocLte(candidate, showNotification);
          } else {
            this.bidDocLteLinkedStep?.set?.(null);
            this.cdr?.markForCheck?.();
            if (showNotification) {
              this.messageService?.add({
                severity: 'warn',
                summary: 'Limited Tender Enquiry Not Found',
                detail: 'No latest Limited Tender Enquiry found for this project to patch Tender Title.',
              });
            }
          }
        },
        error: () => {
          if (availableStep && this.hasTenderTitle(availableStep)) {
            this.applyEnquiryStepToBidDocLte(availableStep, showNotification);
          } else {
            this.bidDocLteLinkedStep?.set?.(null);
            this.cdr?.markForCheck?.();
            if (showNotification) {
              this.messageService?.add({
                severity: 'info',
                summary: 'Limited Tender Enquiry Unavailable',
                detail: 'Could not fetch latest Limited Tender Enquiry for this project.',
              });
            }
          }
        },
      });
  }

  private applyEnquiryStepToBidDocLte(
    step: ProjectStep,
    showNotification: boolean,
  ): void {
    const title = this.extractCandidateTenderTitle(step);
    const tenderNo = this.extractCandidateTenderNo(step);
    this.bidDocLteLinkedStep.set(step);

    const fg = this.formGroup();
    if (fg) {
      const patchPayload: Record<string, unknown> = {};
      if (title && fg.get('tender_title')) {
        patchPayload['tender_title'] = title;
      }
      if (tenderNo && fg.get('tender_no') && !fg.get('tender_no')?.value) {
        patchPayload['tender_no'] = tenderNo;
      }
      fg.patchValue(patchPayload);
      if (title) fg.get('tender_title')?.markAsDirty();
      this.formVersion.update((v) => v + 1);
      this.cdr?.markForCheck?.();
    }

    if (showNotification) {
      const sourceName =
        step.step_name ||
        (step.form_code ? getFormDefinition(step.form_code)?.name : null) ||
        'latest Enquiry';
      this.messageService?.add({
        severity: 'success',
        summary: 'Tender Title Patched',
        detail: `Tender Title "${title}" loaded from ${sourceName}.`,
      });
    }
  }

  resolveLinkedStepForBidDocLte(): void {
    if (this.bidDocLteLinkedStep()) return;
    const step = this.getAvailableEnquiryStep();
    if (step) {
      this.bidDocLteLinkedStep.set(step);
    }
  }

  // ── Bid Document - E-Tender Auto-Patching (E-Tender + Corrigendum) ───
  private getAvailableETenderStep(): ProjectStep | null {
    const inMemory = typeof this.existingSteps === 'function' ? this.existingSteps() : this.existingSteps;
    if (!Array.isArray(inMemory) || inMemory.length === 0) return null;
    const candidates = inMemory.filter((s) => resolveStepFormCode(s) === 'FORM_40_E_TENDER');
    if (candidates.length === 0) return null;
    return candidates[candidates.length - 1];
  }

  private getAvailableCorrigendumStepCount(): number {
    const inMemory = typeof this.existingSteps === 'function' ? this.existingSteps() : this.existingSteps;
    if (!Array.isArray(inMemory) || inMemory.length === 0) return 0;
    return inMemory.filter((s) => resolveStepFormCode(s) === 'FORM_03_CORRIGENDUM').length;
  }

  private getAvailableLatestCorrigendumProjectStep(): ProjectStep | null {
    const inMemory = typeof this.existingSteps === 'function' ? this.existingSteps() : this.existingSteps;
    if (!Array.isArray(inMemory) || inMemory.length === 0) return null;
    const candidates = inMemory.filter((s) => resolveStepFormCode(s) === 'FORM_03_CORRIGENDUM');
    if (candidates.length === 0) return null;
    return candidates[candidates.length - 1];
  }

  private getAvailableLatestCorrigendumStep(): Record<string, unknown> | null {
    const latest = this.getAvailableLatestCorrigendumProjectStep();
    return latest ? unwrapLatestApiRecord(latest) : null;
  }

  private extractSpecRowValue(
    row: Record<string, unknown> | undefined,
    prefixRegex: RegExp,
  ): string {
    if (!row) return '';
    const corrVal = String(row['as_per_corrigendum'] ?? '').replace(prefixRegex, '').trim();
    if (corrVal && !corrVal.toLowerCase().startsWith('as per')) {
      return corrVal;
    }
    const docVal = String(row['as_per_tender_doc'] ?? '').replace(prefixRegex, '').trim();
    if (docVal && !docVal.toLowerCase().startsWith('as per')) {
      return docVal;
    }
    return '';
  }

  private parseNumericAmountValue(raw: unknown): number | null {
    if (raw === undefined || raw === null || raw === '') return null;
    if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
    const str = String(raw).trim();
    if (!str) return null;
    const parsed = parseCurrencyAmount(str, 'INR');
    const numericStr = (parsed.amount || str).replace(/,/g, '').trim();
    const num = Number(numericStr);
    return Number.isFinite(num) ? num : null;
  }

  private hasETenderDetails(step: ProjectStep | null | undefined): boolean {
    if (!step) return false;
    const { merged } = this.unwrapStepRecord(step);
    return Boolean(
      merged['tender_title'] ||
      merged['title'] ||
      merged['tender_no'] ||
      merged['tender_issue_date'] ||
      merged['closing_date_time'] ||
      merged['opening_date_time'] ||
      (merged['tender_fee'] !== undefined && merged['tender_fee'] !== null && merged['tender_fee'] !== '') ||
      (merged['emd'] !== undefined && merged['emd'] !== null && merged['emd'] !== ''),
    );
  }

  loadForBidDocumentETender(showNotification = true): void {
    if (typeof this.fetchingBidDocETender === 'function' && this.fetchingBidDocETender()) return;
    const pId = typeof this.projectId === 'function' ? this.projectId() : (this.projectId as unknown as number);
    if (!pId) return;

    const availableETender = this.getAvailableETenderStep();
    const availableCorr = this.getAvailableLatestCorrigendumStep();
    const eTenderDef = getFormDefinition('FORM_40_E_TENDER');
    const hasFormApi = Boolean(
      this.formApiService &&
        (typeof this.formApiService.getLatestEntry === 'function' ||
          typeof this.formApiService.getLatestCorrigendum === 'function'),
    );

    if (!hasFormApi) {
      this.applySourcesToBidDocETender(
        availableETender && this.hasETenderDetails(availableETender) ? availableETender : null,
        availableCorr,
        showNotification,
      );
      return;
    }

    const eTender$: Observable<ProjectStep | null> =
      eTenderDef && typeof this.formApiService.getLatestEntry === 'function'
        ? this.formApiService.getLatestEntry(eTenderDef, pId).pipe(catchError(() => of(null)))
        : of(null);

    const corrigendum$: Observable<Record<string, unknown> | null> =
      typeof this.formApiService.getLatestCorrigendum === 'function'
        ? this.formApiService.getLatestCorrigendum(pId).pipe(catchError(() => of(null)))
        : of(null);

    this.fetchingBidDocETender?.set?.(true);

    forkJoin({ eTender: eTender$, corrigendum: corrigendum$ })
      .pipe(finalize(() => this.fetchingBidDocETender?.set?.(false)))
      .subscribe({
        next: ({ eTender, corrigendum }) => {
          const eTenderCandidate =
            eTender && this.hasETenderDetails(eTender)
              ? eTender
              : availableETender && this.hasETenderDetails(availableETender)
                ? availableETender
                : null;
          const unwrappedCorr = unwrapLatestApiRecord(corrigendum) || availableCorr;
          this.applySourcesToBidDocETender(eTenderCandidate, unwrappedCorr, showNotification);
        },
        error: () => {
          this.applySourcesToBidDocETender(
            availableETender && this.hasETenderDetails(availableETender) ? availableETender : null,
            availableCorr,
            showNotification,
          );
        },
      });
  }

  private applySourcesToBidDocETender(
    eTenderStep: ProjectStep | null,
    corrigendum: Record<string, unknown> | null,
    showNotification: boolean,
  ): void {
    const eData = eTenderStep ? this.unwrapStepRecord(eTenderStep).merged : {};
    const cData = corrigendum ? this.unwrapStepRecord(corrigendum).merged : {};
    const rawCorrItems = Array.isArray(cData['items'])
      ? (cData['items'] as Array<Record<string, unknown>>)
      : [];

    const row1 = rawCorrItems.find((r) => Number(r?.['sr_no']) === 1);
    const row2 = rawCorrItems.find((r) => Number(r?.['sr_no']) === 2);
    const row5 = rawCorrItems.find((r) => Number(r?.['sr_no']) === 5);
    const row7 = rawCorrItems.find((r) => Number(r?.['sr_no']) === 7);

    const tenderTitle = String(
      cData['ref_title'] || cData['tender_title'] || eData['tender_title'] || eData['title'] || '',
    ).trim();
    const tenderNo = String(
      cData['against_ref_no'] || cData['tender_no'] || eData['tender_no'] || '',
    ).trim();
    const rawIssueDate =
      eData['tender_issue_date'] ||
      eData['issue_date'] ||
      cData['tender_issue_date'] ||
      cData['ref_issue_date'];

    const corrClosingStr = this.extractDateFromSpecRow(
      row1,
      /^CLOSING\s*DATE\s*(?:&|AND)?\s*TIME\s*:?\s*/i,
    );
    const rawClosing = cData['closing_date_time'] || corrClosingStr || eData['closing_date_time'];

    const corrOpeningStr = this.extractDateFromSpecRow(
      row2,
      /^OPENING\s*DATE\s*(?:&|AND)?\s*TIME\s*:?\s*/i,
    );
    const rawOpening = cData['opening_date_time'] || corrOpeningStr || eData['opening_date_time'];

    const corrFeeStr = this.extractSpecRowValue(row7, /^TENDER\s*FEE\s*:?\s*/i);
    const tenderFeeVal = this.parseNumericAmountValue(
      cData['tender_fee'] !== undefined && cData['tender_fee'] !== null && cData['tender_fee'] !== ''
        ? cData['tender_fee']
        : corrFeeStr || eData['tender_fee'],
    );

    const corrEmdStr = this.extractSpecRowValue(
      row5,
      /^(?:EMD|EARNEST\s*MONEY\s*DEPOSIT\s*\(EMD\))\s*:?\s*/i,
    );
    const rawCorrEmd = cData['emd'] ?? cData['emd_amount'] ?? cData['earnest_money_deposit'];
    const rawTenderEmd = eData['emd'] ?? eData['emd_amount'] ?? eData['earnest_money_deposit'];
    const emdVal = this.parseNumericAmountValue(
      rawCorrEmd !== undefined && rawCorrEmd !== null && rawCorrEmd !== ''
        ? rawCorrEmd
        : corrEmdStr || rawTenderEmd,
    );

    const inMemoryCorrCount = this.getAvailableCorrigendumStepCount();
    const corrigendumIssuedCount = corrigendum
      ? Math.max(inMemoryCorrCount, 1)
      : inMemoryCorrCount;

    const hasAnySource = Boolean(eTenderStep || corrigendum);
    this.bidDocETenderLinkedTenderStep?.set?.(eTenderStep);
    this.bidDocETenderLinkedCorrigendum?.set?.(corrigendum);

    const fg = this.formGroup();
    if (fg && hasAnySource) {
      const patchPayload: Record<string, unknown> = {};
      if (tenderTitle && fg.get('tender_title')) {
        patchPayload['tender_title'] = tenderTitle;
      }
      if (tenderNo && fg.get('tender_no')) {
        patchPayload['tender_no'] = tenderNo;
      }
      if (rawIssueDate && fg.get('tender_issue_date')) {
        const parsedIssue = parseLocalDate(rawIssueDate as string | Date);
        if (parsedIssue) patchPayload['tender_issue_date'] = parsedIssue;
      }
      if (rawClosing && fg.get('closing_date_time')) {
        const parsedClosing = parseLocalDateTime(rawClosing as string | Date);
        if (parsedClosing) patchPayload['closing_date_time'] = parsedClosing;
      }
      if (rawOpening && fg.get('opening_date_time')) {
        const parsedOpening = parseLocalDateTime(rawOpening as string | Date);
        if (parsedOpening) patchPayload['opening_date_time'] = parsedOpening;
      }
      if (fg.get('corrigendum_issued')) {
        patchPayload['corrigendum_issued'] = corrigendumIssuedCount;
      }
      if (tenderFeeVal !== null && fg.get('tender_fee')) {
        patchPayload['tender_fee'] = tenderFeeVal;
      }
      if (emdVal !== null && fg.get('emd')) {
        patchPayload['emd'] = emdVal;
      }

      if (Object.keys(patchPayload).length > 0) {
        fg.patchValue(patchPayload);
        fg.markAsDirty();
        this.formVersion.update((v) => v + 1);
      }
    }

    // Fetch Offered Materials/Services & Pricing items (Corrigendum overrides EOI when present)
    if (hasAnySource) {
      const corrItems = corrigendum ? this.extractCorrigendumItems(cData) : [];
      const rawEoiItems = Array.isArray(eData['items'])
        ? (eData['items'] as Array<Record<string, unknown>>).filter(
            (it) =>
              it &&
              typeof it === 'object' &&
              (String(it['description'] ?? '').trim() !== '' ||
                (it['quantity'] !== null && it['quantity'] !== undefined && it['quantity'] !== '')),
          )
        : [];
      const sourceItems: Array<Record<string, unknown>> =
        corrItems.length > 0 ? corrItems : rawEoiItems;

      const currentRows =
        typeof this.tableFormArray === 'function' ? this.tableFormArray()?.controls ?? [] : [];
      const hasExistingRows = currentRows.some((ctrl) => {
        const val = ctrl.getRawValue() as Record<string, unknown>;
        return (
          String(val['description'] ?? '').trim() !== '' ||
          (val['quantity'] !== null && val['quantity'] !== undefined && val['quantity'] !== '') ||
          (val['unit_price'] !== null && val['unit_price'] !== undefined && val['unit_price'] !== '')
        );
      });

      if (sourceItems.length > 0 && (showNotification || !hasExistingRows)) {
        this.populatePqbPricingTable(sourceItems);
      }
    }

    this.cdr?.markForCheck?.();

    if (showNotification) {
      if (hasAnySource) {
        const sourceText =
          eTenderStep && corrigendum
            ? 'E-Tender and Corrigendum'
            : corrigendum
              ? 'Corrigendum'
              : 'E-Tender';
        this.messageService?.add({
          severity: 'success',
          summary: 'Details Loaded',
          detail: `Tender details fetched from latest ${sourceText}.`,
        });
      } else {
        this.messageService?.add({
          severity: 'warn',
          summary: 'Source Not Found',
          detail: 'No latest E-Tender or Corrigendum found for this project.',
        });
      }
    }
  }

  resolveLinkedStepsForBidDocETender(): void {
    if (!this.bidDocETenderLinkedTenderStep()) {
      const eTender = this.getAvailableETenderStep();
      if (eTender) {
        this.bidDocETenderLinkedTenderStep.set(eTender);
      }
    }
    if (!this.bidDocETenderLinkedCorrigendum()) {
      const corr = this.getAvailableLatestCorrigendumStep();
      if (corr) {
        this.bidDocETenderLinkedCorrigendum.set(corr);
      }
    }
  }

  // ── Bid Document - EOI Auto-Patching (EOI + Corrigendum) ─────────────
  private getAvailableEoiStep(): ProjectStep | null {
    const inMemory = typeof this.existingSteps === 'function' ? this.existingSteps() : this.existingSteps;
    if (!Array.isArray(inMemory) || inMemory.length === 0) return null;
    const candidates = inMemory.filter((s) => resolveStepFormCode(s) === 'FORM_07_EOI');
    if (candidates.length === 0) return null;
    return candidates[candidates.length - 1];
  }

  private hasEoiDetails(step: ProjectStep | null | undefined): boolean {
    if (!step) return false;
    const { merged } = this.unwrapStepRecord(step);
    return Boolean(
      merged['eoi_title'] ||
      merged['title'] ||
      merged['eoi_no'] ||
      merged['eoi_date'] ||
      merged['eoi_closing_date_time'] ||
      merged['closing_date_time'] ||
      merged['eoi_opening_date_time'] ||
      merged['opening_date_time'] ||
      (Array.isArray(merged['items']) && merged['items'].length > 0),
    );
  }

  loadForBidDocumentEoi(showNotification = true): void {
    if (typeof this.fetchingBidDocEoi === 'function' && this.fetchingBidDocEoi()) return;
    const pId = typeof this.projectId === 'function' ? this.projectId() : (this.projectId as unknown as number);
    if (!pId) return;

    const availableEoi = this.getAvailableEoiStep();
    const availableCorrStep = this.getAvailableLatestCorrigendumProjectStep();
    const availableCorr = availableCorrStep ? unwrapLatestApiRecord(availableCorrStep) : null;
    const eoiDef = getFormDefinition('FORM_07_EOI');
    const hasFormApi = Boolean(
      this.formApiService &&
        (typeof this.formApiService.getLatestEntry === 'function' ||
          typeof this.formApiService.getLatestCorrigendum === 'function'),
    );

    if (!hasFormApi) {
      this.applySourcesToBidDocEoi(
        availableEoi && this.hasEoiDetails(availableEoi) ? availableEoi : null,
        availableCorr,
        showNotification,
      );
      return;
    }

    const hasEoiInSteps = Boolean(availableEoi);
    const hasCorrInSteps = Boolean(availableCorrStep);

    // Call only the API(s) that exist in existingSteps; probe both only if neither is known
    const shouldFetchEoi = hasEoiInSteps || (!hasEoiInSteps && !hasCorrInSteps);
    const shouldFetchCorr = hasCorrInSteps || (!hasEoiInSteps && !hasCorrInSteps);

    const eoi$: Observable<ProjectStep | null> =
      shouldFetchEoi && eoiDef && typeof this.formApiService.getLatestEntry === 'function'
        ? this.formApiService.getLatestEntry(eoiDef, pId).pipe(catchError(() => of(null)))
        : of(null);

    const corrigendum$: Observable<Record<string, unknown> | null> =
      shouldFetchCorr && typeof this.formApiService.getLatestCorrigendum === 'function'
        ? this.formApiService.getLatestCorrigendum(pId).pipe(catchError(() => of(null)))
        : of(null);

    this.fetchingBidDocEoi?.set?.(true);

    forkJoin({ eoi: eoi$, corrigendum: corrigendum$ })
      .pipe(finalize(() => this.fetchingBidDocEoi?.set?.(false)))
      .subscribe({
        next: ({ eoi, corrigendum }) => {
          const eoiCandidate =
            eoi && this.hasEoiDetails(eoi)
              ? eoi
              : availableEoi && this.hasEoiDetails(availableEoi)
                ? availableEoi
                : null;
          const unwrappedCorr = unwrapLatestApiRecord(corrigendum) || availableCorr;
          this.applySourcesToBidDocEoi(eoiCandidate, unwrappedCorr, showNotification);
        },
        error: () => {
          this.applySourcesToBidDocEoi(
            availableEoi && this.hasEoiDetails(availableEoi) ? availableEoi : null,
            availableCorr,
            showNotification,
          );
        },
      });
  }

  private getRecordTimestampMs(
    raw: Record<string, unknown> | ProjectStep | null | undefined,
    includeExplicitOnly: boolean,
  ): number {
    if (!raw) return 0;
    const rec = raw as Record<string, unknown>;
    const dtStr = includeExplicitOnly
      ? (rec['updated_at'] || rec['created_at'])
      : (rec['updated_at'] || rec['created_at'] || rec['completed_at'] || rec['issue_date'] || rec['eoi_date']);
    if (dtStr) {
      const t = new Date(String(dtStr)).getTime();
      if (!isNaN(t) && t > 0) return t;
    }
    return 0;
  }

  private selectLatestEoiSource(
    eoiStep: ProjectStep | null,
    corrigendum: Record<string, unknown> | null,
  ): 'eoi' | 'corrigendum' | null {
    if (!eoiStep && !corrigendum) return null;
    if (eoiStep && !corrigendum) return 'eoi';
    if (!eoiStep && corrigendum) return 'corrigendum';

    const eData = this.unwrapStepRecord(eoiStep!).merged;
    const cData = this.unwrapStepRecord(corrigendum!).merged;

    const eoiExplicitTime =
      this.getRecordTimestampMs(eoiStep, true) || this.getRecordTimestampMs(eData, true);
    const corrExplicitTime =
      this.getRecordTimestampMs(corrigendum, true) || this.getRecordTimestampMs(cData, true);

    if (eoiExplicitTime > 0 && corrExplicitTime > 0 && eoiExplicitTime !== corrExplicitTime) {
      return eoiExplicitTime > corrExplicitTime ? 'eoi' : 'corrigendum';
    }

    const eoiFallbackTime =
      eoiExplicitTime ||
      this.getRecordTimestampMs(eoiStep, false) ||
      this.getRecordTimestampMs(eData, false);
    const corrFallbackTime =
      corrExplicitTime ||
      this.getRecordTimestampMs(corrigendum, false) ||
      this.getRecordTimestampMs(cData, false);

    if (eoiFallbackTime > 0 && corrFallbackTime > 0 && eoiFallbackTime !== corrFallbackTime) {
      return eoiFallbackTime > corrFallbackTime ? 'eoi' : 'corrigendum';
    }

    const eoiStepNum = Number(eoiStep!.step_number ?? eData['step_number']) || 0;
    const corrStepNum = Number(corrigendum!['step_number'] ?? cData['step_number']) || 0;
    if (eoiStepNum !== corrStepNum && eoiStepNum > 0 && corrStepNum > 0) {
      return eoiStepNum > corrStepNum ? 'eoi' : 'corrigendum';
    }

    return 'corrigendum';
  }

  private applySourcesToBidDocEoi(
    eoiStep: ProjectStep | null,
    corrigendum: Record<string, unknown> | null,
    showNotification: boolean,
  ): void {
    // Take updated fields from Corrigendum and remaining fields from EOI
    const eData = eoiStep ? this.unwrapStepRecord(eoiStep).merged : {};
    const cData = corrigendum ? this.unwrapStepRecord(corrigendum).merged : {};
    const rawCorrItems = Array.isArray(cData['items'])
      ? (cData['items'] as Array<Record<string, unknown>>)
      : [];

    const row1 = rawCorrItems.find((r) => Number(r?.['sr_no']) === 1);
    const row2 = rawCorrItems.find((r) => Number(r?.['sr_no']) === 2);

    const eoiTitle = String(
      cData['ref_title'] ||
      cData['eoi_title'] ||
      cData['tender_title'] ||
      eData['eoi_title'] ||
      eData['title'] ||
      '',
    ).trim();
    const eoiNo = String(
      cData['against_ref_no'] ||
      cData['eoi_no'] ||
      cData['tender_no'] ||
      eData['eoi_no'] ||
      '',
    ).trim();
    const rawEoiDate =
      cData['eoi_date'] ||
      cData['ref_issue_date'] ||
      cData['tender_issue_date'] ||
      eData['eoi_date'] ||
      eData['issue_date'];

    const corrClosingStr = this.extractDateFromSpecRow(
      row1,
      /^CLOSING\s*DATE\s*(?:&|AND)?\s*TIME\s*:?\s*/i,
    );
    const rawClosing =
      cData['eoi_closing_date_time'] ||
      cData['closing_date_time'] ||
      corrClosingStr ||
      eData['eoi_closing_date_time'] ||
      eData['closing_date_time'];

    const corrOpeningStr = this.extractDateFromSpecRow(
      row2,
      /^OPENING\s*DATE\s*(?:&|AND)?\s*TIME\s*:?\s*/i,
    );
    const rawOpening =
      cData['eoi_opening_date_time'] ||
      cData['opening_date_time'] ||
      corrOpeningStr ||
      eData['eoi_opening_date_time'] ||
      eData['opening_date_time'];

    const inMemoryCorrCount = this.getAvailableCorrigendumStepCount();
    const corrigendumIssuedCount = corrigendum
      ? Math.max(inMemoryCorrCount, 1)
      : inMemoryCorrCount;

    const hasAnySource = Boolean(eoiStep || corrigendum);
    this.bidDocEoiLinkedTenderStep?.set?.(eoiStep);
    this.bidDocEoiLinkedCorrigendum?.set?.(corrigendum);

    const fg = this.formGroup();
    if (fg && hasAnySource) {
      const patchPayload: Record<string, unknown> = {};
      if (eoiTitle && fg.get('eoi_title')) {
        patchPayload['eoi_title'] = eoiTitle;
      }
      if (eoiNo && fg.get('eoi_no')) {
        patchPayload['eoi_no'] = eoiNo;
      }
      if (rawEoiDate && fg.get('eoi_date')) {
        const parsedDate = parseLocalDate(rawEoiDate as string | Date);
        if (parsedDate) patchPayload['eoi_date'] = parsedDate;
      }
      if (rawClosing && fg.get('eoi_closing_date_time')) {
        const parsedClosing = parseLocalDateTime(rawClosing as string | Date);
        if (parsedClosing) patchPayload['eoi_closing_date_time'] = parsedClosing;
      }
      if (rawOpening && fg.get('eoi_opening_date_time')) {
        const parsedOpening = parseLocalDateTime(rawOpening as string | Date);
        if (parsedOpening) patchPayload['eoi_opening_date_time'] = parsedOpening;
      }
      if (fg.get('total_no_corrigendum_issued')) {
        patchPayload['total_no_corrigendum_issued'] = corrigendumIssuedCount;
      }

      if (Object.keys(patchPayload).length > 0) {
        fg.patchValue(patchPayload);
        fg.markAsDirty();
        this.formVersion.update((v) => v + 1);
      }
    }

    // Fetch Offered Materials/Services & Pricing items: Corrigendum updated items take precedence over EOI items
    if (hasAnySource) {
      const corrItems = corrigendum ? this.extractCorrigendumItems(cData) : [];
      const rawEoiItems = Array.isArray(eData['items'])
        ? (eData['items'] as Array<Record<string, unknown>>).filter(
            (it) =>
              it &&
              typeof it === 'object' &&
              (String(it['description'] ?? '').trim() !== '' ||
                (it['quantity'] !== null && it['quantity'] !== undefined && it['quantity'] !== '')),
          )
        : [];
      const sourceItems: Array<Record<string, unknown>> =
        corrItems.length > 0 ? corrItems : rawEoiItems;

      const currentRows =
        typeof this.tableFormArray === 'function' ? this.tableFormArray()?.controls ?? [] : [];
      const hasExistingRows = currentRows.some((ctrl) => {
        const val = ctrl.getRawValue() as Record<string, unknown>;
        return (
          String(val['description'] ?? '').trim() !== '' ||
          (val['quantity'] !== null && val['quantity'] !== undefined && val['quantity'] !== '') ||
          (val['unit_price'] !== null && val['unit_price'] !== undefined && val['unit_price'] !== '')
        );
      });

      if (sourceItems.length > 0 && (showNotification || !hasExistingRows)) {
        this.populatePqbPricingTable(sourceItems);
      }
    }

    this.cdr?.markForCheck?.();

    if (showNotification) {
      if (hasAnySource) {
        const sourceText =
          eoiStep && corrigendum
            ? 'EOI and Corrigendum'
            : corrigendum
              ? 'Corrigendum'
              : 'EOI';
        this.messageService?.add({
          severity: 'success',
          summary: 'Details Loaded',
          detail: `EOI details fetched from latest ${sourceText}.`,
        });
      } else {
        this.messageService?.add({
          severity: 'warn',
          summary: 'Source Not Found',
          detail: 'No latest EOI or Corrigendum found for this project.',
        });
      }
    }
  }

  resolveLinkedStepsForBidDocEoi(): void {
    if (!this.bidDocEoiLinkedTenderStep()) {
      const eoi = this.getAvailableEoiStep();
      if (eoi) {
        this.bidDocEoiLinkedTenderStep.set(eoi);
      }
    }
    if (!this.bidDocEoiLinkedCorrigendum()) {
      const corr = this.getAvailableLatestCorrigendumStep();
      if (corr) {
        this.bidDocEoiLinkedCorrigendum.set(corr);
      }
    }
  }

  // ── Purchase Order Auto-Patching (Bid Doc LTE / STE) ─────────────────
  isBidDocSteStep(s: ProjectStep | null | undefined): boolean {
    return resolveStepFormCode(s) === 'FORM_34_BID_DOC_STE';
  }

  isBidDocLteStep(s: ProjectStep | null | undefined): boolean {
    return resolveStepFormCode(s) === 'FORM_31_BID_DOC_LTE';
  }

  isBidDocSteAvailable(): boolean {
    const inMemory = typeof this.existingSteps === 'function' ? this.existingSteps() : this.existingSteps;
    if (Array.isArray(inMemory) && inMemory.length > 0) {
      return inMemory.some((s) => this.isBidDocSteStep(s));
    }
    return false;
  }

  isBidDocLteAvailable(): boolean {
    const inMemory = typeof this.existingSteps === 'function' ? this.existingSteps() : this.existingSteps;
    if (Array.isArray(inMemory) && inMemory.length > 0) {
      return inMemory.some((s) => this.isBidDocLteStep(s));
    }
    return false;
  }

  isBidDocTechnoCommercialAvailable(): boolean {
    const inMemory = typeof this.existingSteps === 'function' ? this.existingSteps() : this.existingSteps;
    if (Array.isArray(inMemory) && inMemory.length > 0) {
      return inMemory.some((s) => this.isBidDocTechnoCommercialStep(s));
    }
    return false;
  }

  isBidDocIcbAvailable(): boolean {
    const inMemory = typeof this.existingSteps === 'function' ? this.existingSteps() : this.existingSteps;
    if (Array.isArray(inMemory) && inMemory.length > 0) {
      return inMemory.some((s) => this.isBidDocIcbStep(s));
    }
    return false;
  }

  isBidDocGteAvailable(): boolean {
    const inMemory = typeof this.existingSteps === 'function' ? this.existingSteps() : this.existingSteps;
    if (Array.isArray(inMemory) && inMemory.length > 0) {
      return inMemory.some((s) => this.isBidDocGteStep(s));
    }
    return false;
  }

  isBidDocEoiAvailable(): boolean {
    const inMemory = typeof this.existingSteps === 'function' ? this.existingSteps() : this.existingSteps;
    if (Array.isArray(inMemory) && inMemory.length > 0) {
      return inMemory.some((s) => this.isBidDocEoiStep(s));
    }
    return false;
  }

  isGenericBidDocumentAvailable(): boolean {
    const inMemory = typeof this.existingSteps === 'function' ? this.existingSteps() : this.existingSteps;
    if (Array.isArray(inMemory) && inMemory.length > 0) {
      return inMemory.some((s) => this.isGenericBidDocumentStep(s));
    }
    return false;
  }

  isTechnoCommercialTenderAvailable(): boolean {
    const inMemory = typeof this.existingSteps === 'function' ? this.existingSteps() : this.existingSteps;
    if (Array.isArray(inMemory) && inMemory.length > 0) {
      return inMemory.some((s) => this.isTechnoCommercialTenderStep(s));
    }
    return false;
  }

  isIcbTenderAvailable(): boolean {
    const inMemory = typeof this.existingSteps === 'function' ? this.existingSteps() : this.existingSteps;
    return Array.isArray(inMemory) && inMemory.some((s) => resolveStepFormCode(s) === 'FORM_35_ICB');
  }

  isGteTenderAvailable(): boolean {
    const inMemory = typeof this.existingSteps === 'function' ? this.existingSteps() : this.existingSteps;
    return Array.isArray(inMemory) && inMemory.some((s) => resolveStepFormCode(s) === 'FORM_37_GTE');
  }

  isEoiTenderAvailable(): boolean {
    const inMemory = typeof this.existingSteps === 'function' ? this.existingSteps() : this.existingSteps;
    return Array.isArray(inMemory) && inMemory.some((s) => resolveStepFormCode(s) === 'FORM_07_EOI');
  }

  isPacTenderAvailable(): boolean {
    const inMemory = typeof this.existingSteps === 'function' ? this.existingSteps() : this.existingSteps;
    return Array.isArray(inMemory) && inMemory.some((s) => resolveStepFormCode(s) === 'FORM_13_PAC_TENDER');
  }

  private getEffectivePoSourceStep(): ProjectStep | null {
    const available = this.getAvailableBidDocStep();
    const linked = typeof this.poLinkedStep === 'function' ? this.poLinkedStep() : null;
    if (linked) {
      if (available) {
        const linkedCode = this.resolveNacSourceFormCode(linked);
        const availableCode = this.resolveNacSourceFormCode(available);
        if (availableCode && linkedCode && availableCode !== linkedCode) {
          return available;
        }
      }
      return linked;
    }
    return available;
  }

  getPoSourceStepName(): string {
    const target = this.getEffectivePoSourceStep();
    if (target) {
      return this.formatBidDocDisplayName(target);
    }
    if (this.isBidDocTechnoCommercialAvailable() || this.isTechnoCommercialTenderAvailable()) {
      return 'latest Bid Document - Techno Commercial Tender';
    }
    if (this.isBidDocIcbAvailable() || this.isIcbTenderAvailable()) {
      return 'latest Bid Document - International Competitive Bidding (ICB)';
    }
    if (this.isBidDocGteAvailable() || this.isGteTenderAvailable()) {
      return 'latest Bid Document - Global Tender Enquiry (GTE)';
    }
    if (this.isBidDocEoiAvailable() || this.isEoiTenderAvailable()) {
      return 'latest Bid Document - EOI';
    }
    if (this.isGenericBidDocumentAvailable() || this.isPacTenderAvailable()) {
      return 'latest Bid Document';
    }
    const isSte =
      this.isBidDocSteAvailable() ||
      (!this.isBidDocLteAvailable() && this.isSingleTenderEnquiryAvailable());
    if (isSte) {
      return 'latest Bid Document - Single Tender Enquiry (STE)';
    }
    return 'latest Bid Document - Limited Tender Enquiry (LTE)';
  }

  getPoFetchButtonLabel(): string {
    const target = this.getEffectivePoSourceStep();
    if (target) {
      const canonical = this.resolveNacSourceFormCode(target);
      switch (canonical) {
        case 'FORM_34_BID_DOC_STE':
          return 'Fetch from Bid Doc STE';
        case 'FORM_31_BID_DOC_LTE':
          return 'Fetch from Bid Doc LTE';
        case 'FORM_29_BID_DOC_TECHNO_COMMERCIAL':
          return 'Fetch from Techno-Commercial Bid';
        case 'FORM_36_BID_DOC_ICB':
          return 'Fetch from Bid Doc ICB';
        case 'FORM_38_BID_DOC_GTE':
          return 'Fetch from Bid Doc GTE';
        case 'FORM_39_BID_DOC_EOI':
          return 'Fetch from Bid Doc EOI';
        case 'FORM_15_BID_DOCUMENT':
          return 'Fetch from Bid Document';
      }
    }
    if (this.isBidDocTechnoCommercialAvailable() || this.isTechnoCommercialTenderAvailable()) {
      return 'Fetch from Techno-Commercial Bid';
    }
    if (this.isBidDocIcbAvailable() || this.isIcbTenderAvailable()) {
      return 'Fetch from Bid Doc ICB';
    }
    if (this.isBidDocGteAvailable() || this.isGteTenderAvailable()) {
      return 'Fetch from Bid Doc GTE';
    }
    if (this.isBidDocEoiAvailable() || this.isEoiTenderAvailable()) {
      return 'Fetch from Bid Doc EOI';
    }
    if (this.isGenericBidDocumentAvailable() || this.isPacTenderAvailable()) {
      return 'Fetch from Bid Document';
    }
    const isSte =
      this.isBidDocSteAvailable() ||
      (!this.isBidDocLteAvailable() && this.isSingleTenderEnquiryAvailable());
    if (isSte) {
      return 'Fetch from Bid Doc STE';
    }
    return 'Fetch from Bid Doc LTE';
  }

  getAvailableBidDocStep(): ProjectStep | null {
    const inMemory = typeof this.existingSteps === 'function' ? this.existingSteps() : this.existingSteps;
    const steps: ProjectStep[] = Array.isArray(inMemory) ? inMemory : [];

    const candidates = steps.filter((s) => this.isNacSourceBidDocStep(s));
    if (candidates.length === 0) return null;

    return this.pickLatestBidDocCandidate(candidates) || candidates[0];
  }

  pickLatestBidDocCandidate(candidates: ProjectStep[]): ProjectStep | undefined {
    if (!candidates || candidates.length === 0) return undefined;

    const validCandidates = candidates.filter((s) => this.hasBidDocData(s));
    const pool = validCandidates.length > 0 ? validCandidates : candidates;

    const getTimestamp = (dtStr: string | null | undefined): number => {
      if (dtStr) {
        const t = new Date(dtStr).getTime();
        if (!isNaN(t) && t > 0) return t;
      }
      return 0;
    };

    const sorted = [...pool].sort((a, b) => {
      const hasDataA = this.hasBidDocData(a) ? 1 : 0;
      const hasDataB = this.hasBidDocData(b) ? 1 : 0;
      if (hasDataA !== hasDataB) return hasDataB - hasDataA;

      // Prefer explicit pipeline step_order when present on both steps
      const stepOrderA = Number(a.step_order) || 0;
      const stepOrderB = Number(b.step_order) || 0;
      if (stepOrderA > 0 && stepOrderB > 0 && stepOrderA !== stepOrderB) {
        return stepOrderB - stepOrderA;
      }

      // Next, prefer explicit updated_at / created_at timestamps
      const editTimeA = getTimestamp(a.updated_at || a.created_at);
      const editTimeB = getTimestamp(b.updated_at || b.created_at);
      if (editTimeA !== editTimeB) return editTimeB - editTimeA;

      // Next, prefer step_number sequence over completed_at (which may have backend timezone skew)
      const stepNumA = Number(a.step_number) || 0;
      const stepNumB = Number(b.step_number) || 0;
      if (stepNumA !== stepNumB) return stepNumB - stepNumA;

      const completedTimeA = getTimestamp(a.completed_at);
      const completedTimeB = getTimestamp(b.completed_at);
      if (completedTimeA !== completedTimeB) return completedTimeB - completedTimeA;

      if (a.status === 'completed' && b.status !== 'completed') return -1;
      if (b.status === 'completed' && a.status !== 'completed') return 1;

      return (Number(b.id) || 0) - (Number(a.id) || 0);
    });

    return sorted[0];
  }

  hasBidDocData(s: ProjectStep | null | undefined): boolean {
    if (!s) return false;
    const { merged: d } = this.unwrapStepRecord(s);
    const hasTerms = Boolean(
      d['delivery_terms'] ||
      d['incoterms'] ||
      d['payment_terms'] ||
      d['warranty_period'] ||
      (d['gst_pct'] !== undefined && d['gst_pct'] !== null && d['gst_pct'] !== '') ||
      (d['gst_rate_pct'] !== undefined && d['gst_rate_pct'] !== null && d['gst_rate_pct'] !== '') ||
      d['tender_title'] ||
      d['eoi_title'] ||
      d['eoi_no'] ||
      d['customer_name']
    );
    const items = (d['items'] || d['table_items'] || d['table_data'] || (s as unknown as Record<string, unknown>)['items']) as unknown[];
    const hasItems = Array.isArray(items) && items.length > 0;
    return hasTerms || hasItems;
  }

  populatePoItemsTable(items: Array<Record<string, unknown>>): void {
    const def = typeof this.resolvedDef === 'function' ? this.resolvedDef() : null;
    if (!def || !def.tableConfig) return;

    const rowsArray = new FormArray<FormGroup>([]);
    items.forEach((item, idx) => {
      const desc = String(
        item['description'] ||
        item['original_description'] ||
        item['corrigendum_description'] ||
        `Item ${idx + 1}`,
      ).trim();

      const hsn = String(item['hsn_sac'] || '').trim();

      const unit = String(
        item['unit'] ||
        item['uom'] ||
        item['unit_of_measurement'] ||
        item['original_unit'] ||
        item['corrigendum_unit'] ||
        'Nos',
      ).trim();

      const qty =
        item['quantity'] !== null && item['quantity'] !== undefined
          ? Number(item['quantity'])
          : item['corrigendum_quantity'] !== null && item['corrigendum_quantity'] !== undefined
            ? Number(item['corrigendum_quantity'])
            : null;

      const unitPrice =
        item['unit_price'] !== null && item['unit_price'] !== undefined
          ? Number(item['unit_price'])
          : item['price_per_unit'] !== null && item['price_per_unit'] !== undefined
            ? Number(item['price_per_unit'])
            : null;

      const totalCalculated =
        qty !== null && unitPrice !== null ? Number((qty * unitPrice).toFixed(2)) : null;

      const totalPrice =
        item['total_price'] !== null && item['total_price'] !== undefined
          ? Number(item['total_price'])
          : item['total_amount'] !== null && item['total_amount'] !== undefined
            ? Number(item['total_amount'])
            : totalCalculated;

      const deliveryDate = item['delivery_date'] ? formatLocalDate(item['delivery_date'] as Date | string) : null;

      rowsArray.push(
        this.createTableRowGroup(def, {
          sr_no: idx + 1,
          description: desc,
          hsn_sac: hsn,
          unit: unit,
          quantity: qty,
          unit_price: unitPrice,
          total_price: totalPrice,
          delivery_date: deliveryDate,
          ...item,
        }),
      );
    });

    if (rowsArray.length > 0) {
      this.tableFormArray.set(rowsArray);
      this.tableVersion.update((v) => v + 1);
      this.cdr?.markForCheck?.();
    }
  }

  loadForPurchaseOrder(showNotification = true): void {
    if (typeof this.fetchingPoData === 'function' && this.fetchingPoData()) return;
    const pId = typeof this.projectId === 'function' ? this.projectId() : (this.projectId as unknown as number);
    if (!pId) return;

    // Determine the available Bid Document step in the project across all 5 supported Bid Document forms:
    // Bid Document - STE, Bid Document - LTE, Bid Document - Techno-Commercial, Bid Document - ICB, Bid Document.
    // Call ONLY the available/inferred one.
    const availableBidDoc = this.getAvailableBidDocStep();
    const canonicalCode = availableBidDoc ? this.resolveNacSourceFormCode(availableBidDoc) : null;

    if (canonicalCode === 'FORM_34_BID_DOC_STE') {
      this.fetchFromBidDocSte(pId, availableBidDoc, showNotification);
      return;
    }
    if (canonicalCode === 'FORM_31_BID_DOC_LTE') {
      this.fetchFromBidDocLte(pId, availableBidDoc, showNotification);
      return;
    }
    if (
      canonicalCode === 'FORM_29_BID_DOC_TECHNO_COMMERCIAL' ||
      canonicalCode === 'FORM_36_BID_DOC_ICB' ||
      canonicalCode === 'FORM_38_BID_DOC_GTE' ||
      canonicalCode === 'FORM_39_BID_DOC_EOI' ||
      canonicalCode === 'FORM_15_BID_DOCUMENT'
    ) {
      this.fetchFromBidDocForPurchaseOrder(pId, canonicalCode, availableBidDoc, showNotification);
      return;
    }

    if (this.isBidDocTechnoCommercialAvailable() || this.isTechnoCommercialTenderAvailable()) {
      this.fetchFromBidDocForPurchaseOrder(
        pId,
        'FORM_29_BID_DOC_TECHNO_COMMERCIAL',
        availableBidDoc,
        showNotification,
      );
      return;
    }
    if (this.isBidDocIcbAvailable() || this.isIcbTenderAvailable()) {
      this.fetchFromBidDocForPurchaseOrder(
        pId,
        'FORM_36_BID_DOC_ICB',
        availableBidDoc,
        showNotification,
      );
      return;
    }
    if (this.isBidDocGteAvailable() || this.isGteTenderAvailable()) {
      this.fetchFromBidDocForPurchaseOrder(
        pId,
        'FORM_38_BID_DOC_GTE',
        availableBidDoc,
        showNotification,
      );
      return;
    }
    if (this.isBidDocEoiAvailable() || this.isEoiTenderAvailable()) {
      this.fetchFromBidDocForPurchaseOrder(
        pId,
        'FORM_39_BID_DOC_EOI',
        availableBidDoc,
        showNotification,
      );
      return;
    }
    if (this.isGenericBidDocumentAvailable() || this.isPacTenderAvailable()) {
      this.fetchFromBidDocForPurchaseOrder(
        pId,
        'FORM_15_BID_DOCUMENT',
        availableBidDoc,
        showNotification,
      );
      return;
    }

    const isSte =
      this.isBidDocSteAvailable() ||
      (!this.isBidDocLteAvailable() && this.isSingleTenderEnquiryAvailable());

    if (isSte) {
      this.fetchFromBidDocSte(pId, availableBidDoc, showNotification);
    } else {
      this.fetchFromBidDocLte(pId, availableBidDoc, showNotification);
    }
  }

  private fetchFromBidDocForPurchaseOrder(
    pId: number,
    formCode: string,
    availableStep: ProjectStep | null,
    showNotification: boolean,
  ): void {
    const sourceDef = getFormDefinition(formCode);
    if (!sourceDef || !this.formApiService || typeof this.formApiService.getLatestEntry !== 'function') {
      if (availableStep && this.hasBidDocData(availableStep)) {
        this.applyBidDocStepToPurchaseOrder(availableStep, showNotification);
      }
      this.fetchingPoData.set(false);
      return;
    }

    this.fetchingPoData.set(true);

    this.formApiService
      .getLatestEntry(sourceDef, pId)
      .pipe(
        catchError(() => of(null)),
        finalize(() => this.fetchingPoData.set(false)),
      )
      .subscribe({
        next: (latestDoc) => {
          const candidate =
            latestDoc && this.hasBidDocData(latestDoc)
              ? latestDoc
              : availableStep && this.hasBidDocData(availableStep)
                ? availableStep
                : latestDoc;

          if (candidate && this.hasBidDocData(candidate)) {
            this.applyBidDocStepToPurchaseOrder(candidate, showNotification);
          } else {
            this.poLinkedStep?.set?.(null);
            this.cdr?.markForCheck?.();
            if (showNotification) {
              this.messageService?.add({
                severity: 'warn',
                summary: `${sourceDef.name} Not Found`,
                detail: `No latest ${sourceDef.name} found for this project to patch Purchase Order.`,
              });
            }
          }
        },
        error: () => {
          if (availableStep && this.hasBidDocData(availableStep)) {
            this.applyBidDocStepToPurchaseOrder(availableStep, showNotification);
          } else {
            this.poLinkedStep?.set?.(null);
            this.cdr?.markForCheck?.();
            if (showNotification) {
              this.messageService?.add({
                severity: 'info',
                summary: `${sourceDef.name} Unavailable`,
                detail: `Could not fetch latest ${sourceDef.name} for this project.`,
              });
            }
          }
        },
      });
  }

  private fetchFromBidDocSte(
    pId: number,
    availableStep: ProjectStep | null,
    showNotification: boolean,
  ): void {
    const steDef = getFormDefinition('FORM_34_BID_DOC_STE');
    if (!steDef || !this.formApiService) {
      if (availableStep && this.hasBidDocData(availableStep)) {
        this.applyBidDocStepToPurchaseOrder(availableStep, showNotification);
      }
      this.fetchingPoData.set(false);
      return;
    }

    this.fetchingPoData.set(true);

    this.formApiService
      .getLatestEntry(steDef, pId)
      .pipe(
        catchError(() => of(null)),
        finalize(() => this.fetchingPoData.set(false)),
      )
      .subscribe({
        next: (latestSte) => {
          const candidate =
            latestSte && this.hasBidDocData(latestSte)
              ? latestSte
              : availableStep && this.hasBidDocData(availableStep)
                ? availableStep
                : latestSte;

          if (candidate && this.hasBidDocData(candidate)) {
            this.applyBidDocStepToPurchaseOrder(candidate, showNotification);
          } else {
            this.poLinkedStep?.set?.(null);
            this.cdr?.markForCheck?.();
            if (showNotification) {
              this.messageService?.add({
                severity: 'warn',
                summary: 'Bid Document (STE) Not Found',
                detail: 'No latest Bid Document - Single Tender Enquiry found for this project to patch Purchase Order.',
              });
            }
          }
        },
        error: () => {
          if (availableStep && this.hasBidDocData(availableStep)) {
            this.applyBidDocStepToPurchaseOrder(availableStep, showNotification);
          } else {
            this.poLinkedStep?.set?.(null);
            this.cdr?.markForCheck?.();
            if (showNotification) {
              this.messageService?.add({
                severity: 'info',
                summary: 'Bid Document (STE) Unavailable',
                detail: 'Could not fetch latest Bid Document - Single Tender Enquiry for this project.',
              });
            }
          }
        },
      });
  }

  private fetchFromBidDocLte(
    pId: number,
    availableStep: ProjectStep | null,
    showNotification: boolean,
  ): void {
    const lteDef = getFormDefinition('FORM_31_BID_DOC_LTE');
    if (!lteDef || !this.formApiService) {
      if (availableStep && this.hasBidDocData(availableStep)) {
        this.applyBidDocStepToPurchaseOrder(availableStep, showNotification);
      }
      this.fetchingPoData.set(false);
      return;
    }

    this.fetchingPoData.set(true);

    this.formApiService
      .getLatestEntry(lteDef, pId)
      .pipe(
        catchError(() => of(null)),
        finalize(() => this.fetchingPoData.set(false)),
      )
      .subscribe({
        next: (latestLte) => {
          const candidate =
            latestLte && this.hasBidDocData(latestLte)
              ? latestLte
              : availableStep && this.hasBidDocData(availableStep)
                ? availableStep
                : latestLte;

          if (candidate && this.hasBidDocData(candidate)) {
            this.applyBidDocStepToPurchaseOrder(candidate, showNotification);
          } else {
            this.poLinkedStep?.set?.(null);
            this.cdr?.markForCheck?.();
            if (showNotification) {
              this.messageService?.add({
                severity: 'warn',
                summary: 'Bid Document (LTE) Not Found',
                detail: 'No latest Bid Document - Limited Tender Enquiry found for this project to patch Purchase Order.',
              });
            }
          }
        },
        error: () => {
          if (availableStep && this.hasBidDocData(availableStep)) {
            this.applyBidDocStepToPurchaseOrder(availableStep, showNotification);
          } else {
            this.poLinkedStep?.set?.(null);
            this.cdr?.markForCheck?.();
            if (showNotification) {
              this.messageService?.add({
                severity: 'info',
                summary: 'Bid Document (LTE) Unavailable',
                detail: 'Could not fetch latest Bid Document - Limited Tender Enquiry for this project.',
              });
            }
          }
        },
      });
  }

  private applyBidDocStepToPurchaseOrder(
    step: ProjectStep,
    showNotification: boolean,
  ): void {
    this.poLinkedStep.set(step);
    const { merged: data } = this.unwrapStepRecord(step);

    const fg = this.formGroup();
    if (fg) {
      const patchPayload: Record<string, unknown> = {};

      // 1. Incoterms -> delivery_terms
      const deliveryTerms = data['delivery_terms'] ?? data['incoterms'] ?? null;
      if (deliveryTerms !== null && deliveryTerms !== undefined && fg.get('delivery_terms')) {
        patchPayload['delivery_terms'] = deliveryTerms;
      }

      // 2. GST -> gst_rate_pct
      const gstVal = data['gst_rate_pct'] ?? data['gst_pct'] ?? null;
      if (gstVal !== null && gstVal !== undefined && fg.get('gst_rate_pct')) {
        patchPayload['gst_rate_pct'] = Number(gstVal);
      }

      // 3. Payment Terms -> payment_terms
      const paymentTerms = data['payment_terms'] ?? null;
      if (paymentTerms && fg.get('payment_terms')) {
        patchPayload['payment_terms'] = paymentTerms;
      }

      // 4. Warranty -> warranty_period
      const warranty =
        data['warranty_period'] ??
        data['warranty'] ??
        null;
      if (warranty && fg.get('warranty_period')) {
        patchPayload['warranty_period'] = warranty;
      }

      // Optional: Customer Name and PO Title if present and blank in form
      if (data['customer_name'] && fg.get('customer_name') && !fg.get('customer_name')?.value) {
        patchPayload['customer_name'] = String(data['customer_name']).trim();
      }
      const tenderTitle = data['tender_title'] || data['po_title'];
      if (tenderTitle && fg.get('po_title') && !fg.get('po_title')?.value) {
        patchPayload['po_title'] = String(tenderTitle).trim();
      }

      if (Object.keys(patchPayload).length > 0) {
        fg.patchValue(patchPayload);
        Object.keys(patchPayload).forEach((k) => fg.get(k)?.markAsDirty());
        this.formVersion.update((v) => v + 1);
        this.cdr?.markForCheck?.();
      }

      const sourceCurrency = extractStepCurrencyCode(data);
      if (sourceCurrency && fg.get('currency') && typeof this.onCurrencyChange === 'function') {
        const isDefaultOrPristine = !this.step?.() && Boolean(fg.get('currency')?.pristine);
        if (showNotification || isDefaultOrPristine) {
          this.onCurrencyChange(sourceCurrency);
        }
      }
    }

    // 5. Ordered Materials/Services & Pricing TABLE DATA
    const rawItems = (
      data['items'] ||
      data['table_items'] ||
      data['table_data'] ||
      (step as unknown as Record<string, unknown>)['items'] ||
      []
    ) as Array<Record<string, unknown>>;

    if (Array.isArray(rawItems) && rawItems.length > 0) {
      this.populatePoItemsTable(rawItems);
    }

    if (showNotification) {
      const sourceName = this.formatBidDocDisplayName(step);
      const detail =
        rawItems.length > 0
          ? `Incoterms, GST, Payment Terms, Warranty, and ${rawItems.length} line items loaded from ${sourceName}.`
          : `Incoterms, GST, Payment Terms, and Warranty loaded from ${sourceName}.`;
      this.messageService?.add({
        severity: 'success',
        summary: 'Purchase Order Details Patched',
        detail,
      });
    }
  }

  resolveLinkedStepForPurchaseOrder(): void {
    const step = this.getAvailableBidDocStep();
    if (step) {
      this.poLinkedStep.set(step);
    }
  }

  private isTenderOrPqbStep(s: ProjectStep): boolean {
    if (!s) return false;
    const code = resolveStepFormCode(s);
    return Boolean(code && CORRIGENDUM_SOURCE_FORM_CODES.has(code));
  }

  isCorrigendumStep(s: ProjectStep | null | undefined): boolean {
    return resolveStepFormCode(s) === 'FORM_03_CORRIGENDUM';
  }

  private extractCorrigendumRefAndTitle(step: ProjectStep): { refNo: string; title: string } {
    let stepData: Record<string, unknown> = {};
    if (typeof step.data === 'string') {
      try {
        stepData = JSON.parse(step.data);
      } catch {
        stepData = {};
      }
    } else if (step.data && typeof step.data === 'object') {
      stepData = step.data as Record<string, unknown>;
    }
    const stepRec = step as unknown as Record<string, unknown>;

    const title = String(
      stepData['tender_title'] ||
      stepData['icb_title'] ||
      stepData['gte_title'] ||
      stepData['techno_title'] ||
      stepData['pac_title'] ||
      stepData['lte_title'] ||
      stepData['ste_title'] ||
      stepData['pqb_title'] ||
      stepData['eoi_title'] ||
      stepData['title'] ||
      stepData['bid_title'] ||
      stepData['ref_title'] ||
      stepRec['tender_title'] ||
      stepRec['icb_title'] ||
      stepRec['gte_title'] ||
      stepRec['techno_title'] ||
      stepRec['pac_title'] ||
      stepRec['lte_title'] ||
      stepRec['ste_title'] ||
      stepRec['pqb_title'] ||
      stepRec['eoi_title'] ||
      stepRec['title'] ||
      stepRec['ref_title'] ||
      '',
    ).trim();

    const refNo = String(
      stepData['tender_enquiry_no'] ||
      stepData['tender_no'] ||
      stepData['icb_no'] ||
      stepData['gte_no'] ||
      stepData['techno_no'] ||
      stepData['ste_no'] ||
      stepData['lte_no'] ||
      stepData['pac_no'] ||
      stepData['eoi_no'] ||
      stepData['pqb_no'] ||
      stepData['against_ref_no'] ||
      stepRec['tender_enquiry_no'] ||
      stepRec['tender_no'] ||
      stepRec['icb_no'] ||
      stepRec['gte_no'] ||
      stepRec['techno_no'] ||
      stepRec['ste_no'] ||
      stepRec['lte_no'] ||
      stepRec['pac_no'] ||
      stepRec['eoi_no'] ||
      stepRec['pqb_no'] ||
      stepRec['against_ref_no'] ||
      '',
    ).trim();

    return { refNo, title };
  }

  findPrecedingTenderStep(
    allSteps: ProjectStep[],
    currentStep: ProjectStep | null,
  ): ProjectStep | undefined {
    const getStepNum = (s: ProjectStep | null | undefined): number => {
      if (!s) return 0;
      return (s.step_number && s.step_number > 0 ? s.step_number : s.step_order) ?? 0;
    };

    const getStepTime = (s: ProjectStep): number => {
      const dtStr = s.updated_at || s.created_at || s.completed_at;
      if (dtStr) {
        const t = new Date(dtStr).getTime();
        if (!isNaN(t) && t > 0) return t;
      }
      return 0;
    };

    const explicitTargetOrder =
      !currentStep && typeof this.targetStepOrder === 'function' ? this.targetStepOrder() : undefined;
    const currentNum = getStepNum(currentStep) || (explicitTargetOrder && explicitTargetOrder > 0 ? explicitTargetOrder : 0);
    const currentIndex = currentStep ? (allSteps || []).findIndex((s) => s.id && s.id === currentStep.id) : -1;

    // Filter out currentStep
    const otherSteps = (allSteps || []).filter((s) => {
      if (currentStep && s.id && currentStep.id && s.id === currentStep.id) {
        return false;
      }
      return true;
    });

    const checkIsCorr = (s: ProjectStep): boolean =>
      typeof this.isCorrigendumStep === 'function'
        ? this.isCorrigendumStep(s)
        : resolveStepFormCode(s) === 'FORM_03_CORRIGENDUM';
    const corrCandidates = otherSteps.filter((s) => checkIsCorr(s));
    const tenderCandidates = otherSteps.filter((s) => this.isTenderOrPqbStep(s));

    // Scope to steps strictly preceding currentStep
    let scopedCorrCandidates = corrCandidates;
    let scopedTenderCandidates = tenderCandidates;

    if (currentNum > 0) {
      const priorCorr = corrCandidates.filter((s) => getStepNum(s) > 0 && getStepNum(s) < currentNum);
      if (priorCorr.length > 0) scopedCorrCandidates = priorCorr;

      const priorTender = tenderCandidates.filter((s) => getStepNum(s) > 0 && getStepNum(s) < currentNum);
      if (priorTender.length > 0) scopedTenderCandidates = priorTender;
    } else if (currentIndex > 0) {
      const priorCorr = corrCandidates.filter((s) => {
        const idx = allSteps.indexOf(s);
        return idx >= 0 && idx < currentIndex;
      });
      if (priorCorr.length > 0) scopedCorrCandidates = priorCorr;

      const priorTender = tenderCandidates.filter((s) => {
        const idx = allSteps.indexOf(s);
        return idx >= 0 && idx < currentIndex;
      });
      if (priorTender.length > 0) scopedTenderCandidates = priorTender;
    }

    // Exact against_ref_no / tender_no match if specified
    const currentRef = currentStep
      ? String(
        (currentStep.data as Record<string, unknown>)?.['against_ref_no'] ||
        this.formGroup()?.get('against_ref_no')?.value ||
        '',
      ).trim().toLowerCase()
      : '';

    if (currentRef) {
      const matchingCorrs = scopedCorrCandidates.filter((c) => {
        const cd = (c.data as Record<string, unknown>) || {};
        const cr = c as unknown as Record<string, unknown>;
        const candRef = String(cd['against_ref_no'] || cr['against_ref_no'] || '').trim().toLowerCase();
        return candRef === currentRef;
      });
      if (matchingCorrs.length > 0) {
        scopedCorrCandidates = matchingCorrs;
      }

      const matchingTenders = scopedTenderCandidates.filter((c) => {
        const cd = (c.data as Record<string, unknown>) || {};
        const cr = c as unknown as Record<string, unknown>;
        const candRefs = [
          cd['tender_enquiry_no'],
          cd['tender_no'],
          cd['icb_no'],
          cd['gte_no'],
          cd['techno_no'],
          cd['ste_no'],
          cd['lte_no'],
          cd['pac_no'],
          cd['eoi_no'],
          cd['pqb_no'],
          cd['against_ref_no'],
          cr['tender_enquiry_no'],
          cr['tender_no'],
          cr['icb_no'],
          cr['gte_no'],
          cr['ste_no'],
          cr['lte_no'],
          cr['pac_no'],
          cr['eoi_no'],
          cr['pqb_no'],
          cr['against_ref_no'],
        ].filter(Boolean).map((r) => String(r).trim().toLowerCase());
        return candRefs.includes(currentRef);
      });
      if (matchingTenders.length > 0) {
        scopedTenderCandidates = matchingTenders;
      }
    }

    const isEligibleOrCompleted = (s: ProjectStep): number =>
      this.hasTenderData(s) || s.status === 'completed' ? 1 : 0;

    const sortedCorrs = [...scopedCorrCandidates].sort((a, b) => {
      const readyA = isEligibleOrCompleted(a);
      const readyB = isEligibleOrCompleted(b);
      if (readyA !== readyB) return readyB - readyA;

      const numDiff = getStepNum(b) - getStepNum(a);
      if (numDiff !== 0) return numDiff;

      const timeDiff = getStepTime(b) - getStepTime(a);
      if (timeDiff !== 0) return timeDiff;

      if (a.status === 'completed' && b.status !== 'completed') return -1;
      if (b.status === 'completed' && a.status !== 'completed') return 1;

      return (Number(b.id) || 0) - (Number(a.id) || 0);
    });

    const getFormWeight = (s: ProjectStep): number => {
      const code = resolveStepFormCode(s);
      return (code && TENDER_SOURCE_WEIGHTS[code]) || 1;
    };

    const sortedTenders = [...scopedTenderCandidates].sort((a, b) => {
      const readyA = isEligibleOrCompleted(a);
      const readyB = isEligibleOrCompleted(b);
      if (readyA !== readyB) return readyB - readyA;

      const numDiff = getStepNum(b) - getStepNum(a);
      if (numDiff !== 0) return numDiff;

      const timeDiff = getStepTime(b) - getStepTime(a);
      if (timeDiff !== 0) return timeDiff;

      if (a.status === 'completed' && b.status !== 'completed') return -1;
      if (b.status === 'completed' && a.status !== 'completed') return 1;

      const weightDiff = getFormWeight(b) - getFormWeight(a);
      if (weightDiff !== 0) return weightDiff;

      return (Number(b.id) || 0) - (Number(a.id) || 0);
    });

    const bestCorr = sortedCorrs[0];
    const bestTender = sortedTenders[0];

    if (bestCorr && !bestTender) return bestCorr;
    if (!bestCorr && bestTender) return bestTender;
    if (!bestCorr && !bestTender) return undefined;

    // Both exist: compare sequence position to select the latest preceding document!
    const corrNum = getStepNum(bestCorr);
    const tenderNum = getStepNum(bestTender);

    if (corrNum > 0 && tenderNum > 0) {
      return corrNum >= tenderNum ? bestCorr : bestTender;
    }

    const corrTime = getStepTime(bestCorr);
    const tenderTime = getStepTime(bestTender);
    if (corrTime > 0 && tenderTime > 0 && corrTime !== tenderTime) {
      return corrTime >= tenderTime ? bestCorr : bestTender;
    }

    const corrIdx = allSteps.indexOf(bestCorr);
    const tenderIdx = allSteps.indexOf(bestTender);
    if (corrIdx >= 0 && tenderIdx >= 0 && corrIdx !== tenderIdx) {
      return corrIdx >= tenderIdx ? bestCorr : bestTender;
    }

    // Default: Prefer latest Corrigendum over earlier Tender
    return bestCorr;
  }

  loadFromPreviousTenderStep(showNotification = true): void {
    if (typeof this.fetchingPreviousStep === 'function' && this.fetchingPreviousStep()) return;
    const pId = typeof this.projectId === 'function' ? this.projectId() : (this.projectId as unknown as number);
    if (!pId) return;

    const inMemory = typeof this.existingSteps === 'function' ? this.existingSteps() : this.existingSteps;
    const currentStep = typeof this.step === 'function' ? this.step() : null;
    const candidateInMemory = (inMemory && inMemory.length > 0)
      ? this.findPrecedingTenderStep(inMemory, currentStep)
      : undefined;

    if (candidateInMemory) {
      this.applyNextCorrigendumNumber?.(inMemory || []);
      if (this.isNationalPqbStep(candidateInMemory)) {
        this.fetchAndApplyLatestPqbToCorrigendum(pId, candidateInMemory, showNotification);
        return;
      }
      this.fetchAndApplyTenderStep(pId, candidateInMemory, showNotification);
      return;
    }

    // If candidate not in memory, query project steps or fallback directly to backend /latest endpoints
    this.fetchingPreviousStep?.set?.(true);

    if (this.projectStepService) {
      this.projectStepService.getSteps(pId).pipe(
        timeout({ each: 4000, with: () => of([] as ProjectStep[]) }),
        catchError(() => of([] as ProjectStep[])),
      ).subscribe({
        next: (allSteps) => {
          this.applyNextCorrigendumNumber?.(allSteps || []);
          const candidateFromSteps = this.findPrecedingTenderStep(allSteps || [], currentStep);
          if (candidateFromSteps) {
            if (this.isNationalPqbStep(candidateFromSteps)) {
              this.fetchAndApplyLatestPqbToCorrigendum(pId, candidateFromSteps, showNotification);
              return;
            }
            this.fetchAndApplyTenderStep(pId, candidateFromSteps, showNotification);
          } else {
            this.fetchLatestTenderFromBackend(pId, showNotification);
          }
        },
        error: () => {
          this.fetchLatestTenderFromBackend(pId, showNotification);
        },
      });
    } else {
      this.fetchLatestTenderFromBackend(pId, showNotification);
    }
  }

  isNationalPqbStep(s: ProjectStep | null | undefined): boolean {
    return resolveStepFormCode(s) === 'FORM_01_PQB';
  }

  convertPqbToProjectStep(
    pqb: PreQualificationBid | ProjectStep | Record<string, unknown>,
    fallbackStep?: ProjectStep,
    projectId?: number,
  ): ProjectStep {
    const raw = (pqb || {}) as Record<string, unknown>;
    let innerData: Record<string, unknown> = {};
    if (typeof raw['data'] === 'string') {
      try {
        innerData = JSON.parse(raw['data']);
      } catch {
        innerData = {};
      }
    } else if (raw['data'] && typeof raw['data'] === 'object') {
      innerData = { ...(raw['data'] as Record<string, unknown>) };
    }

    const merged = { ...innerData, ...raw };
    const items = (merged['items'] ||
      merged['requirements'] ||
      merged['table_items'] ||
      innerData['items'] ||
      innerData['requirements'] ||
      innerData['table_items'] ||
      (fallbackStep?.data as Record<string, unknown>)?.['items'] ||
      []) as Array<Record<string, unknown>>;

    const dataObj: Record<string, unknown> = {
      ...((fallbackStep?.data as Record<string, unknown>) || {}),
      ...innerData,
      ...raw,
      pqb_title: String(
        merged['pqb_title'] ||
        merged['title'] ||
        merged['pqbTitle'] ||
        merged['tender_title'] ||
        (fallbackStep?.data as Record<string, unknown>)?.['pqb_title'] ||
        '',
      ).trim(),
      pqb_no: String(
        merged['pqb_no'] ||
        merged['no'] ||
        merged['pqbNo'] ||
        merged['tender_no'] ||
        merged['pqb_number'] ||
        (fallbackStep?.data as Record<string, unknown>)?.['pqb_no'] ||
        '',
      ).trim(),
      pqb_issuing_date:
        merged['pqb_issuing_date'] ||
        merged['pqb_issue_date'] ||
        merged['issue_date'] ||
        (fallbackStep?.data as Record<string, unknown>)?.['pqb_issuing_date'] ||
        '',
      pqb_closing_date_time:
        merged['pqb_closing_date_time'] ||
        merged['closing_date_time'] ||
        (fallbackStep?.data as Record<string, unknown>)?.['pqb_closing_date_time'] ||
        '',
      pqb_opening_date_time:
        merged['pqb_opening_date_time'] ||
        merged['opening_date_time'] ||
        (fallbackStep?.data as Record<string, unknown>)?.['pqb_opening_date_time'] ||
        '',
      mode_of_bid_submission: merged['mode_of_bid_submission'] || '',
      supply_location: merged['supply_location'] || '',
      items: Array.isArray(items) ? items : [],
    };

    const rawStatus = String(fallbackStep?.status || raw['status'] || 'completed').toLowerCase();
    const status: StepStatus =
      rawStatus === 'in_progress' || rawStatus === 'pending' || rawStatus === 'skipped'
        ? (rawStatus as StepStatus)
        : rawStatus === 'draft'
          ? 'in_progress'
          : 'completed';

    return {
      id: fallbackStep?.id ?? (typeof raw['id'] === 'number' ? raw['id'] : 1),
      project_id:
        projectId ??
        fallbackStep?.project_id ??
        (typeof raw['project_id'] === 'number' ? raw['project_id'] : 0),
      form_code: 'FORM_01_PQB',
      step_name: fallbackStep?.step_name || 'National Pre-Qualification Bid (PQB)',
      description: String(
        fallbackStep?.description ||
        raw['description'] ||
        'Pre-qualification bid terms, submission schedule, and requirements',
      ),
      step_number: fallbackStep?.step_number ?? 1,
      step_order: fallbackStep?.step_order ?? 1,
      status,
      progress_percentage: Number(
        fallbackStep?.progress_percentage ??
        raw['progress_percentage'] ??
        (status === 'completed' ? 100 : 50),
      ),
      completed_at:
        fallbackStep?.completed_at !== undefined
          ? fallbackStep.completed_at
          : raw['completed_at']
            ? String(raw['completed_at'])
            : status === 'completed'
              ? (raw['updated_at'] ? String(raw['updated_at']) : raw['created_at'] ? String(raw['created_at']) : null)
              : null,
      category: fallbackStep?.category,
      phase: fallbackStep?.phase,
      data: dataObj,
      remarks: fallbackStep?.remarks || [],
      created_at: (raw['created_at'] as string) || fallbackStep?.created_at,
      updated_at: (raw['updated_at'] as string) || fallbackStep?.updated_at,
    };
  }

  private fetchAndApplyLatestPqbToCorrigendum(
    pId: number,
    candidateStep: ProjectStep | undefined,
    showNotification: boolean,
  ): void {
    this.fetchingPreviousStep?.set?.(true);

    const pqbDef = getFormDefinition('FORM_01_PQB');
    const fetchLatestPqb$: Observable<PreQualificationBid | ProjectStep | null> =
      this.preQualificationBidService && typeof this.preQualificationBidService.getLatest === 'function'
        ? this.preQualificationBidService.getLatest(pId)
        : pqbDef && this.formApiService && typeof this.formApiService.getLatestEntry === 'function'
          ? this.formApiService.getLatestEntry(pqbDef, pId)
          : of(null);

    fetchLatestPqb$
      .pipe(
        timeout({ each: 4000, with: () => of(null) }),
        catchError(() => of(null)),
        finalize(() => this.fetchingPreviousStep?.set?.(false)),
      )
      .subscribe({
        next: (latestPqb) => {
          const validLatestPqb = unwrapLatestApiRecord(latestPqb);
          if (validLatestPqb) {
            const stepToApply = this.convertPqbToProjectStep(
              validLatestPqb,
              candidateStep,
              pId,
            );
            if (this.hasTenderData(stepToApply)) {
              this.applyPreviousStepToCorrigendum(stepToApply, showNotification);
              return;
            }
          }

          if (candidateStep && this.hasTenderData(candidateStep)) {
            this.applyPreviousStepToCorrigendum(candidateStep, showNotification);
            return;
          }

          this.linkedTenderStep?.set?.(null);
          this.ensureCorrigendumDefaultRows();
          this.cdr?.markForCheck?.();
          if (showNotification) {
            this.messageService?.add({
              severity: 'info',
              summary: 'National PQB Not Found',
              detail:
                'No latest National Pre-Qualification Bid (PQB) found for this project. Initialized default comparison rows.',
            });
          }
        },
        error: () => {
          if (candidateStep && this.hasTenderData(candidateStep)) {
            this.applyPreviousStepToCorrigendum(candidateStep, showNotification);
            return;
          }
          this.linkedTenderStep?.set?.(null);
          this.ensureCorrigendumDefaultRows();
          this.cdr?.markForCheck?.();
          if (showNotification) {
            this.messageService?.add({
              severity: 'info',
              summary: 'National PQB Not Found',
              detail:
                'No latest National Pre-Qualification Bid (PQB) found for this project. Initialized default comparison rows.',
            });
          }
        },
      });
  }

  private fetchAndApplyTenderStep(
    pId: number,
    targetStep: ProjectStep,
    showNotification: boolean,
  ): void {
    if (this.isNationalPqbStep(targetStep)) {
      this.fetchAndApplyLatestPqbToCorrigendum(pId, targetStep, showNotification);
      return;
    }
    const resolvedCode = resolveStepFormCode(targetStep);
    const targetDef = resolvedCode
      ? getFormDefinition(resolvedCode)
      : targetStep.step_name
        ? getFormDefinition(targetStep.step_name)
        : undefined;
    const selectedStep = targetStep;

    this.fetchingPreviousStep?.set?.(true);
    const latestStep$: Observable<ProjectStep | null> | null =
      targetDef?.formCode === 'FORM_30_TECHNO_COMMERCIAL_TENDER'
        ? this.fetchLatestTechnoCommercialTender$(pId)
        : targetDef?.apiEndpoint && this.formApiService
          ? this.formApiService.getLatestEntry(targetDef, pId)
          : null;
    const fetchTarget$: Observable<ProjectStep> = latestStep$
      ? latestStep$.pipe(
        map((latestStep: ProjectStep | null): ProjectStep => {
          if (latestStep) {
            let selectedData: Record<string, unknown> = {};
            if (typeof selectedStep.data === 'string') {
              try {
                selectedData = JSON.parse(selectedStep.data);
              } catch {
                selectedData = {};
              }
            } else if (selectedStep.data && typeof selectedStep.data === 'object') {
              selectedData = selectedStep.data as Record<string, unknown>;
            }
            const latestData =
              latestStep.data && typeof latestStep.data === 'object'
                ? (latestStep.data as Record<string, unknown>)
                : {};
            return {
              ...selectedStep,
              ...latestStep,
              data: {
                ...selectedData,
                ...latestData,
              },
            };
          }
          return selectedStep;
        }),
        catchError(() => of(selectedStep)),
      )
      : of(selectedStep);

    fetchTarget$.pipe(
      timeout({ each: 4000, with: () => of(selectedStep) }),
      finalize(() => this.fetchingPreviousStep?.set?.(false)),
    ).subscribe({
      next: (detailedStep: ProjectStep) => {
        const activeStep = detailedStep || selectedStep;
        if (this.hasTenderData(activeStep)) {
          this.applyPreviousStepToCorrigendum(activeStep, showNotification);
        } else {
          // If in-memory step or its /latest endpoint returned 0 tender data, fall back to probe backend for other tender steps (LTE, PQB, STE)
          this.fetchLatestTenderFromBackend(pId, showNotification);
        }
      },
      error: () => {
        if (this.hasTenderData(selectedStep)) {
          this.applyPreviousStepToCorrigendum(selectedStep, showNotification);
        } else {
          this.fetchLatestTenderFromBackend(pId, showNotification);
        }
      },
    });
  }

  private hasTenderData(s: ProjectStep | null | undefined): boolean {
    if (!s) return false;
    let d: Record<string, unknown> = {};
    if (typeof s.data === 'string') {
      try {
        d = JSON.parse(s.data);
      } catch {
        d = {};
      }
    } else if (s.data && typeof s.data === 'object') {
      d = s.data as Record<string, unknown>;
    }
    const rec = s as unknown as Record<string, unknown>;
    return Boolean(
      d['tender_title'] ||
      d['pqb_title'] ||
      d['lte_title'] ||
      d['ste_title'] ||
      d['eoi_title'] ||
      d['icb_title'] ||
      d['gte_title'] ||
      d['pac_title'] ||
      d['techno_title'] ||
      d['ref_title'] ||
      d['title'] ||
      d['bid_title'] ||
      d['corrigendum_no'] ||
      d['tender_enquiry_no'] ||
      d['tender_no'] ||
      d['pqb_no'] ||
      d['eoi_no'] ||
      d['ste_no'] ||
      d['lte_no'] ||
      d['icb_no'] ||
      d['gte_no'] ||
      d['techno_no'] ||
      d['pac_no'] ||
      d['against_ref_no'] ||
      rec['corrigendum_no'] ||
      rec['tender_title'] ||
      rec['tender_enquiry_no'] ||
      rec['tender_no'] ||
      rec['pqb_title'] ||
      rec['pqb_no'] ||
      rec['eoi_title'] ||
      rec['eoi_no'] ||
      rec['icb_title'] ||
      rec['icb_no'] ||
      rec['gte_title'] ||
      rec['gte_no'] ||
      rec['ste_title'] ||
      rec['ste_no'] ||
      rec['lte_title'] ||
      rec['lte_no'] ||
      rec['techno_title'] ||
      rec['techno_no'] ||
      rec['pac_title'] ||
      rec['pac_no'] ||
      rec['ref_title'] ||
      rec['against_ref_no'] ||
      (Array.isArray(d['items']) && d['items'].length > 0) ||
      (Array.isArray(rec['items']) && rec['items'].length > 0) ||
      (Array.isArray(d['requirements']) && d['requirements'].length > 0) ||
      (Array.isArray(d['table_items']) && d['table_items'].length > 0) ||
      (Array.isArray(d['corrigendum_quantity_items']) && d['corrigendum_quantity_items'].length > 0) ||
      (Array.isArray(d['quantity_items']) && d['quantity_items'].length > 0)
    );
  }

  private getStepTimestampForCorrigendum(s: ProjectStep | null | undefined): number {
    if (!s) return 0;
    const primary = s.updated_at || s.created_at;
    if (primary) {
      const t = new Date(primary).getTime();
      if (!isNaN(t) && t > 0) return t;
    }
    if (s.completed_at) {
      const t = new Date(s.completed_at).getTime();
      if (!isNaN(t) && t > 0) return t;
    }
    return 0;
  }

  private fetchLatestTenderFromBackend(pId: number, showNotification: boolean): void {
    this.fetchingPreviousStep?.set?.(true);

    if (!this.formApiService) {
      this.fetchingPreviousStep?.set?.(false);
      this.ensureCorrigendumDefaultRows();
      if (showNotification) {
        this.messageService?.add({
          severity: 'info',
          summary: 'Preceding Step Not Found',
          detail:
            'No preceding Corrigendum or Tender step found. Initialized default comparison rows.',
        });
      }
      return;
    }

    if (typeof this.formApiService.getLatestTenderForCorrigendum === 'function') {
      const corrDef = getFormDefinition('FORM_03_CORRIGENDUM');
      const corr$ =
        corrDef && typeof this.formApiService.getLatestEntry === 'function'
          ? this.formApiService
              .getLatestEntry(corrDef, pId)
              .pipe(timeout({ each: 3000, with: () => of(null) }), catchError(() => of(null)))
          : of(null);
      const directTender$ = this.formApiService
        .getLatestTenderForCorrigendum(pId)
        .pipe(timeout({ each: 3000, with: () => of(null) }), catchError(() => of(null)));

      forkJoin({ corr: corr$, directTender: directTender$ }).subscribe({
        next: ({ corr, directTender }) => {
          const validCorr = corr && this.hasTenderData(corr) ? corr : null;
          const validTender = directTender && this.hasTenderData(directTender) ? directTender : null;

          if (validCorr) {
            const inMem = typeof this.existingSteps === 'function' ? this.existingSteps() : this.existingSteps;
            this.applyNextCorrigendumNumber?.(Array.isArray(inMem) ? inMem : [], [validCorr]);
          }
          if (validCorr && validTender) {
            const corrTime = this.getStepTimestampForCorrigendum(validCorr);
            const tenderTime = this.getStepTimestampForCorrigendum(validTender);
            const chosen = tenderTime > corrTime ? validTender : validCorr;
            this.fetchingPreviousStep?.set?.(false);
            this.applyPreviousStepToCorrigendum(chosen, showNotification);
            return;
          }
          if (validTender) {
            this.fetchingPreviousStep?.set?.(false);
            this.applyPreviousStepToCorrigendum(validTender, showNotification);
            return;
          }
          // When directTender is unavailable, probe all tender endpoints alongside Corrigendum by timestamp
          this.fetchLatestTenderViaForkJoin(pId, showNotification);
        },
        error: () => {
          this.fetchLatestTenderViaForkJoin(pId, showNotification);
        },
      });
      return;
    }

    this.fetchLatestTenderViaForkJoin(pId, showNotification);
  }

  private fetchLatestTenderViaForkJoin(pId: number, showNotification: boolean): void {
    const gteBidDocDef = getFormDefinition('FORM_38_BID_DOC_GTE');
    const gteDef = getFormDefinition('FORM_37_GTE');
    const eoiBidDocDef = getFormDefinition('FORM_39_BID_DOC_EOI');
    const icbBidDocDef = getFormDefinition('FORM_36_BID_DOC_ICB');
    const icbDef = getFormDefinition('FORM_35_ICB');
    const technoBidDocDef = getFormDefinition('FORM_29_BID_DOC_TECHNO_COMMERCIAL');
    const pacDef = getFormDefinition('FORM_13_PAC_TENDER');
    const eoiDef = getFormDefinition('FORM_07_EOI');
    const pqbBidDocDef = getFormDefinition('FORM_02_PQB_BID_DOCUMENT');
    const pqbDef = getFormDefinition('FORM_01_PQB');
    const lteBidDocDef = getFormDefinition('FORM_31_BID_DOC_LTE');
    const lteDef = getFormDefinition('FORM_04_LTE');
    const steBidDocDef = getFormDefinition('FORM_34_BID_DOC_STE');
    const steDef = getFormDefinition('FORM_33_STE');
    const corrDef = getFormDefinition('FORM_03_CORRIGENDUM');

    const wrapReq = (obs: Observable<ProjectStep | null> | undefined) =>
      obs ? obs.pipe(timeout({ each: 3000, with: () => of(null) }), catchError(() => of(null))) : of(null);

    forkJoin({
      gteBidDoc: wrapReq(gteBidDocDef ? this.formApiService.getLatestEntry(gteBidDocDef, pId) : undefined),
      gte: wrapReq(gteDef ? this.formApiService.getLatestEntry(gteDef, pId) : undefined),
      eoiBidDoc: wrapReq(eoiBidDocDef ? this.formApiService.getLatestEntry(eoiBidDocDef, pId) : undefined),
      icbBidDoc: wrapReq(icbBidDocDef ? this.formApiService.getLatestEntry(icbBidDocDef, pId) : undefined),
      icb: wrapReq(icbDef ? this.formApiService.getLatestEntry(icbDef, pId) : undefined),
      technoBidDoc: wrapReq(technoBidDocDef ? this.formApiService.getLatestEntry(technoBidDocDef, pId) : undefined),
      techno: wrapReq(this.fetchLatestTechnoCommercialTender$(pId)),
      pac: wrapReq(pacDef ? this.formApiService.getLatestEntry(pacDef, pId) : undefined),
      eoi: wrapReq(eoiDef ? this.formApiService.getLatestEntry(eoiDef, pId) : undefined),
      pqbBidDoc: wrapReq(pqbBidDocDef ? this.formApiService.getLatestEntry(pqbBidDocDef, pId) : undefined),
      pqb: wrapReq(pqbDef ? this.formApiService.getLatestEntry(pqbDef, pId) : undefined),
      lteBidDoc: wrapReq(lteBidDocDef ? this.formApiService.getLatestEntry(lteBidDocDef, pId) : undefined),
      lte: wrapReq(lteDef ? this.formApiService.getLatestEntry(lteDef, pId) : undefined),
      steBidDoc: wrapReq(steBidDocDef ? this.formApiService.getLatestEntry(steBidDocDef, pId) : undefined),
      ste: wrapReq(steDef ? this.formApiService.getLatestEntry(steDef, pId) : undefined),
      corr: wrapReq(corrDef ? this.formApiService.getLatestEntry(corrDef, pId) : undefined),
    }).pipe(
      finalize(() => this.fetchingPreviousStep?.set?.(false)),
    ).subscribe({
      next: (results) => {
        const candidates = [
          results.gteBidDoc,
          results.gte,
          results.eoiBidDoc,
          results.icbBidDoc,
          results.icb,
          results.technoBidDoc,
          results.techno,
          results.pac,
          results.eoi,
          results.steBidDoc,
          results.lteBidDoc,
          results.ste,
          results.lte,
          results.pqbBidDoc,
          results.pqb,
          results.corr,
        ].filter((s): s is ProjectStep => Boolean(s && this.hasTenderData(s)));

        let activeStep: ProjectStep | null = null;
        if (candidates.length > 0) {
          const hasAnyExplicitTimestamp = candidates.some((s) => Boolean(s.updated_at || s.created_at));
          const getStepTime = (s: ProjectStep): number => {
            const dtStr = hasAnyExplicitTimestamp
              ? (s.updated_at || s.created_at)
              : (s.updated_at || s.created_at || s.completed_at);
            if (dtStr) {
              const t = new Date(dtStr).getTime();
              if (!isNaN(t) && t > 0) return t;
            }
            return 0;
          };

          const checkIsCorr = (s: ProjectStep): number =>
            (typeof this.isCorrigendumStep === 'function'
              ? this.isCorrigendumStep(s)
              : resolveStepFormCode(s) === 'FORM_03_CORRIGENDUM')
              ? 1
              : 0;

          const sorted = [...candidates].sort((a, b) => {
            const timeDiff = getStepTime(b) - getStepTime(a);
            if (timeDiff !== 0) return timeDiff;
            const corrDiff = checkIsCorr(b) - checkIsCorr(a);
            if (corrDiff !== 0) return corrDiff;
            return (Number(b.id) || 0) - (Number(a.id) || 0);
          });
          activeStep = sorted[0];
        }

        if (activeStep) {
          this.applyPreviousStepToCorrigendum(activeStep, showNotification);
        } else {
          this.linkedTenderStep?.set?.(null);
          this.ensureCorrigendumDefaultRows();
          this.cdr?.markForCheck?.();
          if (showNotification) {
            this.messageService?.add({
              severity: 'info',
              summary: 'No Preceding Tender Data',
              detail: 'No preceding tender step found to import for this project.',
            });
          }
        }
      },
      error: () => {
        this.fetchingPreviousStep?.set?.(false);
        this.linkedTenderStep?.set?.(null);
        this.ensureCorrigendumDefaultRows();
        this.cdr?.markForCheck?.();
        if (showNotification) {
          this.messageService?.add({
            severity: 'info',
            summary: 'No Preceding Tender Data',
            detail: 'No preceding tender step found to import for this project.',
          });
        }
      },
    });
  }

  private applyPreviousStepToCorrigendum(
    targetStep: ProjectStep,
    showNotification: boolean,
    preserveExistingEdits = false,
  ): void {
    this.fetchingPreviousStep?.set?.(false);

    let stepData: Record<string, unknown> = {};
    if (typeof targetStep.data === 'string') {
      try {
        stepData = JSON.parse(targetStep.data);
      } catch {
        stepData = {};
      }
    } else if (targetStep.data && typeof targetStep.data === 'object') {
      stepData = { ...(targetStep.data as Record<string, unknown>) };
    }
    const stepRec = targetStep as unknown as Record<string, unknown>;

    // 1. Extract Title: EOI / PQB / Tender Title & 2. Extract Ref No: Against EOI / PQB / Tender No.
    const { refNo, title: extractedTitle } =
      typeof this.extractCorrigendumRefAndTitle === 'function'
        ? this.extractCorrigendumRefAndTitle(targetStep)
        : {
            title: String(
              stepData['tender_title'] ||
              stepData['icb_title'] ||
              stepData['gte_title'] ||
              stepData['techno_title'] ||
              stepData['pac_title'] ||
              stepData['lte_title'] ||
              stepData['ste_title'] ||
              stepData['pqb_title'] ||
              stepData['eoi_title'] ||
              stepData['title'] ||
              stepData['bid_title'] ||
              stepData['ref_title'] ||
              stepRec['tender_title'] ||
              stepRec['ref_title'] ||
              '',
            ).trim(),
            refNo: String(
              stepData['tender_enquiry_no'] ||
              stepData['tender_no'] ||
              stepData['icb_no'] ||
              stepData['gte_no'] ||
              stepData['techno_no'] ||
              stepData['ste_no'] ||
              stepData['lte_no'] ||
              stepData['pac_no'] ||
              stepData['eoi_no'] ||
              stepData['pqb_no'] ||
              stepData['against_ref_no'] ||
              stepRec['against_ref_no'] ||
              '',
            ).trim(),
          };
    const title = (
      extractedTitle ||
      (typeof this.effectiveProjectTitle === 'function' ? this.effectiveProjectTitle() : '') ||
      ''
    ).trim();

    // 3. Extract Closing Date & Time
    let rawClosing =
      stepData['closing_date_time'] ||
      stepData['pqb_closing_date_time'] ||
      stepData['bid_submission_due_date_time'] ||
      stepData['eoi_closing_date_time'] ||
      stepData['bid_submission_date'] ||
      stepRec['closing_date_time'] ||
      stepRec['pqb_closing_date_time'] ||
      stepRec['bid_submission_due_date_time'] ||
      stepRec['eoi_closing_date_time'] ||
      stepRec['bid_submission_date'];
    let closingStr = '';
    const getRowCorrVal = (srNo: number, headerPrefix: string): string => {
      if (!Array.isArray(stepData['items'])) return '';
      const r = (stepData['items'] as Array<Record<string, unknown>>).find((x) => Number(x['sr_no']) === srNo) || (stepData['items'] as Array<Record<string, unknown>>)[srNo - 1];
      if (!r) return '';
      const prefixRe = new RegExp(`^${headerPrefix}:?\\s*`, 'i');
      const corrVal = String(r['as_per_corrigendum'] || '').replace(prefixRe, '').trim();
      if (corrVal) return corrVal;
      return String(r['as_per_tender_doc'] || '').replace(prefixRe, '').trim();
    };

    if (rawClosing) {
      const dt = parseLocalDateTime(rawClosing as string | Date) || parseLocalDate(rawClosing as string | Date);
      const formattedD = dt ? formatDisplayDate(dt, 'dd-MM-yyyy') : '';
      const hasTime = rawClosing.toString().includes('T') || rawClosing.toString().includes(':');
      const timePart = dt && hasTime ? ` ${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}` : '';
      closingStr = formattedD ? `${formattedD}${timePart}` : String(rawClosing);
    } else {
      closingStr = getRowCorrVal(1, 'CLOSING DATE & TIME');
    }

    // 4. Extract Opening Date & Time
    let rawOpening =
      stepData['opening_date_time'] ||
      stepData['pqb_opening_date_time'] ||
      stepData['bid_opening_date_time'] ||
      stepData['eoi_opening_date_time'] ||
      stepRec['opening_date_time'] ||
      stepRec['pqb_opening_date_time'] ||
      stepRec['bid_opening_date_time'] ||
      stepRec['eoi_opening_date_time'];
    let openingStr = '';
    if (rawOpening) {
      const dt = parseLocalDateTime(rawOpening as string | Date) || parseLocalDate(rawOpening as string | Date);
      const formattedD = dt ? formatDisplayDate(dt, 'dd-MM-yyyy') : '';
      const hasTime = rawOpening.toString().includes('T') || rawOpening.toString().includes(':');
      const timePart = dt && hasTime ? ` ${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}` : '';
      openingStr = formattedD ? `${formattedD}${timePart}` : String(rawOpening);
    } else {
      openingStr = getRowCorrVal(2, 'OPENING DATE & TIME');
    }

    // 5. Extract Quantity / Table
    const rawItems = (
      stepData['corrigendum_quantity_items'] ||
      stepData['quantity_items'] ||
      stepData['items'] ||
      stepData['requirements'] ||
      stepData['table_items'] ||
      stepData['materials'] ||
      stepRec['corrigendum_quantity_items'] ||
      stepRec['quantity_items'] ||
      stepRec['items'] ||
      stepRec['requirements'] ||
      []
    ) as Array<Record<string, unknown>>;

    const mappedQuantityItems: CorrigendumQuantityItem[] = (Array.isArray(rawItems) ? rawItems : [])
      .filter((it) => it && typeof it === 'object' && (it['description'] || it['original_description'] || it['corrigendum_description'] || it['quantity'] !== undefined || it['original_quantity'] !== undefined || it['corrigendum_quantity'] !== undefined))
      .map((it, idx) => {
        const desc = String(it['corrigendum_description'] || it['original_description'] || it['description'] || `Item ${idx + 1}`).trim();
        const rawQty = it['corrigendum_quantity'] ?? it['original_quantity'] ?? it['quantity'];
        const qtyNum = rawQty !== undefined && rawQty !== null && rawQty !== '' && !isNaN(Number(rawQty)) ? Number(rawQty) : null;
        const unit = String(it['corrigendum_unit'] || it['original_unit'] || it['unit'] || '').trim();
        return {
          id: it['id'] ? `corr-item-${it['id']}` : `corr-item-${idx + 1}`,
          sr_no: idx + 1,
          original_description: desc,
          original_quantity: qtyNum,
          original_unit: unit,
          corrigendum_description: '',
          corrigendum_quantity: null,
          corrigendum_unit: '',
          is_new: false,
        };
      });

    if (mappedQuantityItems.length === 0 && Array.isArray(stepData['items'])) {
      const row3 = (stepData['items'] as Array<Record<string, unknown>>).find((r) => Number(r['sr_no']) === 3);
      if (row3 && typeof this.parseQuantityItemsFromRow === 'function') {
        const parsed = this.parseQuantityItemsFromRow(row3);
        parsed.forEach((p, idx) => {
          const desc = p.corrigendum_description || p.original_description;
          const qty = p.corrigendum_quantity !== null ? p.corrigendum_quantity : p.original_quantity;
          const unit = p.corrigendum_unit || p.original_unit;
          mappedQuantityItems.push({
            id: `corr-item-${idx + 1}`,
            sr_no: idx + 1,
            original_description: desc,
            original_quantity: qty,
            original_unit: unit,
            corrigendum_description: '',
            corrigendum_quantity: null,
            corrigendum_unit: '',
            is_new: false,
          });
        });
      }
    }

    const existingQItems =
      typeof this.corrigendumQuantityItems === 'function' ? this.corrigendumQuantityItems() : [];
    const nextQItems =
      preserveExistingEdits && existingQItems.length > 0
        ? this.mergeBaselineWithSavedCorrigendumItems(mappedQuantityItems, existingQItems)
        : mappedQuantityItems;

    if (!this.corrigendumQuantityItems || typeof this.corrigendumQuantityItems.set !== 'function') {
      (this as any).corrigendumQuantityItems = signal<CorrigendumQuantityItem[]>(nextQItems);
    } else {
      this.corrigendumQuantityItems.set(nextQItems);
    }

    let qtySummary = '';
    if (mappedQuantityItems.length > 0) {
      const lines = mappedQuantityItems.map((it, idx) => {
        const desc = it.original_description;
        const qty = it.original_quantity !== null && it.original_quantity !== undefined ? it.original_quantity : '';
        const unit = it.original_unit ? ` ${it.original_unit}` : '';
        return qty !== '' ? `${idx + 1}. ${desc} - Qty: ${qty}${unit}` : `${idx + 1}. ${desc}`;
      });
      qtySummary = ' ' + lines.join(', ');
    }

    // 6. Extract Payment Terms
    let payTerms = String(
      stepData['payment_terms'] ||
      stepRec['payment_terms'] ||
      '',
    ).trim();
    if (!payTerms) payTerms = getRowCorrVal(4, 'PAYMENT TERMS');

    // 7. Extract EMD
    const rawEmd =
      stepData['emd'] ??
      stepData['emd_amount'] ??
      stepData['earnest_money_deposit'] ??
      stepRec['emd'] ??
      stepRec['emd_amount'];
    let emdStr = '';
    if (rawEmd !== undefined && rawEmd !== null && rawEmd !== '') {
      const emdCurrency = extractStepCurrencyCode({ ...stepRec, ...stepData });
      const emdSym = emdCurrency ? getCurrencySymbol(emdCurrency) : '₹';
      const emdLocale = emdSym === '₹' ? 'en-IN' : 'en-US';
      const numEmd = Number(rawEmd);
      if (!isNaN(numEmd)) {
        emdStr = `${emdSym} ${numEmd.toLocaleString(emdLocale)}`;
      } else {
        const rawEmdStr = String(rawEmd).trim();
        const parsedEmd = parseCurrencyAmount(rawEmdStr, emdCurrency || 'INR');
        const parsedNum = Number(parsedEmd.amount);
        if (parsedEmd.amount && !isNaN(parsedNum)) {
          const parsedSym = getCurrencySymbol(parsedEmd.currency);
          const parsedLocale = parsedSym === '₹' ? 'en-IN' : 'en-US';
          emdStr = `${parsedSym} ${parsedNum.toLocaleString(parsedLocale)}`;
        } else {
          emdStr = rawEmdStr;
        }
      }
    }
    if (!emdStr) emdStr = getRowCorrVal(5, 'EMD');

    // 8. Extract Delivery Schedule
    const delScheduleRaw = String(stepData['delivery_schedule'] || stepRec['delivery_schedule'] || '').trim();
    const rawDelPeriod = String(stepData['delivery_period'] || stepRec['delivery_period'] || '').trim();
    const delPeriod = /^\d+$/.test(rawDelPeriod)
      ? `${rawDelPeriod} ${Number(rawDelPeriod) === 1 ? 'Week' : 'Weeks'}`
      : rawDelPeriod;
    const delTerms = String(stepData['delivery_terms'] || stepRec['delivery_terms'] || '').trim();
    let delSchedule = delScheduleRaw;
    if (!delSchedule) {
      if (delPeriod && delTerms) {
        delSchedule = `${delPeriod} (${delTerms})`;
      } else {
        delSchedule = delPeriod || delTerms;
      }
    }
    if (!delSchedule) delSchedule = getRowCorrVal(6, 'DELIVERY SCHEDULE');

    // 9. Extract Tender Fee
    const rawFee = stepData['tender_fee'] ?? stepRec['tender_fee'];
    let feeStr = '';
    if (rawFee !== undefined && rawFee !== null && rawFee !== '') {
      const numFee = Number(rawFee);
      feeStr = !isNaN(numFee) ? `₹ ${numFee.toLocaleString('en-IN')}` : String(rawFee);
    }
    if (!feeStr) feeStr = getRowCorrVal(7, 'TENDER FEE');

    // 10. Extract Technical Specification
    let techSpec = String(
      stepData['technical_specifications'] ||
      stepData['technical_specification'] ||
      stepData['specification'] ||
      stepData['specifications'] ||
      stepRec['technical_specifications'] ||
      stepRec['technical_specification'] ||
      '',
    ).trim();
    if (!techSpec) techSpec = getRowCorrVal(8, 'TECHNICAL SPECIFICATION');

    // Patch form header controls
    const fg = this.formGroup();
    if (fg) {
      const patchObj: Record<string, unknown> = {};
      if (title && fg.get('ref_title') && (!preserveExistingEdits || !fg.get('ref_title')?.value)) {
        patchObj['ref_title'] = title;
      }
      if (refNo && fg.get('against_ref_no') && (!preserveExistingEdits || !fg.get('against_ref_no')?.value)) {
        patchObj['against_ref_no'] = refNo;
      }
      if (Object.keys(patchObj).length > 0) {
        fg.patchValue(patchObj);
        if (!preserveExistingEdits) {
          fg.markAsDirty();
        }
      }
    }

    // Build the 8 template rows as shown in photo
    const templateSpecs = [
      {
        sr_no: 1,
        header: 'CLOSING DATE & TIME:',
        val: closingStr,
      },
      {
        sr_no: 2,
        header: 'OPENING DATE & TIME:',
        val: openingStr,
      },
      {
        sr_no: 3,
        header: 'QUANTITY: (TABLE)',
        val: qtySummary,
      },
      {
        sr_no: 4,
        header: 'PAYMENT TERMS:',
        val: payTerms,
      },
      {
        sr_no: 5,
        header: 'EMD:',
        val: emdStr,
      },
      {
        sr_no: 6,
        header: 'DELIVERY SCHEDULE:',
        val: delSchedule,
      },
      {
        sr_no: 7,
        header: 'TENDER FEE',
        val: feeStr,
      },
      {
        sr_no: 8,
        header: 'TECHNICAL SPECIFICATION:',
        val: techSpec,
      },
    ];

    const def = typeof this.resolvedDef === 'function' ? this.resolvedDef() : null;
    if (!def || !def.tableConfig) return;

    const existingRows = (this.tableFormArray().value || []) as Array<Record<string, unknown>>;
    const rowsArray = new FormArray<FormGroup>([]);

    for (const spec of templateSpecs) {
      const existingMatch = existingRows.find((r) => Number(r['sr_no']) === spec.sr_no) || existingRows[spec.sr_no - 1];

      if (spec.sr_no === 3) {
        const docData = spec.val ? `${spec.header} ${spec.val}`.trim() : spec.header;
        let corrData = spec.header;
        if (existingMatch && existingMatch['as_per_corrigendum']) {
          const existingVal = String(existingMatch['as_per_corrigendum']).trim();
          if (existingVal && existingVal !== spec.header) {
            corrData = existingVal;
          }
        }
        rowsArray.push(
          this.createTableRowGroup(def, {
            sr_no: spec.sr_no,
            as_per_tender_doc: docData,
            as_per_corrigendum: corrData,
          }),
        );
        continue;
      }

      // AS PER EOI/PQB/TENDER DOCUMENT column data (value only, without field title prefix)
      const docData = (spec.val || '').trim();

      // AS PER CORRIGENDUM column data (preserve user edits without field title prefix, or leave empty)
      const corrData = existingMatch
        ? this.stripCorrigendumHeaderPrefix(spec.sr_no, existingMatch['as_per_corrigendum'])
        : '';

      rowsArray.push(
        this.createTableRowGroup(def, {
          sr_no: spec.sr_no,
          as_per_tender_doc: docData,
          as_per_corrigendum: corrData,
        }),
      );
    }

    // If there were any extra rows beyond 8 added by user, preserve them
    if (existingRows.length > 8) {
      for (let i = 8; i < existingRows.length; i++) {
        rowsArray.push(this.createTableRowGroup(def, existingRows[i]));
      }
    }

    this.linkedTenderStep?.set?.(targetStep);
    if (typeof this.tableFormArray?.set === 'function') {
      this.tableFormArray.set(rowsArray);
    }
    this.tableVersion?.update?.((v) => v + 1);
    this.formVersion?.update?.((v) => v + 1);
    this.cdr?.markForCheck?.();
    this.syncCorrigendumQuantityToTableFormArray();
    this.syncCorrigendumDateControlsFromTable?.();

    if (showNotification) {
      const resolvedCode = resolveStepFormCode(targetStep);
      const defName = resolvedCode ? getFormDefinition(resolvedCode)?.name : null;
      const stepName = (targetStep.step_name && !targetStep.step_name.toLowerCase().includes('previous tender') && !targetStep.step_name.toLowerCase().includes('preceding tender'))
        ? targetStep.step_name
        : (defName || 'National Pre-Qualification Bid (PQB)');
      this.messageService.add({
        severity: 'success',
        summary: 'Tender Data Loaded',
        detail: `Imported specifications and line items from latest ${stepName}.`,
      });
    }
  }

  private extractCorrigendumSequenceNumber(stepOrRecord: unknown): number {
    if (!stepOrRecord || typeof stepOrRecord !== 'object') return 0;
    const rec = stepOrRecord as Record<string, unknown>;
    let data: Record<string, unknown> = {};
    if (typeof rec['data'] === 'string') {
      try {
        data = JSON.parse(rec['data']);
      } catch {
        data = {};
      }
    } else if (rec['data'] && typeof rec['data'] === 'object') {
      data = rec['data'] as Record<string, unknown>;
    }
    const rawNo = rec['corrigendum_no'] ?? data['corrigendum_no'];
    if (rawNo === undefined || rawNo === null || rawNo === '') return 0;
    const trimmed = String(rawNo).trim();
    if (/^\d+$/.test(trimmed)) return Number(trimmed);
    const trailingDigits = trimmed.match(/(\d+)\s*$/);
    return trailingDigits ? Number(trailingDigits[1]) : 0;
  }

  private computeNextCorrigendumNumber(
    inMemorySteps: ReadonlyArray<ProjectStep> = [],
    backendEntries: ReadonlyArray<unknown> = [],
  ): string {
    const isCorr = (s: ProjectStep) =>
      typeof this.isCorrigendumStep === 'function'
        ? this.isCorrigendumStep(s)
        : s.form_code === 'FORM_03_CORRIGENDUM' ||
          Boolean(s.step_name && s.step_name.toLowerCase().includes('corrigendum'));

    const inMemoryCorrs = (inMemorySteps || []).filter(isCorr);
    const allSources: unknown[] = [...inMemoryCorrs, ...(backendEntries || [])];
    const maxNumber = allSources.reduce<number>(
      (max, item) => Math.max(max, this.extractCorrigendumSequenceNumber(item)),
      0,
    );
    const minCount = Math.max(inMemoryCorrs.length, (backendEntries || []).length);
    return String(Math.max(maxNumber, minCount) + 1);
  }

  private applyNextCorrigendumNumber(
    inMemorySteps: ReadonlyArray<ProjectStep> = [],
    backendEntries: ReadonlyArray<unknown> = [],
  ): void {
    const fg = typeof this.formGroup === 'function' ? this.formGroup() : this.formGroup;
    const ctrl = fg?.get?.('corrigendum_no');
    if (!ctrl || ctrl.dirty) return;

    const nextNo = this.computeNextCorrigendumNumber(inMemorySteps, backendEntries);
    if (String(ctrl.value ?? '') !== nextNo) {
      ctrl.setValue(nextNo, { emitEvent: false });
      this.formVersion?.update?.((v) => v + 1);
      this.cdr?.markForCheck?.();
    }
  }

  private resolveNextCorrigendumNumber(pId: number): void {
    const inMemory = typeof this.existingSteps === 'function' ? this.existingSteps() : this.existingSteps;
    const safeInMemory = Array.isArray(inMemory) ? inMemory : [];
    this.applyNextCorrigendumNumber(safeInMemory);

    if (!pId || !this.formApiService) return;
    const corrDef = getFormDefinition('FORM_03_CORRIGENDUM');
    const entries$ =
      corrDef && typeof this.formApiService.getEntries === 'function'
        ? this.formApiService.getEntries(corrDef, pId).pipe(
            timeout({ each: 3000, with: () => of([] as ProjectStep[]) }),
            catchError(() => of([] as ProjectStep[])),
          )
        : of([] as ProjectStep[]);

    entries$.subscribe({
      next: (entries) => {
        if (Array.isArray(entries) && entries.length > 0) {
          this.applyNextCorrigendumNumber(safeInMemory, entries);
          return;
        }
        if (typeof this.formApiService?.getLatestCorrigendum === 'function') {
          this.formApiService
            .getLatestCorrigendum(pId)
            .pipe(catchError(() => of(null)))
            .subscribe({
              next: (latest) => {
                if (latest) {
                  this.applyNextCorrigendumNumber(safeInMemory, [latest]);
                }
              },
            });
        }
      },
    });
  }

  private resolveLinkedTenderStepForCorrigendum(hydrateBaseline = false): void {
    if (this.isResolvingCorrigendum) return;
    const pId = typeof this.projectId === 'function' ? this.projectId() : (this.projectId as unknown as number);
    if (!pId) return;

    const inMemory = typeof this.existingSteps === 'function' ? this.existingSteps() : this.existingSteps;
    const currentStep = typeof this.step === 'function' ? this.step() : null;
    const candidateInMemory = (inMemory && inMemory.length > 0)
      ? this.findPrecedingTenderStep(inMemory, currentStep)
      : undefined;

    if (candidateInMemory) {
      this.linkedTenderStep.set(candidateInMemory);
      if (hydrateBaseline && this.hasTenderData(candidateInMemory)) {
        this.applyPreviousStepToCorrigendum(candidateInMemory, false, true);
      } else {
        this.cdr.markForCheck();
      }
      return;
    }

    if (!this.projectStepService) return;

    this.isResolvingCorrigendum = true;
    this.projectStepService.getSteps(pId).pipe(
      catchError(() => of([] as ProjectStep[])),
      finalize(() => {
        this.isResolvingCorrigendum = false;
      }),
    ).subscribe({
      next: (allSteps) => {
        const candidate = this.findPrecedingTenderStep(allSteps || [], currentStep);
        if (candidate) {
          this.linkedTenderStep.set(candidate);
          if (hydrateBaseline && this.hasTenderData(candidate)) {
            this.applyPreviousStepToCorrigendum(candidate, false, true);
          } else {
            this.cdr.markForCheck();
          }
        }
      },
    });
  }

  private matchAndSetLinkedTenderStep(allSteps: ProjectStep[]): void {
    const currentStep = typeof this.step === 'function' ? this.step() : null;
    const targetStep = this.findPrecedingTenderStep(allSteps || [], currentStep);
    if (targetStep) {
      this.linkedTenderStep.set(targetStep);
      this.cdr.markForCheck();
    }
  }

  syncCorrigendumQuantityToTableFormArray(): void {
    const tableArr = typeof this.tableFormArray === 'function' ? this.tableFormArray() : null;
    if (!tableArr) return;
    const row = tableArr.controls.find((r) => Number(r.get('sr_no')?.value) === 3) || tableArr.at(2);
    if (!row) return;

    const items = (typeof this.corrigendumQuantityItems === 'function' ? this.corrigendumQuantityItems() : []) || [];
    if (items.length === 0 && row.get('as_per_tender_doc')?.value && row.get('as_per_tender_doc')?.value !== 'QUANTITY: (TABLE)') {
      return;
    }

    const origLines = items
      .filter((it) => !it.is_new)
      .map((it, idx) => {
        const q = it.original_quantity !== null && it.original_quantity !== undefined ? it.original_quantity : '';
        const u = it.original_unit ? ` ${it.original_unit}` : '';
        return q !== '' ? `${idx + 1}. ${it.original_description} - Qty: ${q}${u}` : `${idx + 1}. ${it.original_description}`;
      });
    const docData = origLines.length > 0 ? `QUANTITY: (TABLE) ${origLines.join(', ')}` : 'QUANTITY: (TABLE)';

    const modifiedItems = items.filter((it) => this.isCorrigendumItemModified(it));
    const corrLines = modifiedItems.map((it, idx) => {
      const q = it.corrigendum_quantity !== null && it.corrigendum_quantity !== undefined ? it.corrigendum_quantity : '';
      const u = it.corrigendum_unit ? ` ${it.corrigendum_unit}` : '';
      return q !== '' ? `${idx + 1}. ${it.corrigendum_description} - Qty: ${q}${u} [MODIFIED]` : `${idx + 1}. ${it.corrigendum_description} [MODIFIED]`;
    });
    const corrData = corrLines.length > 0 ? `QUANTITY: (TABLE) ${corrLines.join(', ')}` : 'QUANTITY: (TABLE)';

    row.get('as_per_tender_doc')?.setValue(docData, { emitEvent: false });
    row.get('as_per_corrigendum')?.setValue(corrData, { emitEvent: false });
    this.tableVersion?.update?.((v) => v + 1);
  }

  updateCorrigendumItem(index: number, patch: Partial<CorrigendumQuantityItem>): void {
    if (typeof this.corrigendumQuantityItems?.update !== 'function' && typeof this.corrigendumQuantityItems?.set !== 'function') return;
    const items = [...(typeof this.corrigendumQuantityItems === 'function' ? this.corrigendumQuantityItems() : [])];
    if (items[index]) {
      items[index] = { ...items[index], ...patch };
      this.corrigendumQuantityItems.set(items);
      this.syncCorrigendumQuantityToTableFormArray();
      this.formGroup()?.markAsDirty();
    }
  }

  reflectTenderToCorrigendum(): void {
    const arr = this.tableFormArray();
    if (arr) {
      for (let i = 0; i < arr.controls.length; i++) {
        const ctrl = arr.controls[i];
        if (ctrl.get('sr_no')?.value === 3 || i === 2) continue;
        const tenderVal = ctrl.get('as_per_tender_doc')?.value;
        if (tenderVal !== undefined && tenderVal !== null && String(tenderVal).trim() !== '') {
          ctrl.get('as_per_corrigendum')?.setValue(tenderVal);
        }
      }
    }

    if (typeof this.corrigendumQuantityItems === 'function' && typeof this.corrigendumQuantityItems.set === 'function') {
      const items = this.corrigendumQuantityItems().map((item) => {
        if (item.original_description && item.original_description !== '—') {
          return {
            ...item,
            corrigendum_description: item.original_description,
            corrigendum_quantity: item.original_quantity,
            corrigendum_unit: item.original_unit || item.corrigendum_unit,
          };
        }
        return item;
      });
      this.corrigendumQuantityItems.set(items);
      this.syncCorrigendumQuantityToTableFormArray();
    }

    this.formGroup()?.markAsDirty();
  }

  copyOriginalItemToCorrigendum(index: number): void {
    if (typeof this.corrigendumQuantityItems !== 'function' || typeof this.corrigendumQuantityItems.set !== 'function') return;
    const items = [...this.corrigendumQuantityItems()];
    const target = items[index];
    if (!target || target.is_new || !target.original_description || target.original_description === '—') return;
    items[index] = {
      ...target,
      corrigendum_description: target.original_description,
      corrigendum_quantity: target.original_quantity,
      corrigendum_unit: target.original_unit || target.corrigendum_unit,
    };
    this.corrigendumQuantityItems.set(items);
    this.syncCorrigendumQuantityToTableFormArray();
    this.formGroup()?.markAsDirty();
  }

  addCorrigendumItem(): void {
    if (typeof this.corrigendumQuantityItems?.update !== 'function' && typeof this.corrigendumQuantityItems?.set !== 'function') return;
    const items = [...(typeof this.corrigendumQuantityItems === 'function' ? this.corrigendumQuantityItems() : [])];
    const nextSr = items.length + 1;
    items.push({
      id: `new-corr-${Date.now()}-${nextSr}`,
      sr_no: nextSr,
      original_description: '—',
      original_quantity: null,
      original_unit: '',
      corrigendum_description: '',
      corrigendum_quantity: 1,
      corrigendum_unit: 'Nos',
      is_new: true,
    });
    this.corrigendumQuantityItems.set(items);
    this.syncCorrigendumQuantityToTableFormArray();
    this.formGroup()?.markAsDirty();
  }

  removeCorrigendumItem(index: number): void {
    if (typeof this.corrigendumQuantityItems?.update !== 'function' && typeof this.corrigendumQuantityItems?.set !== 'function') return;
    const items = (typeof this.corrigendumQuantityItems === 'function' ? this.corrigendumQuantityItems() : []).filter((_, i) => i !== index);
    const reindexed = items.map((it, idx) => ({ ...it, sr_no: idx + 1 }));
    this.corrigendumQuantityItems.set(reindexed);
    this.syncCorrigendumQuantityToTableFormArray();
    this.formGroup()?.markAsDirty();
  }

  resetCorrigendumItem(index: number): void {
    if (typeof this.corrigendumQuantityItems?.update !== 'function' && typeof this.corrigendumQuantityItems?.set !== 'function') return;
    const items = [...(typeof this.corrigendumQuantityItems === 'function' ? this.corrigendumQuantityItems() : [])];
    const target = items[index];
    if (!target) return;
    if (target.is_new) {
      this.removeCorrigendumItem(index);
      return;
    }
    items[index] = {
      ...target,
      corrigendum_description: target.original_description,
      corrigendum_quantity: target.original_quantity,
      corrigendum_unit: target.original_unit,
    };
    this.corrigendumQuantityItems.set(items);
    this.syncCorrigendumQuantityToTableFormArray();
    this.formGroup()?.markAsDirty();
  }

  resetAllCorrigendumItems(): void {
    if (typeof this.corrigendumQuantityItems?.update !== 'function' && typeof this.corrigendumQuantityItems?.set !== 'function') return;
    const rawList = typeof this.corrigendumQuantityItems === 'function' ? this.corrigendumQuantityItems() : [];
    const resetList = rawList
      .filter((it) => !it.is_new)
      .map((it) => ({
        ...it,
        corrigendum_description: it.original_description,
        corrigendum_quantity: it.original_quantity,
        corrigendum_unit: it.original_unit,
      }));
    this.corrigendumQuantityItems.set(resetList);
    this.syncCorrigendumQuantityToTableFormArray();
    this.formGroup()?.markAsDirty();
  }

  isCorrigendumItemModified(item: CorrigendumQuantityItem): boolean {
    if (item.is_new) return true;
    const corrDesc = (item.corrigendum_description || '').trim();
    const corrQty =
      item.corrigendum_quantity !== null && item.corrigendum_quantity !== undefined
        ? Number(item.corrigendum_quantity)
        : null;
    const corrUnit = (item.corrigendum_unit || '').trim().toLowerCase();

    // Baseline items with no corrigendum overrides entered are unchanged.
    if (!corrDesc && corrQty === null && !corrUnit) {
      return false;
    }

    const origDesc = (item.original_description || '').trim();
    const origQty =
      item.original_quantity !== null && item.original_quantity !== undefined
        ? Number(item.original_quantity)
        : null;
    const origUnit = (item.original_unit || '').trim().toLowerCase();

    const descModified = corrDesc !== '' && corrDesc !== origDesc;
    const qtyModified = corrQty !== null && corrQty !== origQty;
    const unitModified = corrUnit !== '' && corrUnit !== origUnit;
    return descModified || qtyModified || unitModified;
  }

  getCorrigendumItemChangeLabel(item: CorrigendumQuantityItem): string {
    if (item.is_new) return 'New Item';
    const origDesc = (item.original_description || '').trim();
    const corrDesc = (item.corrigendum_description || '').trim();
    const descChanged = corrDesc !== '' && origDesc !== corrDesc;
    const origQty = item.original_quantity !== null && item.original_quantity !== undefined ? Number(item.original_quantity) : null;
    const corrQty = item.corrigendum_quantity !== null && item.corrigendum_quantity !== undefined ? Number(item.corrigendum_quantity) : null;
    const qtyChanged = corrQty !== null && origQty !== corrQty;
    const origUnit = (item.original_unit || '').trim().toLowerCase();
    const corrUnit = (item.corrigendum_unit || '').trim().toLowerCase();
    const unitChanged = corrUnit !== '' && origUnit !== corrUnit;

    if (descChanged && qtyChanged) {
      return `Qty: ${origQty ?? 0} → ${corrQty ?? 0} & Desc Changed`;
    }
    if (qtyChanged) {
      return `Qty: ${origQty ?? 0} → ${corrQty ?? 0}`;
    }
    if (descChanged) {
      return 'Description Changed';
    }
    if (unitChanged) {
      return 'Unit Changed';
    }
    return 'Unchanged';
  }

  private isCorrigendumRowDataModified(row: Record<string, unknown>, fallbackIdx?: number): boolean {
    const srNo = Number(row['sr_no'] ?? (fallbackIdx !== undefined ? fallbackIdx + 1 : 0));
    if (srNo === 3 || fallbackIdx === 2) {
      return this.corrigendumQuantityItems().some((it) => this.isCorrigendumItemModified(it));
    }
    const docVal = String(row['as_per_tender_doc'] || '').trim();
    const corrVal = String(row['as_per_corrigendum'] || '').trim();
    if (!corrVal) return false;

    const normalizedCorr = corrVal.replace(/:+$/, '').trim().toLowerCase();
    const isBareHeader = CORRIGENDUM_DEFAULT_PARAMETERS.some(
      (p) => p.header.replace(/:+$/, '').trim().toLowerCase() === normalizedCorr,
    );
    if (isBareHeader) return false;

    return corrVal !== docVal;
  }

  /**
   * Builds the clean Corrigendum save payload containing ONLY Corrigendum data:
   * - `fields`: only modified/entered specification values (closing_date_time, opening_date_time,
   *   payment_terms, emd, delivery_schedule, tender_fee, technical_specifications) without tender baseline text.
   * - `items`: only updated/added material rows formatted strictly as `{ sr_no, description, unit, quantity }`.
   */
  private buildCorrigendumPayload(tableRows: Array<Record<string, unknown>>): {
    items: Array<{ sr_no: number; description: string; unit: string; quantity: number | null }>;
    fields: Record<string, unknown>;
  } {
    const fields: Record<string, unknown> = {};

    for (const spec of CORRIGENDUM_SPEC_FIELD_MAP) {
      const bySr = tableRows.find((r) => Number(r['sr_no']) === spec.sr_no);
      const byIdx = tableRows[spec.sr_no - 1];
      const row =
        bySr ?? (byIdx && (byIdx['sr_no'] === undefined || byIdx['sr_no'] === null) ? byIdx : undefined);
      if (!row || !this.isCorrigendumRowDataModified(row, spec.sr_no - 1)) continue;

      if (spec.isDateTime) {
        const ctrl =
          spec.sr_no === 2 ? this.corrigendumOpeningDateControl : this.corrigendumClosingDateControl;
        const dt =
          toValidDate(ctrl?.value) ??
          this.parseCorrigendumDateRowValue(spec.sr_no, row['as_per_corrigendum']);
        const formattedDt = dt ? formatLocalDateTime(dt) : undefined;
        if (formattedDt) {
          fields[spec.fieldKey] = formattedDt;
        }
      } else {
        const rawCorr = String(row['as_per_corrigendum'] ?? '').trim();
        const cleanedVal = rawCorr.replace(spec.prefixRegex, '').trim();
        if (cleanedVal) {
          fields[spec.fieldKey] = cleanedVal;
        }
      }
    }

    const allQtyItems =
      typeof this.corrigendumQuantityItems === 'function' ? this.corrigendumQuantityItems() : [];
    const items = allQtyItems
      .filter((it) => this.isCorrigendumItemModified(it))
      .map((it, idx) => ({
        sr_no: idx + 1,
        description: (it.corrigendum_description || it.original_description || '').trim(),
        unit: (it.corrigendum_unit || it.original_unit || '').trim(),
        quantity:
          it.corrigendum_quantity !== null && it.corrigendum_quantity !== undefined
            ? it.corrigendum_quantity
            : it.original_quantity,
      }));

    return { items, fields };
  }

  private stripCorrigendumHeaderPrefix(srNo: number, rawValue: unknown): string {
    if (rawValue === undefined || rawValue === null) return '';
    const trimmed = String(rawValue).trim();
    if (!trimmed) return '';
    const spec = CORRIGENDUM_SPEC_FIELD_MAP.find((s) => s.sr_no === srNo);
    if (spec) {
      return trimmed.replace(spec.prefixRegex, '').trim();
    }
    const param = CORRIGENDUM_DEFAULT_PARAMETERS.find((p) => p.sr_no === srNo);
    if (param && trimmed.toUpperCase() === param.header.toUpperCase()) {
      return '';
    }
    return trimmed;
  }

  private mergeCorrigendumSavedRows(
    savedRows: Array<Record<string, unknown>>,
    savedData: Record<string, unknown> = {},
  ): Array<Record<string, unknown>> {
    const hasLegacyComparisonRows = savedRows.some(
      (r) => 'as_per_tender_doc' in r || 'as_per_corrigendum' in r,
    );

    if (hasLegacyComparisonRows) {
      const bySr = new Map<number, Record<string, unknown>>();
      const extras: Array<Record<string, unknown>> = [];

      for (const row of savedRows) {
        const sr = Number(row['sr_no']);
        if (sr >= 1 && sr <= CORRIGENDUM_DEFAULT_PARAMETERS.length && !bySr.has(sr)) {
          bySr.set(sr, row);
        } else {
          extras.push(row);
        }
      }

      const merged = CORRIGENDUM_DEFAULT_PARAMETERS.map((param) => {
        const saved = bySr.get(param.sr_no);
        if (param.sr_no === 3) {
          return {
            ...(saved || {}),
            sr_no: param.sr_no,
            as_per_tender_doc: saved?.['as_per_tender_doc'] || param.header,
            as_per_corrigendum: saved?.['as_per_corrigendum'] || param.header,
          };
        }
        return {
          ...(saved || {}),
          sr_no: param.sr_no,
          as_per_tender_doc: this.stripCorrigendumHeaderPrefix(
            param.sr_no,
            saved?.['as_per_tender_doc'],
          ),
          as_per_corrigendum: this.stripCorrigendumHeaderPrefix(
            param.sr_no,
            saved?.['as_per_corrigendum'],
          ),
        };
      });

      return [...merged, ...extras];
    }

    const specBySr = new Map(CORRIGENDUM_SPEC_FIELD_MAP.map((s) => [s.sr_no, s]));
    return CORRIGENDUM_DEFAULT_PARAMETERS.map((param) => {
      if (param.sr_no === 3) {
        return {
          sr_no: param.sr_no,
          as_per_tender_doc: param.header,
          as_per_corrigendum: param.header,
        };
      }

      const spec = specBySr.get(param.sr_no);
      let corrText = '';
      if (spec) {
        const rawVal = [spec.fieldKey, ...(spec.altKeys ?? [])]
          .map((k) => savedData[k])
          .find((v) => v !== undefined && v !== null && String(v).trim() !== '');

        if (rawVal !== undefined && rawVal !== null && String(rawVal).trim() !== '') {
          if (spec.isDateTime) {
            const dt = parseLocalDateTime(rawVal as string | Date);
            if (dt) {
              const datePart = formatDisplayDate(dt, 'dd-MM-yyyy');
              const hh = String(dt.getHours()).padStart(2, '0');
              const mm = String(dt.getMinutes()).padStart(2, '0');
              corrText = `${datePart} ${hh}:${mm}`;
            } else {
              corrText = String(rawVal).trim();
            }
          } else {
            corrText = String(rawVal).trim();
          }
        }
      }

      return {
        sr_no: param.sr_no,
        as_per_tender_doc: '',
        as_per_corrigendum: corrText,
      };
    });
  }

  private mergeBaselineWithSavedCorrigendumItems(
    baselineItems: CorrigendumQuantityItem[],
    savedItems: CorrigendumQuantityItem[],
  ): CorrigendumQuantityItem[] {
    if (baselineItems.length === 0) {
      return savedItems.map((it, idx) => ({ ...it, sr_no: idx + 1 }));
    }

    const result: CorrigendumQuantityItem[] = baselineItems.map((b) => ({ ...b }));
    const usedSaved = new Set<number>();

    savedItems.forEach((saved, sIdx) => {
      if (saved.is_new) return;
      const origForMatch =
        saved.original_description && saved.original_description !== '—'
          ? saved.original_description
          : '';
      const matchKey = (origForMatch || saved.corrigendum_description)
        .trim()
        .toLowerCase();
      if (!matchKey || matchKey === '—') return;

      const baseIdx = result.findIndex(
        (b) => b.original_description.trim().toLowerCase() === matchKey,
      );
      if (baseIdx >= 0) {
        usedSaved.add(sIdx);
        result[baseIdx] = {
          ...result[baseIdx],
          corrigendum_description: saved.corrigendum_description,
          corrigendum_quantity: saved.corrigendum_quantity,
          corrigendum_unit: saved.corrigendum_unit,
          is_new: false,
        };
      }
    });

    savedItems.forEach((saved, sIdx) => {
      if (usedSaved.has(sIdx)) return;
      result.push({
        ...saved,
        sr_no: result.length + 1,
        original_description: saved.original_description || '—',
        is_new: true,
      });
    });

    return result.map((it, idx) => ({ ...it, sr_no: idx + 1 }));
  }

  private hydrateCorrigendumQuantityItemsForEdit(
    rawSavedQItems: Array<Record<string, unknown>> | undefined,
    row3?: Record<string, unknown>,
  ): CorrigendumQuantityItem[] {
    const baselineParsed = row3
      ? this.parseQuantityItemsFromRow({ as_per_tender_doc: row3['as_per_tender_doc'] ?? '' })
      : [];

    if (!Array.isArray(rawSavedQItems) || rawSavedQItems.length === 0) {
      return row3 ? this.parseQuantityItemsFromRow(row3) : [];
    }

    const normalizedSaved: CorrigendumQuantityItem[] = rawSavedQItems.map((raw, idx) => {
      const origDesc = String(raw['original_description'] ?? '').trim();
      const corrDesc = String(raw['corrigendum_description'] ?? raw['description'] ?? origDesc).trim();
      const rawOrigQty = raw['original_quantity'];
      const origQty =
        rawOrigQty !== null && rawOrigQty !== undefined && rawOrigQty !== '' && !isNaN(Number(rawOrigQty))
          ? Number(rawOrigQty)
          : null;
      const rawCorrQty = raw['corrigendum_quantity'] ?? raw['quantity'] ?? rawOrigQty;
      const corrQty =
        rawCorrQty !== null && rawCorrQty !== undefined && rawCorrQty !== '' && !isNaN(Number(rawCorrQty))
          ? Number(rawCorrQty)
          : null;
      const origUnit = String(raw['original_unit'] ?? '').trim();
      const corrUnit = String(raw['corrigendum_unit'] ?? raw['unit'] ?? origUnit).trim();
      const hasExplicitOrig =
        Boolean(origDesc) || origQty !== null || Boolean(origUnit);
      const explicitIsNew = raw['is_new'] === true;

      return {
        id: raw['id'] ? String(raw['id']) : `saved-corr-${idx + 1}`,
        sr_no: Number(raw['sr_no']) || idx + 1,
        original_description: origDesc || (explicitIsNew ? '—' : ''),
        original_quantity: origQty,
        original_unit: origUnit,
        corrigendum_description: corrDesc,
        corrigendum_quantity: corrQty,
        corrigendum_unit: corrUnit,
        is_new: explicitIsNew || (hasExplicitOrig && (origDesc === '' || origDesc === '—') && origQty === null && origUnit === ''),
      };
    });

    if (baselineParsed.length === 0) {
      return normalizedSaved.map((it) => ({
        ...it,
        original_description: it.original_description || '—',
      }));
    }

    return this.mergeBaselineWithSavedCorrigendumItems(baselineParsed, normalizedSaved);
  }

  isCorrigendumRowModified(rowIdx: number): boolean {
    const tableArr = typeof this.tableFormArray === 'function' ? this.tableFormArray() : null;
    if (!tableArr) return false;
    const row = tableArr.at(rowIdx);
    if (!row) return false;
    return this.isCorrigendumRowDataModified(
      {
        sr_no: row.get('sr_no')?.value,
        as_per_tender_doc: row.get('as_per_tender_doc')?.value,
        as_per_corrigendum: row.get('as_per_corrigendum')?.value,
      },
      rowIdx,
    );
  }

  copyOriginalToCorrigendum(rowIdx: number): void {
    const tableArr = typeof this.tableFormArray === 'function' ? this.tableFormArray() : null;
    if (!tableArr) return;
    const row = tableArr.at(rowIdx);
    if (!row) return;
    const srNo = Number(row.get('sr_no')?.value);
    if (srNo === 3 || rowIdx === 2) {
      this.resetAllCorrigendumItems();
      return;
    }
    const docVal = row.get('as_per_tender_doc')?.value || '';
    row.get('as_per_corrigendum')?.setValue(docVal);
    row.get('as_per_corrigendum')?.markAsDirty();
    this.syncCorrigendumDateControlsFromTable?.();
    this.tableVersion?.update?.((v) => v + 1);
  }

  onCorrigendumRowChange(rowIdx: number): void {
    this.tableVersion?.update?.((v) => v + 1);
  }

  private getCorrigendumDateRowSrNo(rIdx: number, rowGroup?: FormGroup): number {
    const rawSr = rowGroup?.get('sr_no')?.value;
    if (rawSr !== undefined && rawSr !== null && rawSr !== '') {
      return Number(rawSr);
    }
    const tableArr = typeof this.tableFormArray === 'function' ? this.tableFormArray() : null;
    const row = tableArr?.at(rIdx);
    const rowSr = row?.get('sr_no')?.value;
    return rowSr !== undefined && rowSr !== null && rowSr !== '' ? Number(rowSr) : rIdx + 1;
  }

  /** Returns true for Corrigendum rows representing Closing or Opening Date & Time. */
  isCorrigendumDateTimeRow(rIdx: number, rowGroup?: FormGroup): boolean {
    const srNo = this.getCorrigendumDateRowSrNo(rIdx, rowGroup);
    return srNo === 1 || srNo === 2;
  }

  /** Returns true when the row is the Corrigendum Opening Date & Time row (sr_no === 2). */
  isCorrigendumOpeningDateRow(rIdx: number, rowGroup?: FormGroup): boolean {
    return this.getCorrigendumDateRowSrNo(rIdx, rowGroup) === 2;
  }

  /** Returns the reactive Date FormControl bound to the Corrigendum Closing or Opening Date & Time picker. */
  getCorrigendumDateControl(rIdx: number, rowGroup?: FormGroup): FormControl<Date | null> {
    const srNo = this.getCorrigendumDateRowSrNo(rIdx, rowGroup);
    return srNo === 2 ? this.corrigendumOpeningDateControl : this.corrigendumClosingDateControl;
  }

  /** Returns the minimum selectable date for the Corrigendum Opening Date & Time picker when Closing Date & Time is set. */
  getCorrigendumRowMinDate(rIdx: number, rowGroup?: FormGroup): Date | null {
    if (this.getCorrigendumDateRowSrNo(rIdx, rowGroup) !== 2) return null;
    this.tableVersion?.();
    return toValidDate(this.corrigendumClosingDateControl?.value);
  }

  /** Returns true when both Corrigendum Closing and Opening Date & Time are set and Opening is earlier than Closing. */
  isCorrigendumOpeningBeforeClosing(): boolean {
    const isCorr = typeof this.isCorrigendum === 'function' ? this.isCorrigendum() : false;
    if (!isCorr) return false;
    this.tableVersion?.();
    const closing = toValidDate(this.corrigendumClosingDateControl?.value);
    const opening = toValidDate(this.corrigendumOpeningDateControl?.value);
    if (!closing || !opening) return false;
    return isDateBefore(opening, closing, true, true);
  }

  private formatCorrigendumDateRowValue(srNo: number, value: Date | null): string {
    const spec = CORRIGENDUM_DATE_ROW_SPECS[srNo];
    if (!spec) return '';
    const validDate = toValidDate(value);
    if (!validDate) return '';
    const datePart = formatDisplayDate(validDate, 'dd-MM-yyyy');
    const hh = String(validDate.getHours()).padStart(2, '0');
    const mm = String(validDate.getMinutes()).padStart(2, '0');
    return `${datePart} ${hh}:${mm}`;
  }

  private parseCorrigendumDateRowValue(srNo: number, rawValue: unknown): Date | null {
    const spec = CORRIGENDUM_DATE_ROW_SPECS[srNo];
    if (!spec || typeof rawValue !== 'string') return null;
    const stripped = rawValue.replace(spec.prefixRegex, '').trim();
    if (!stripped) return null;
    return parseLocalDateTime(stripped);
  }

  /** Syncs a selected Date & Time value from the picker back into the table row's `as_per_corrigendum` control. */
  onCorrigendumDateControlChange(srNo: number, value: Date | null): void {
    const tableArr = typeof this.tableFormArray === 'function' ? this.tableFormArray() : null;
    if (!tableArr) return;
    const row =
      tableArr.controls.find((r) => Number(r.get('sr_no')?.value) === srNo) || tableArr.at(srNo - 1);
    if (!row) return;

    const formatted = this.formatCorrigendumDateRowValue(srNo, value);
    row.get('as_per_corrigendum')?.setValue(formatted);
    row.get('as_per_corrigendum')?.markAsDirty();
    this.formGroup?.()?.markAsDirty?.();
    this.tableVersion?.update?.((v) => v + 1);
    this.cdr?.markForCheck?.();
  }

  /** Populates the Corrigendum Closing/Opening Date & Time controls from the current table rows without re-emitting change events. */
  syncCorrigendumDateControlsFromTable(): void {
    const tableArr = typeof this.tableFormArray === 'function' ? this.tableFormArray() : null;
    for (const srNo of [1, 2]) {
      const ctrl = srNo === 2 ? this.corrigendumOpeningDateControl : this.corrigendumClosingDateControl;
      if (!ctrl || typeof ctrl.setValue !== 'function') continue;

      const row =
        tableArr?.controls.find((r) => Number(r.get('sr_no')?.value) === srNo) || tableArr?.at(srNo - 1);
      const rawCorr = row?.get('as_per_corrigendum')?.value;
      const parsed = this.parseCorrigendumDateRowValue(srNo, rawCorr);
      ctrl.setValue(parsed, { emitEvent: false });
    }
  }

  private isSyncingScroll = false;

  syncScroll(source: HTMLElement, target: HTMLElement): void {
    if (!source || !target || this.isSyncingScroll) return;
    this.isSyncingScroll = true;
    target.scrollTop = source.scrollTop;
    requestAnimationFrame(() => {
      this.isSyncingScroll = false;
    });
  }

  getCorrigendumParameterMeta(rIdx: number, rowGroup?: FormGroup): { title: string; icon: string } {
    const srNo = Number(rowGroup?.get('sr_no')?.value ?? (rIdx + 1));
    switch (srNo) {
      case 1:
        return { title: 'Closing Date & Time', icon: 'pi pi-calendar-times' };
      case 2:
        return { title: 'Opening Date & Time', icon: 'pi pi-calendar-plus' };
      case 3:
        return { title: 'Quantity / Material Items', icon: 'pi pi-box' };
      case 4:
        return { title: 'Payment Terms', icon: 'pi pi-credit-card' };
      case 5:
        return { title: 'Earnest Money Deposit (EMD)', icon: 'pi pi-shield' };
      case 6:
        return { title: 'Delivery Schedule', icon: 'pi pi-truck' };
      case 7:
        return { title: 'Tender Fee', icon: 'pi pi-dollar' };
      case 8:
        return { title: 'Technical Specification', icon: 'pi pi-file' };
      default:
        return { title: `Specification Parameter #${srNo}`, icon: 'pi pi-info-circle' };
    }
  }

  computeCorrigendumTotalAmendedCount(): number {
    const isCorr = typeof this.isCorrigendum === 'function' ? this.isCorrigendum() : false;
    if (!isCorr) return 0;
    if (typeof this.tableVersion === 'function') {
      this.tableVersion();
    }
    const arr = typeof this.tableFormArray === 'function' ? this.tableFormArray() : null;
    if (!arr) return 0;
    let count = 0;
    for (let i = 0; i < arr.length; i++) {
      if (this.isCorrigendumRowModified(i)) {
        count++;
      }
    }
    return count;
  }

  parseQuantityItemsFromRow(row: Record<string, unknown>): CorrigendumQuantityItem[] {
    const docText = String(row['as_per_tender_doc'] || '').replace(/^QUANTITY:\s*\(TABLE\)\s*/i, '').trim();
    const corrText = String(row['as_per_corrigendum'] || '').replace(/^QUANTITY:\s*\(TABLE\)\s*/i, '').trim();

    if (!docText && !corrText) return [];

    const parseTextToItems = (text: string): Array<{ desc: string; qty: number | null; unit: string }> => {
      if (!text) return [];
      const parts = text.includes('\n') ? text.split('\n') : text.split(/(?:,\s*(?=\d+\.))/);
      return parts.map((part) => {
        const clean = part.replace(/^\d+\.\s*/, '').trim();
        const match = clean.match(/^(.*?)(?:\s*-\s*Qty:\s*(\d+(?:\.\d+)?)\s*(.*))?$/i);
        if (match) {
          const desc = match[1]?.trim() || clean;
          const qty = match[2] ? Number(match[2]) : null;
          const unit = match[3]?.replace(/\[MODIFIED\]/gi, '').trim() || '';
          return { desc, qty, unit };
        }
        return { desc: clean, qty: null, unit: '' };
      });
    };

    const docItems = parseTextToItems(docText);
    const corrItems = parseTextToItems(corrText);

    const maxLen = Math.max(docItems.length, corrItems.length);
    const result: CorrigendumQuantityItem[] = [];

    for (let i = 0; i < maxLen; i++) {
      const d = docItems[i] || { desc: '', qty: null, unit: '' };
      const c = corrItems[i] || d;
      result.push({
        id: `parsed-corr-${i + 1}`,
        sr_no: i + 1,
        original_description: d.desc,
        original_quantity: d.qty,
        original_unit: d.unit,
        corrigendum_description: c.desc || d.desc,
        corrigendum_quantity: c.qty !== null ? c.qty : d.qty,
        corrigendum_unit: c.unit || d.unit,
        is_new: !docItems[i] && Boolean(corrItems[i]),
      });
    }

    return result;
  }

  private ensureCorrigendumDefaultRows(): void {
    const def = typeof this.resolvedDef === 'function' ? this.resolvedDef() : null;
    if (!def || def.formCode !== 'FORM_03_CORRIGENDUM' || !def.tableConfig) return;
    if (this.tableFormArray().length > 0) return;

    const rowsArray = new FormArray<FormGroup>([]);
    for (const item of CORRIGENDUM_DEFAULT_PARAMETERS) {
      const initialVal = item.sr_no === 3 ? item.header : '';
      rowsArray.push(
        this.createTableRowGroup(def, {
          sr_no: item.sr_no,
          as_per_tender_doc: initialVal,
          as_per_corrigendum: initialVal,
        }),
      );
    }
    if (typeof this.tableFormArray?.set === 'function') {
      this.tableFormArray.set(rowsArray);
    }
    this.syncCorrigendumDateControlsFromTable?.();
    this.tableVersion?.update?.((v) => v + 1);
    this.cdr?.markForCheck?.();
  }

  constructor() {
    this.destroyRef?.onDestroy(() => {
      this.formStatusSub?.unsubscribe();
      this.corrigendumDateSubs.forEach((s) => s.unsubscribe());
    });

    this.corrigendumDateSubs.push(
      this.corrigendumClosingDateControl.valueChanges.subscribe((val) => {
        this.onCorrigendumDateControlChange(1, val);
      }),
      this.corrigendumOpeningDateControl.valueChanges.subscribe((val) => {
        this.onCorrigendumDateControlChange(2, val);
      }),
    );

    let lastInitializedKey = '';

    // Synchronize form when dialog becomes visible or step/definition changes
    effect(() => {
      const isVis = this.visible();
      const currentStep = this.step();
      const defInput = this.formDefinition();
      const pId = this.projectId();

      if (isVis) {
        const stepKey = currentStep ? `step_${currentStep.id ?? currentStep.step_number}` : 'new';
        const defKey = defInput?.formCode ?? currentStep?.form_code ?? '';
        const initKey = `${pId}_${stepKey}_${defKey}`;

        if (initKey !== lastInitializedKey) {
          lastInitializedKey = initKey;
          untracked(() => {
            this.initializeModal(currentStep, defInput);
          });
        }
      } else {
        lastInitializedKey = '';
        untracked(() => {
          this.deleteConfirmVisible.set(false);
          this.fetchingPreviousStep?.set?.(false);
          this.linkedTenderStep?.set?.(null);
          this.corrigendumClosingDateControl.setValue(null, { emitEvent: false });
          this.corrigendumOpeningDateControl.setValue(null, { emitEvent: false });
          this.fetchingNationalPqb?.set?.(false);
          this.pqbAutoPatched?.set?.(false);
          this.fetchingTechnoCommercialPqb?.set?.(false);
          this.technoCommercialLinkedPqbStep?.set?.(null);
          this.fetchingBidDocTechnoCommercial?.set?.(false);
          this.bidDocTechnoLinkedTenderStep?.set?.(null);
          this.bidDocTechnoLinkedPqbBidDocStep?.set?.(null);
          this.fetchingNacData?.set?.(false);
          this.nacLinkedStep?.set?.(null);
          this.fetchingSupplierQuotation?.set?.(false);
    this.fetchingSupplierQuotationSource?.set?.(false);
    this.supplierQuotationLinkedStep?.set?.(null);
    this.fetchingRfqSource?.set?.(false);
          this.fetchingBidDocLte?.set?.(false);
          this.bidDocLteLinkedStep?.set?.(null);
          this.fetchingBidDocETender?.set?.(false);
          this.bidDocETenderLinkedTenderStep?.set?.(null);
          this.bidDocETenderLinkedCorrigendum?.set?.(null);
          this.fetchingBidDocEoi?.set?.(false);
          this.bidDocEoiLinkedTenderStep?.set?.(null);
          this.bidDocEoiLinkedCorrigendum?.set?.(null);
          this.fetchingPoData?.set?.(false);
          this.poLinkedStep?.set?.(null);
        });
      }
    });

    // Reactive auto-prefill for Customer, Supplier, and Project Title
    effect(() => {
      const pTitle = this.effectiveProjectTitle ? this.effectiveProjectTitle() : '';
      const cName = this.effectiveCustomerName ? this.effectiveCustomerName() : '';
      const sName = this.effectiveSupplierName ? this.effectiveSupplierName() : '';
      const fg = this.formGroup ? this.formGroup() : null;
      if (!fg) return;

      untracked(() => {
        if (pTitle) {
          for (const [key, ctrl] of Object.entries(fg.controls)) {
            if (isProjectTitleField(key) && (!ctrl.value || !String(ctrl.value).trim())) {
              ctrl.setValue(pTitle, { emitEvent: false });
            }
          }
        }

        if (cName) {
          for (const [key, ctrl] of Object.entries(fg.controls)) {
            if (isCustomerField(key) && (!ctrl.value || !String(ctrl.value).trim())) {
              ctrl.setValue(cName, { emitEvent: false });
            }
          }
        }

        if (sName) {
          for (const [key, ctrl] of Object.entries(fg.controls)) {
            if (isSupplierField(key) && (!ctrl.value || !String(ctrl.value).trim())) {
              ctrl.setValue(sName, { emitEvent: false });
            }
          }
        }
      });
    });
  }

  private initializeModal(step: ProjectStep | null, defInput: FormDefinition | null): void {
    this.activeTab.set('fields');
    this.newRemarkInput.set('');
    this.fetchingPreviousStep?.set?.(false);
    this.linkedTenderStep?.set?.(null);
    this.fetchingNationalPqb?.set?.(false);
    this.pqbAutoPatched?.set?.(false);
    this.fetchingTechnoCommercialPqb?.set?.(false);
    this.technoCommercialLinkedPqbStep?.set?.(null);
    this.fetchingBidDocTechnoCommercial?.set?.(false);
    this.bidDocTechnoLinkedTenderStep?.set?.(null);
    this.bidDocTechnoLinkedPqbBidDocStep?.set?.(null);
    this.fetchingNacData?.set?.(false);
    this.nacLinkedStep?.set?.(null);
    this.fetchingSupplierQuotation?.set?.(false);
    this.fetchingSupplierQuotationSource?.set?.(false);
    this.supplierQuotationLinkedStep?.set?.(null);
    this.fetchingRfqSource?.set?.(false);
    this.fetchingBidDocLte?.set?.(false);
    this.bidDocLteLinkedStep?.set?.(null);
    this.fetchingBidDocETender?.set?.(false);
    this.bidDocETenderLinkedTenderStep?.set?.(null);
    this.bidDocETenderLinkedCorrigendum?.set?.(null);
    this.fetchingBidDocEoi?.set?.(false);
    this.bidDocEoiLinkedTenderStep?.set?.(null);
    this.bidDocEoiLinkedCorrigendum?.set?.(null);
    this.fetchingPoData?.set?.(false);
    this.poLinkedStep?.set?.(null);

    const pId = this.projectId();
    this.ensureProjectMetadata(pId);

    if (step) {
      // ── EDIT MODE (GET latest step data & prefill) ─────────────────
      let def: FormDefinition | undefined;
      if (step.form_code) {
        def = getFormDefinition(step.form_code);
      }
      if (!def) {
        def = FORM_CATALOG.find((f) => f.name.toLowerCase() === step.step_name.toLowerCase()) || FORM_CATALOG[0];
      }
      this.resolvedDef.set(def);

      this.loading.set(false);
      let savedData: Record<string, unknown> = {};
      if (typeof step.data === 'string') {
        try {
          savedData = JSON.parse(step.data);
        } catch {
          savedData = {};
        }
      } else if (step.data && typeof step.data === 'object') {
        savedData = { ...(step.data as Record<string, unknown>) };
      }
      const activeRec = step as unknown as Record<string, unknown>;
      if (!savedData['items'] && Array.isArray(activeRec['items'])) {
        savedData['items'] = activeRec['items'];
      }
      if (def?.formCode === 'FORM_10_COST_SHEET' && !savedData['project_title'] && (savedData['title'] || activeRec['title'])) {
        savedData['project_title'] = savedData['title'] || activeRec['title'];
      }

      if (def?.formCode === 'FORM_09_RFQ') {
        const rDate = formatLocalDate(
          (savedData['request_date'] ?? activeRec['request_date']) as string | Date,
        );
        if (rDate) {
          savedData['request_date'] = rDate;
        }
      }

      this.populateForm(def!, savedData, step.remarks || []);

      if (
        def!.formCode === 'FORM_10_COST_SHEET' &&
        (!savedData['items'] || (Array.isArray(savedData['items']) && savedData['items'].length === 0))
      ) {
        this.loadFromSupplierQuotation(false);
      }

      if (def!.formCode === 'FORM_11_SUPPLIER_QUOTATION') {
        const savedItems = Array.isArray(savedData['items'])
          ? (savedData['items'] as Array<Record<string, unknown>>)
          : [];
        const hasItems = savedItems.some((item) => !isTableRowEmpty(item));
        if (!hasItems) {
          this.loadForSupplierQuotation(false);
        } else {
          this.resolveLinkedStepForSupplierQuotation();
        }
      }

      if (def!.formCode === 'FORM_09_RFQ') {
        const savedItems = Array.isArray(savedData['items'])
          ? (savedData['items'] as Array<Record<string, unknown>>)
          : [];
        const hasItems = savedItems.some((item) => !isTableRowEmpty(item));
        if (!hasItems) {
          this.loadForRfq(false);
        }
      }

      if (def!.formCode === 'FORM_02_PQB_BID_DOCUMENT') {
        if (
          !savedData['pqb_title'] ||
          !savedData['pqb_no'] ||
          !savedData['items'] ||
          (Array.isArray(savedData['items']) && savedData['items'].length === 0)
        ) {
          this.loadFromNationalPreQualificationBid(false);
        } else if (this.isNationalPqbAvailable() || this.isCorrigendumAvailable()) {
          this.pqbAutoPatched?.set?.(true);
        }
      }

      if (def!.formCode === 'FORM_04_LTE') {
        if (
          !savedData['pqb_no'] ||
          !savedData['items'] ||
          (Array.isArray(savedData['items']) && savedData['items'].length === 0)
        ) {
          this.loadFromNationalPreQualificationBid(false);
        } else if (this.isNationalPqbAvailable()) {
          this.pqbAutoPatched?.set?.(true);
        }
      }

      if (def!.formCode === 'FORM_33_STE') {
        if (
          !savedData['pqb_no'] ||
          !savedData['tender_title'] ||
          !savedData['items'] ||
          (Array.isArray(savedData['items']) && savedData['items'].length === 0)
        ) {
          this.loadFromNationalPreQualificationBid(false);
        } else if (this.isNationalPqbAvailable()) {
          this.pqbAutoPatched?.set?.(true);
        }
      }

      if (
        def!.formCode === 'FORM_30_TECHNO_COMMERCIAL_TENDER' ||
        (!def!.name.toLowerCase().includes('bid doc') &&
          !def!.name.toLowerCase().includes('bid document') &&
          (def!.name.toLowerCase().includes('techno commercial') ||
            def!.name.toLowerCase().includes('techno-commercial')))
      ) {
        const hasPqbNo = Boolean(savedData['pqb_no'] && String(savedData['pqb_no']).trim());
        const hasItems = Array.isArray(savedData['items']) && savedData['items'].length > 0;
        if (!hasPqbNo || !hasItems) {
          this.loadForTechnoCommercialTender(false);
        } else {
          this.resolveLinkedPqbStepForTechnoCommercial();
        }
      }

      if (
        def!.formCode === 'FORM_29_BID_DOC_TECHNO_COMMERCIAL' ||
        ((def!.name.toLowerCase().includes('bid doc') || def!.name.toLowerCase().includes('bid document')) &&
          (def!.name.toLowerCase().includes('techno commercial') ||
            def!.name.toLowerCase().includes('techno-commercial')))
      ) {
        const hasTenderTitle = Boolean(savedData['tender_title'] && String(savedData['tender_title']).trim());
        const hasTenderNo = Boolean(savedData['tender_no'] && String(savedData['tender_no']).trim());
        const hasTenderIssueDate = Boolean(savedData['tender_issue_date']);
        const hasItems = Array.isArray(savedData['items']) && savedData['items'].length > 0;
        if (!hasTenderTitle || !hasTenderNo || !hasTenderIssueDate || !hasItems) {
          this.loadForBidDocumentTechnoCommercial(false);
        } else {
          this.resolveLinkedStepsForBidDocTechnoCommercial();
        }
      }

      if (
        def!.formCode === 'FORM_05_NAC' ||
        def!.name.toLowerCase().includes('notification of award')
      ) {
        const hasItems = Array.isArray(savedData['items']) && savedData['items'].length > 0;
        const hasGst =
          savedData['gst_pct'] !== undefined &&
          savedData['gst_pct'] !== null &&
          savedData['gst_pct'] !== '';
        if (!hasItems || !hasGst) {
          this.loadForNac(false);
        } else {
          this.resolveLinkedStepForNac();
        }
      }

      if (def!.formCode === 'FORM_03_CORRIGENDUM') {
        if (!savedData['against_ref_no'] || !savedData['ref_title']) {
          this.loadFromPreviousTenderStep(false);
        } else {
          this.resolveLinkedTenderStepForCorrigendum(true);
        }
      }

      if (
        def!.formCode === 'FORM_31_BID_DOC_LTE' ||
        (def!.name.toLowerCase().includes('bid doc') && (def!.name.toLowerCase().includes('lte') || def!.name.toLowerCase().includes('limited tender')))
      ) {
        if (!savedData['tender_title'] || !String(savedData['tender_title']).trim()) {
          this.loadForBidDocumentLte(false);
        } else {
          this.resolveLinkedStepForBidDocLte();
        }
      }

      if (def!.formCode === 'FORM_41_BID_DOC_E_TENDER') {
        const hasTitle = Boolean(savedData['tender_title'] && String(savedData['tender_title']).trim());
        const hasNo = Boolean(savedData['tender_no'] && String(savedData['tender_no']).trim());
        const hasIssueDate = Boolean(savedData['tender_issue_date']);
        const hasClosing = Boolean(savedData['closing_date_time']);
        const hasOpening = Boolean(savedData['opening_date_time']);
        const hasCorrCount =
          savedData['corrigendum_issued'] !== undefined &&
          savedData['corrigendum_issued'] !== null &&
          savedData['corrigendum_issued'] !== '';
        const hasFee =
          savedData['tender_fee'] !== undefined &&
          savedData['tender_fee'] !== null &&
          savedData['tender_fee'] !== '';
        const hasEmd =
          savedData['emd'] !== undefined &&
          savedData['emd'] !== null &&
          savedData['emd'] !== '';
        if (
          !hasTitle ||
          !hasNo ||
          !hasIssueDate ||
          !hasClosing ||
          !hasOpening ||
          !hasCorrCount ||
          !hasFee ||
          !hasEmd
        ) {
          this.loadForBidDocumentETender(false);
        } else {
          this.resolveLinkedStepsForBidDocETender();
        }
      }

      if (def!.formCode === 'FORM_39_BID_DOC_EOI') {
        const hasTitle = Boolean(savedData['eoi_title'] && String(savedData['eoi_title']).trim());
        const hasNo = Boolean(savedData['eoi_no'] && String(savedData['eoi_no']).trim());
        const hasEoiDate = Boolean(savedData['eoi_date']);
        const hasClosing = Boolean(savedData['eoi_closing_date_time']);
        const hasOpening = Boolean(savedData['eoi_opening_date_time']);
        const hasCorrCount =
          savedData['total_no_corrigendum_issued'] !== undefined &&
          savedData['total_no_corrigendum_issued'] !== null &&
          savedData['total_no_corrigendum_issued'] !== '';
        const hasItems = Array.isArray(savedData['items']) && savedData['items'].length > 0;
        if (
          !hasTitle ||
          !hasNo ||
          !hasEoiDate ||
          !hasClosing ||
          !hasOpening ||
          !hasCorrCount ||
          !hasItems
        ) {
          this.loadForBidDocumentEoi(false);
        } else {
          this.resolveLinkedStepsForBidDocEoi();
        }
      }

      if (
        def!.formCode === 'FORM_14_PURCHASE_ORDER' ||
        (def!.name.toLowerCase().includes('purchase order') || def!.name.toLowerCase().startsWith('po '))
      ) {
        const hasItems = Array.isArray(savedData['items']) && savedData['items'].length > 0;
        const hasDeliveryTerms = Boolean(savedData['delivery_terms']);
        const hasPaymentTerms = Boolean(savedData['payment_terms']);
        const hasWarranty = Boolean(savedData['warranty_period']);
        const hasGst =
          savedData['gst_rate_pct'] !== undefined &&
          savedData['gst_rate_pct'] !== null &&
          savedData['gst_rate_pct'] !== '';
        if (!hasItems || !hasDeliveryTerms || !hasPaymentTerms || !hasWarranty || !hasGst) {
          this.loadForPurchaseOrder(false);
        } else {
          this.resolveLinkedStepForPurchaseOrder();
        }
      }
    } else if (defInput) {
      // ── ADD MODE (POST new step from catalog) ──────────────────────
      this.resolvedDef.set(defInput);
      this.populateForm(defInput, {}, []);
      if (defInput.formCode === 'FORM_10_COST_SHEET') {
        this.loadFromSupplierQuotation(false);
      }
      if (defInput.formCode === 'FORM_11_SUPPLIER_QUOTATION') {
        this.loadForSupplierQuotation(false);
      }
      if (defInput.formCode === 'FORM_09_RFQ') {
        this.loadForRfq(false);
      }
      if (defInput.formCode === 'FORM_02_PQB_BID_DOCUMENT') {
        this.loadFromNationalPreQualificationBid(false);
      }
      if (defInput.formCode === 'FORM_04_LTE') {
        this.loadFromNationalPreQualificationBid(false);
      }
      if (defInput.formCode === 'FORM_33_STE') {
        this.loadFromNationalPreQualificationBid(false);
      }
      if (
        defInput.formCode === 'FORM_30_TECHNO_COMMERCIAL_TENDER' ||
        (!defInput.name.toLowerCase().includes('bid doc') &&
          !defInput.name.toLowerCase().includes('bid document') &&
          (defInput.name.toLowerCase().includes('techno commercial') ||
            defInput.name.toLowerCase().includes('techno-commercial')))
      ) {
        this.loadForTechnoCommercialTender(false);
      }
      if (
        defInput.formCode === 'FORM_29_BID_DOC_TECHNO_COMMERCIAL' ||
        ((defInput.name.toLowerCase().includes('bid doc') || defInput.name.toLowerCase().includes('bid document')) &&
          (defInput.name.toLowerCase().includes('techno commercial') ||
            defInput.name.toLowerCase().includes('techno-commercial')))
      ) {
        this.loadForBidDocumentTechnoCommercial(false);
      }
      if (
        defInput.formCode === 'FORM_05_NAC' ||
        defInput.name.toLowerCase().includes('notification of award')
      ) {
        this.loadForNac(false);
      }
      if (defInput.formCode === 'FORM_03_CORRIGENDUM') {
        this.ensureCorrigendumDefaultRows();
        const pId = typeof this.projectId === 'function' ? this.projectId() : (this.projectId as unknown as number);
        this.resolveNextCorrigendumNumber(pId);
        this.loadFromPreviousTenderStep(false);
      }
      if (
        defInput.formCode === 'FORM_31_BID_DOC_LTE' ||
        (defInput.name.toLowerCase().includes('bid doc') && (defInput.name.toLowerCase().includes('lte') || defInput.name.toLowerCase().includes('limited tender')))
      ) {
        this.loadForBidDocumentLte(false);
      }
      if (defInput.formCode === 'FORM_41_BID_DOC_E_TENDER') {
        this.loadForBidDocumentETender(false);
      }
      if (defInput.formCode === 'FORM_39_BID_DOC_EOI') {
        this.loadForBidDocumentEoi(false);
      }
      if (
        defInput.formCode === 'FORM_14_PURCHASE_ORDER' ||
        (defInput.name.toLowerCase().includes('purchase order') || defInput.name.toLowerCase().startsWith('po '))
      ) {
        this.loadForPurchaseOrder(false);
      }
    } else {
      const fallback = FORM_CATALOG[0];
      this.resolvedDef.set(fallback);
      this.populateForm(fallback, {}, []);
    }
  }

  private ensureProjectMetadata(pId: number): void {
    if (!pId || !this.projectService) return;
    const hasProjTitle = Boolean(this.projectTitle && this.projectTitle());
    const hasCustName = Boolean(this.customerName && this.customerName());
    const hasSuppName = Boolean(this.supplierName && this.supplierName());
    if (hasProjTitle && hasCustName && hasSuppName) return;

    this.projectService.getProjectById(pId).subscribe({
      next: (p) => {
        this.fallbackProject.set(p);
        if (p.customer_id && !hasCustName && this.customerService) {
          this.customerService.getCustomerById(p.customer_id).subscribe({
            next: (c) => this.fallbackCustomer.set(c),
            error: () => { },
          });
        }
        if (p.supplier_id && !hasSuppName && this.supplierService) {
          this.supplierService.getSupplierById(p.supplier_id).subscribe({
            next: (s) => this.fallbackSupplier.set(s),
            error: () => { },
          });
        }
      },
      error: () => {
        // Fallback gracefully without loading entire project list
      },
    });
  }

  private populateForm(
    def: FormDefinition,
    savedData: Record<string, unknown>,
    existingRemarks: ProjectStepRemark[],
  ): void {
    // 1. Dynamic Catalog Form Controls
    const controls: Record<string, FormControl> = {};
    const hasCurrencySelectField = supportsCurrencySelect(def);
    let detectedCurrency = 'INR';

    if (hasCurrencySelectField) {
      detectedCurrency = extractStepCurrencyCode(savedData) || 'INR';
      this.selectedCurrency.set(detectedCurrency);
    }

    for (const field of def.fields) {
      let initialVal = savedData[field.key];
      if (
        initialVal === undefined ||
        initialVal === null ||
        (typeof initialVal === 'string' && !initialVal.trim())
      ) {
        initialVal = this.getDefaultFieldValue(field);
      }
      if (this.isCurrencyWithSelect(field) && typeof initialVal === 'string' && initialVal.trim()) {
        const parsed = parseCurrencyAmount(initialVal, detectedCurrency);
        initialVal = parsed.amount !== '' && !isNaN(Number(parsed.amount)) ? Number(parsed.amount) : parsed.amount;
      }
      if (field.type === 'multilocation') {
        if (Array.isArray(initialVal)) {
          initialVal = initialVal.map((v) => String(v).trim()).filter(Boolean);
        } else if (typeof initialVal === 'string' && initialVal.trim()) {
          initialVal = initialVal.split(',').map((s) => s.trim()).filter(Boolean);
        } else {
          initialVal = [];
        }
      } else if (field.type === 'select' && field.options && typeof initialVal === 'string' && initialVal.trim()) {
        const strVal = initialVal.toLowerCase();
        const match = field.options.find(
          (opt) => typeof opt === 'object' && opt !== null && opt.label.toLowerCase() === strVal,
        );
        if (match && typeof match === 'object') {
          initialVal = match.value;
        }
      } else if (field.type === 'date') {
        initialVal = initialVal ? parseLocalDate(initialVal as string | Date) : null;
      } else if (field.type === 'datetime') {
        initialVal = initialVal ? parseLocalDateTime(initialVal as string | Date) : null;
      }
      const validators = field.required ? [Validators.required] : [];
      controls[field.key] = new FormControl(initialVal, validators);
    }

    if (hasCurrencySelectField) {
      controls['currency'] = new FormControl(detectedCurrency);
    }

    const fg = new FormGroup(controls);
    this.formGroup.set(fg);
    validateDateSequence(fg, def.fields);
    this.isFormInvalid?.set?.(fg.invalid);
    this.formStatusSub?.unsubscribe();
    this.formStatusSub = fg.valueChanges?.subscribe?.(() => {
      validateDateSequence(fg, def.fields);
      this.isFormInvalid?.set?.(fg.invalid);
      this.formVersion.update((v) => v + 1);
      this.cdr.markForCheck();
    });

    if (hasCurrencySelectField) {
      fg.get('currency')?.valueChanges?.subscribe((val) => {
        if (val && typeof val === 'string' && val.trim().toUpperCase() !== this.selectedCurrency()) {
          const code = val.trim().toUpperCase();
          this.selectedCurrency.set(code);
          this.formVersion.update((v) => v + 1);
        }
      });
    }

    // 2. Line-Item Table Rows
    if (def.tableConfig) {
      const rowsArray = new FormArray<FormGroup>([]);
      const rawRows = Array.isArray((savedData as Record<string, unknown>)['items'])
        ? savedData['items']
        : undefined;
      const savedRows = Array.isArray(rawRows)
        ? (rawRows as Array<Record<string, unknown>>)
          .filter((r) => !isTableRowEmpty(r))
        : [];

      const rowsToPopulate =
        def.formCode === 'FORM_03_CORRIGENDUM'
          ? this.mergeCorrigendumSavedRows(savedRows, savedData)
          : savedRows;

      for (const row of rowsToPopulate) {
        rowsArray.push(this.createTableRowGroup(def, row));
      }
      this.tableFormArray.set(rowsArray);

      if (def.formCode === 'FORM_03_CORRIGENDUM') {
        const cleanMaterialRows = savedRows.filter(
          (r) => !('as_per_tender_doc' in r) && !('as_per_corrigendum' in r),
        );
        const rawSavedQItems =
          cleanMaterialRows.length > 0
            ? cleanMaterialRows
            : ((savedData['corrigendum_quantity_items'] || savedData['quantity_items']) as
                | Array<Record<string, unknown>>
                | undefined);
        const row3 = rowsToPopulate.find((r) => Number(r['sr_no']) === 3) || rowsToPopulate[2];
        this.corrigendumQuantityItems.set(
          this.hydrateCorrigendumQuantityItemsForEdit(rawSavedQItems, row3),
        );
        this.syncCorrigendumDateControlsFromTable?.();
      }
    } else {
      this.tableFormArray.set(new FormArray<FormGroup>([]));
    }

    // 4. File Attachments
    const defaultUploadKey = (def.uploads && def.uploads[0]?.key) || 'main';
    const stepRecord = this.step() as unknown as Record<string, unknown> | null;
    const rawAttachments = Array.isArray(savedData['attachments'])
      ? (savedData['attachments'] as unknown[])
      : Array.isArray(stepRecord?.['attachments'])
        ? (stepRecord['attachments'] as unknown[])
        : [];
    const hydratedAttachments: AttachmentItem[] = [];
    for (const raw of rawAttachments) {
      const normalized = normalizeAttachmentItem(raw, defaultUploadKey);
      if (normalized) {
        hydratedAttachments.push(normalized);
      }
    }

    const attachedCount = Number(savedData['attachments_count']) || 0;
    if (hydratedAttachments.length > 0) {
      this.uploadedFiles.set(hydratedAttachments);
    } else if (attachedCount > 0 && this.uploadedFiles().length === 0) {
      this.uploadedFiles.set([
        {
          name: `${def.formCode}_document.pdf`,
          size: '240 KB',
          uploadKey: defaultUploadKey,
        },
      ]);
    } else if (!savedData['attachments_count']) {
      this.uploadedFiles.set([]);
    }

    // 5. Remarks (merge existing step remarks and data.remarks, preserving user_id & metadata)
    const remarksList: ProjectStepRemark[] = [];
    const appendNormalizedRemark = (raw: unknown, defaultUserForString?: string): void => {
      const normalized = this.normalizeRemarkEntry(raw, defaultUserForString);
      if (!normalized) return;

      const matchIdx = remarksList.findIndex((item) => {
        if (item.id != null && normalized.id != null) {
          return item.id === normalized.id;
        }
        if (item.remark !== normalized.remark) return false;
        if (item.user_id != null && normalized.user_id != null) {
          return item.user_id === normalized.user_id;
        }
        return true;
      });

      if (matchIdx === -1) {
        remarksList.push(normalized);
        return;
      }

      const existing = remarksList[matchIdx];
      remarksList[matchIdx] = {
        ...existing,
        ...(existing.id == null && normalized.id != null ? { id: normalized.id } : {}),
        ...(existing.user_id == null && normalized.user_id != null ? { user_id: normalized.user_id } : {}),
        ...((!existing.user || existing.user === 'Form Entry' || existing.user === 'Team Member') && normalized.user
          ? { user: normalized.user }
          : {}),
        ...(!existing.created_at && normalized.created_at ? { created_at: normalized.created_at } : {}),
      };
    };

    for (const r of existingRemarks || []) {
      appendNormalizedRemark(r);
    }
    if (Array.isArray(savedData['remarks'])) {
      for (const r of savedData['remarks'] as unknown[]) {
        appendNormalizedRemark(r, 'Form Entry');
      }
    }
    this.stepRemarks.set(remarksList);
  }

  private normalizeRemarkEntry(raw: unknown, defaultUserForString?: string): ProjectStepRemark | null {
    if (typeof raw === 'string') {
      const trimmed = raw.trim();
      if (!trimmed) return null;
      return {
        remark: trimmed,
        ...(defaultUserForString ? { user: defaultUserForString } : {}),
        created_at: new Date().toISOString(),
      };
    }

    if (!raw || typeof raw !== 'object') return null;
    const rec = raw as Record<string, unknown>;
    const text = String(rec['remark'] ?? rec['text'] ?? '').trim();
    if (!text) return null;

    const rawId = rec['id'];
    const parsedId = rawId != null && /^\d+$/.test(String(rawId)) ? Number(rawId) : undefined;
    const rawUserId = rec['user_id'];
    const parsedUserId =
      rawUserId != null && String(rawUserId).trim() !== '' && !isNaN(Number(rawUserId))
        ? Number(rawUserId)
        : undefined;
    const parsedUser =
      typeof rec['user'] === 'string' && rec['user'].trim() ? rec['user'].trim() : undefined;
    const parsedCreatedAt =
      typeof rec['created_at'] === 'string' && rec['created_at'].trim()
        ? rec['created_at'].trim()
        : new Date().toISOString();

    return {
      ...(parsedId !== undefined ? { id: parsedId } : {}),
      ...(typeof rec['project_id'] === 'number' ? { project_id: rec['project_id'] } : {}),
      remark: text,
      ...(parsedUser !== undefined ? { user: parsedUser } : {}),
      ...(parsedUserId !== undefined ? { user_id: parsedUserId } : {}),
      created_at: parsedCreatedAt,
    };
  }

  private buildSavedStepResult(
    baseStep: ProjectStep,
    serverStep: ProjectStep,
    projectId: number,
    def: FormDefinition,
    combinedData: Record<string, unknown>,
    extraFields: Partial<ProjectStep> = {},
  ): ProjectStep {
    const serverData = (serverStep.data as Record<string, unknown>) || {};
    const baseData = (baseStep.data as Record<string, unknown>) || {};
    const hasServerRemarks = Array.isArray(serverStep.remarks) && serverStep.remarks.length > 0;
    const hasServerDataRemarks =
      Array.isArray(serverData['remarks']) && (serverData['remarks'] as unknown[]).length > 0;

    return {
      ...baseStep,
      ...serverStep,
      ...extraFields,
      id: serverStep.id || baseStep.id,
      project_id: projectId,
      form_code: def.formCode,
      step_name: def.name,
      remarks: hasServerRemarks
        ? serverStep.remarks
        : Array.isArray(combinedData['remarks'])
          ? (combinedData['remarks'] as ProjectStepRemark[])
          : [],
      data: {
        ...baseData,
        ...serverData,
        ...combinedData,
        remarks: hasServerDataRemarks
          ? serverData['remarks']
          : hasServerRemarks
            ? serverStep.remarks
            : combinedData['remarks'],
      },
    };
  }

  private handleStepUpdateSuccess(
    existingStep: ProjectStep,
    updatedStep: ProjectStep,
    projectId: number,
    def: FormDefinition,
    combinedData: Record<string, unknown>,
  ): void {
    this.saving.set(false);
    const stepResult = this.buildSavedStepResult(
      existingStep,
      updatedStep,
      projectId,
      def,
      combinedData,
    );

    this.messageService?.add({
      severity: 'success',
      summary: 'Changes Saved',
      detail: `${updatedStep.step_name || def.name} has been updated successfully.`,
    });
    this.stepSaved.emit(stepResult);
    this.close();
  }

  private getDefaultFieldValue(field: FormFieldDefinition): unknown {
    if (isCustomerField(field.key)) {
      const cust = this.effectiveCustomerName
        ? this.effectiveCustomerName()
        : this.customerName
          ? this.customerName()
          : '';
      if (cust) return cust;
    }
    if (isSupplierField(field.key)) {
      const supp = this.effectiveSupplierName
        ? this.effectiveSupplierName()
        : this.supplierName
          ? this.supplierName()
          : '';
      if (supp) return supp;
    }
    if (isProjectTitleField(field.key)) {
      const proj = this.effectiveProjectTitle
        ? this.effectiveProjectTitle()
        : this.projectTitle
          ? this.projectTitle()
          : '';
      if (proj) return proj;
    }
    if (field.type === 'number' || field.type === 'currency') return null;
    if (field.type === 'date' || field.type === 'datetime') return null;
    if (field.type === 'multilocation') return [];
    return '';
  }

  // ── Select and Location Field Helpers ──────────────────────────────
  getSelectOptions(field: FormFieldDefinition): SelectOption<string>[] {
    if (!field.options) return [];
    return field.options.map((opt) =>
      typeof opt === 'string' ? { label: opt, value: opt } : opt,
    );
  }

  getLocations(fieldKey: string): string[] {
    const val = this.formGroup()?.get(fieldKey)?.value;
    if (Array.isArray(val)) return val;
    if (typeof val === 'string' && val.trim()) {
      return val.split(',').map((s) => s.trim()).filter(Boolean);
    }
    return [];
  }

  addLocation(fieldKey: string, inputElement: HTMLInputElement): void {
    const raw = inputElement.value.trim();
    if (!raw) return;

    const items = raw.split(',').map((s) => s.trim()).filter(Boolean);
    const current = this.getLocations(fieldKey);
    const next = [...current];

    for (const item of items) {
      if (!next.includes(item)) {
        next.push(item);
      }
    }

    const control = this.formGroup()?.get(fieldKey);
    if (control) {
      control.setValue(next);
      control.markAsDirty();
    }
    inputElement.value = '';
  }

  removeLocation(fieldKey: string, index: number): void {
    const current = this.getLocations(fieldKey);
    const next = current.filter((_, i) => i !== index);
    const control = this.formGroup()?.get(fieldKey);
    if (control) {
      control.setValue(next);
      control.markAsDirty();
    }
  }

  onLocationInputKeydown(event: KeyboardEvent, fieldKey: string, inputElement: HTMLInputElement): void {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      this.addLocation(fieldKey, inputElement);
    }
  }

  private createTableRowGroup(def: FormDefinition, initialData: Record<string, unknown> = {}): FormGroup {
    const rowControls: Record<string, FormControl> = {};
    if (!def.tableConfig) return new FormGroup({});

    for (const col of def.tableConfig.columns) {
      let val = getTableRowCellValue(initialData, col.key);
      if (val === undefined || val === null) {
        val = col.key === 'sr_no' ? this.tableFormArray().length + 1 : '';
      }
      if (col.type === 'date' && val) {
        val = formatLocalDate(val as Date | string);
      }
      rowControls[col.key] = new FormControl(val);
    }

    if (initialData['id'] !== undefined && initialData['id'] !== null) {
      rowControls['id'] = new FormControl(initialData['id']);
    }

    if (def.tableConfig.autoCalculateTotal && def.tableConfig.totalKey) {
      const qVal = initialData[def.tableConfig.quantityKey || 'quantity'];
      const pVal = initialData[def.tableConfig.unitPriceKey || 'unit_price'];
      const existingTotal = initialData[def.tableConfig.totalKey];
      const computed =
        existingTotal !== undefined && existingTotal !== null && existingTotal !== ''
          ? existingTotal
          : (calculateRowProduct(qVal, pVal) ?? (rowControls[def.tableConfig.totalKey] ? '' : 0));

      if (!rowControls[def.tableConfig.totalKey]) {
        rowControls[def.tableConfig.totalKey] = new FormControl(computed);
      } else if (
        (rowControls[def.tableConfig.totalKey].value === '' ||
          rowControls[def.tableConfig.totalKey].value === null ||
          rowControls[def.tableConfig.totalKey].value === undefined) &&
        computed !== ''
      ) {
        rowControls[def.tableConfig.totalKey].setValue(computed, { emitEvent: false });
      }
    }

    return new FormGroup(rowControls);
  }

  // ── Table Column Layout Helpers ─────────────────────────────────────
  getColumnWidth(key: string, defaultWidth?: string): string {
    if (key === 'sr_no') return '56px';
    if (key === 'as_per_tender_doc' || key === 'as_per_corrigendum') return '440px';
    if (key === 'description') return '320px';
    if (key === 'hsn_sac') return '120px';
    if (key === 'unit') return '90px';
    if (key === 'quantity') return '110px';
    if (key === 'unit_price') return '130px';
    if (key === 'unit_weight') return '135px';
    if (key === 'total_price' || key === 'total_amount') return '140px';
    if (key === 'total_weight') return '145px';
    if (key === 'delivery_date') return '150px';
    return defaultWidth || 'auto';
  }

  getColumnMinWidth(key: string): string {
    if (key === 'sr_no') return '50px';
    if (key === 'as_per_tender_doc' || key === 'as_per_corrigendum') return '280px';
    if (key === 'description') return '260px';
    if (key === 'hsn_sac') return '110px';
    if (key === 'unit') return '80px';
    if (key === 'quantity') return '100px';
    if (key === 'unit_price') return '120px';
    if (key === 'unit_weight') return '125px';
    if (key === 'total_price' || key === 'total_amount') return '130px';
    if (key === 'total_weight') return '135px';
    if (key === 'delivery_date') return '140px';
    return '100px';
  }

  // ── Table Item Operations ───────────────────────────────────────────
  addTableRow(): void {
    const def = typeof this.resolvedDef === 'function' ? this.resolvedDef() : null;
    if (!def || !def.tableConfig) return;
    const nextSr = this.tableFormArray().length + 1;
    this.tableFormArray().push(this.createTableRowGroup(def, { sr_no: nextSr }));
    this.tableVersion?.update?.((v) => v + 1);
  }

  removeTableRow(index: number): void {
    if (this.tableFormArray().length > 0) {
      this.tableFormArray().removeAt(index);
      // Re-sequence remaining row sr_no
      this.tableFormArray().controls.forEach((group, idx) => {
        group.get('sr_no')?.setValue(idx + 1);
      });
      this.tableVersion?.update?.((v) => v + 1);

      if (this.resolvedDef?.()?.formCode === 'FORM_10_COST_SHEET') {
        const totalEurCtrl = this.formGroup()?.get('total_amount_eur');
        if (totalEurCtrl) {
          const totalEur = (this.tableFormArray()?.value || []).reduce(
            (sum: number, r: Record<string, unknown>) =>
              sum + (Number(r['price_per_unit_eur']) * Number(r['quantity']) || 0),
            0,
          );
          totalEurCtrl.setValue(Number(totalEur.toFixed(2)), { emitEvent: false });
        }
      }
    }
  }

  onTableCellChange(rowIndex: number): void {
    const def = this.resolvedDef();
    if (!def || !def.tableConfig || !def.tableConfig.autoCalculateTotal) return;

    const row = this.tableFormArray().at(rowIndex) as FormGroup;
    const qKey = def.tableConfig.quantityKey || 'quantity';
    const pKey = def.tableConfig.unitPriceKey || 'unit_price';
    const tKey = def.tableConfig.totalKey || 'total_amount';

    const qtyVal = row.get(qKey)?.value;
    const priceVal = row.get(pKey)?.value;
    const product = calculateRowProduct(qtyVal, priceVal);
    const total = product !== null ? product : (Number(qtyVal) || 0) * (Number(priceVal) || 0);

    if ((Number(qtyVal) || 0) >= 0 && (Number(priceVal) || 0) >= 0) {
      if (!row.contains(tKey)) {
        row.addControl(tKey, new FormControl(total));
      } else {
        row.patchValue({ [tKey]: total }, { emitEvent: false });
      }
    }
    this.tableVersion.update((v) => v + 1);

    if (def.formCode === 'FORM_10_COST_SHEET') {
      const totalEurCtrl = this.formGroup()?.get('total_amount_eur');
      if (totalEurCtrl) {
        const totalEur = (this.tableFormArray()?.value || []).reduce(
          (sum: number, r: Record<string, unknown>) =>
            sum + (Number(r['price_per_unit_eur']) * Number(r['quantity']) || 0),
          0,
        );
        if (totalEur > 0) {
          totalEurCtrl.setValue(Number(totalEur.toFixed(2)), { emitEvent: false });
        }
      }
    }

    if (this.hasTableGst() && this.formGroup()?.get('gst_amount')) {
      this.formGroup().patchValue({ gst_amount: this.tableGstAmount() }, { emitEvent: false });
    }

    const qvCtrl = this.formGroup()?.get('quotation_value');
    if (qvCtrl && (!qvCtrl.value || qvCtrl.pristine)) {
      const totalAmt = this.hasTableGst() ? this.tableGrossTotalSum() : this.tableNetAmount();
      if (totalAmt > 0) {
        qvCtrl.setValue(totalAmt, { emitEvent: false });
      }
    }
  }

  // ── File Upload Handling (Customer Query Aligned) ──────────────────
  onFilesSelected(event: Event, uploadKey: string = 'main'): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length) {
      for (let i = 0; i < input.files.length; i++) {
        const file = input.files[i];
        this.uploadedFiles.update((files) => [
          ...files,
          {
            name: file.name,
            size: this.formatFileSize(file.size),
            uploadKey,
            fileRef: file,
          },
        ]);
      }
      this.messageService.add({
        severity: 'success',
        summary: 'File Attached',
        detail: `Added ${input.files.length} document(s).`,
      });
      input.value = '';
    }
  }

  onFileUpload(event: Event, uploadKey: string = 'main'): void {
    this.onFilesSelected(event, uploadKey);
  }

  onDropFiles(event: DragEvent, uploadKey: string = 'main'): void {
    event.preventDefault();
    if (event.dataTransfer?.files && event.dataTransfer.files.length > 0) {
      const files = event.dataTransfer.files;
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        this.uploadedFiles.update((filesList) => [
          ...filesList,
          {
            name: file.name,
            size: this.formatFileSize(file.size),
            uploadKey,
            fileRef: file,
          },
        ]);
      }
      this.messageService.add({
        severity: 'success',
        summary: 'File Attached',
        detail: `Added ${files.length} document(s).`,
      });
    }
  }

  getFilesForUpload(uploadKey: string): AttachmentItem[] {
    const def = this.resolvedDef();
    if (!def || !def.uploads || def.uploads.length <= 1) {
      return this.uploadedFiles();
    }
    return this.uploadedFiles().filter(
      (f) => f.uploadKey === uploadKey || (!f.uploadKey && uploadKey === def.uploads[0]?.key),
    );
  }

  previewUploadedFile(file: AttachmentItem, event?: Event): void {
    this.previewCtrl.openPreview(file, event);
  }

  downloadUploadedFile(file: AttachmentItem, event?: Event): void {
    this.previewCtrl.download(file, event);
  }

  removeUploadedFileByRef(target: AttachmentItem): void {
    this.uploadedFiles.update((files) => files.filter((f) => f !== target));
  }

  removeUploadedFile(index: number): void {
    this.uploadedFiles.update((files) => files.filter((_, i) => i !== index));
  }

  formatFileSize(bytes?: number): string {
    if (!bytes || bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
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

  // ── Step Remarks Support ──────────────────────────────────────────
  addRemark(): void {
    const text = this.newRemarkInput().trim();
    if (!text) return;

    const session =
      (typeof this.currentUser === 'function' ? this.currentUser() : null) ??
      getCurrentUserFromStorage();
    const userName = session?.user || 'Team Member';
    const userId = session?.user_id;

    const newRmk: ProjectStepRemark = {
      project_id: this.projectId(),
      remark: text,
      user: userName,
      ...(userId !== undefined ? { user_id: userId } : {}),
      created_at: new Date().toISOString(),
    };

    this.stepRemarks.update((rmks) => [...rmks, newRmk]);
    this.newRemarkInput.set('');
  }

  removeRemark(index: number): void {
    this.stepRemarks.update((rmks) => rmks.filter((_, i) => i !== index));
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

  // ── POST / PUT: SAVE STEP DATA ──────────────────────────────────────
  saveStep(): void {
    const pId = this.projectId();
    const def = this.resolvedDef();
    if (!pId || !def) return;

    if (this.formGroup()?.invalid) {
      this.formGroup()?.markAllAsTouched?.();
      this.isFormInvalid.set(true);

      const hasDateError = def.fields.some((f) => this.formGroup()?.get?.(f.key)?.hasError?.('dateBeforeClosing'));
      if (hasDateError) {
        this.messageService.add({
          severity: 'warn',
          summary: 'Invalid Date Sequence',
          detail: 'Opening Date & Time must be after Closing Date & Time.',
        });
        return;
      }

      this.messageService.add({
        severity: 'warn',
        summary: 'Required Fields Missing',
        detail: 'Please fill in all required fields before saving.',
      });
      return;
    }

    if (
      def.formCode === 'FORM_03_CORRIGENDUM' &&
      typeof this.isCorrigendumOpeningBeforeClosing === 'function' &&
      this.isCorrigendumOpeningBeforeClosing()
    ) {
      this.activeTab?.set?.('table');
      this.messageService?.add?.({
        severity: 'warn',
        summary: 'Invalid Date Sequence',
        detail: 'Opening Date & Time must be after Closing Date & Time.',
      });
      return;
    }

    this.saving.set(true);

    const rawFormData: Record<string, unknown> = { ...this.formGroup().value };
    // Format multilocation fields to comma-separated string for backend compatibility
    for (const field of def.fields) {
      if (field.type === 'multilocation') {
        const val = rawFormData[field.key];
        if (Array.isArray(val)) {
          rawFormData[field.key] = val.join(', ');
        }
      }
    }

    if (def.formCode === 'FORM_03_CORRIGENDUM') {
      this.syncCorrigendumQuantityToTableFormArray();
    }

    const rawTableData = (this.tableFormArray().value || []) as Array<Record<string, unknown>>;
    const cleanedTableData =
      def.formCode === 'FORM_03_CORRIGENDUM'
        ? rawTableData.filter((r) => !isTableRowEmpty(r))
        : cleanTableItems(rawTableData);

    const sanitizedPayload = sanitizePayloadDates(
      {
        ...rawFormData,
        items: cleanedTableData,
      },
      def.fields,
      def.tableConfig?.columns,
    );

    const { items: sanitizedItems, ...sanitizedFormData } = sanitizedPayload;

    if (typeof this.newRemarkInput === 'function' && this.newRemarkInput().trim()) {
      this.addRemark();
    }

    const session =
      (typeof this.currentUser === 'function' ? this.currentUser() : null) ??
      getCurrentUserFromStorage();
    const serializedRemarks = serializeStepRemarks(this.stepRemarks(), session);

    const combinedData: Record<string, unknown> = {
      ...sanitizedFormData,
      items: (sanitizedItems ?? cleanedTableData) as unknown[],
      attachments_count: this.uploadedFiles().length,
      form_code: def.formCode,
      remarks: serializedRemarks,
      status: 'completed',
    };

    if (def.formCode === 'FORM_03_CORRIGENDUM') {
      const corrPayload = this.buildCorrigendumPayload(
        (sanitizedItems ?? cleanedTableData) as Array<Record<string, unknown>>,
      );
      Object.assign(combinedData, corrPayload.fields);
      combinedData['items'] = corrPayload.items;
    }

    const netAmount =
      typeof this.tableNetAmount === 'function'
        ? this.tableNetAmount()
        : typeof this.tableTotalSum === 'function'
          ? this.tableTotalSum()
          : 0;
    const hasGst = typeof this.hasTableGst === 'function' && this.hasTableGst();
    applyCurrencyAndTotalsToPayload(combinedData, def, {
      selectedCurrency: typeof this.selectedCurrency === 'function' ? this.selectedCurrency() : undefined,
      netAmount,
      hasGst,
      grossAmount: hasGst && typeof this.tableGrossTotalSum === 'function' ? this.tableGrossTotalSum() : netAmount,
      gstAmount: hasGst && typeof this.tableGstAmount === 'function' ? this.tableGstAmount() : 0,
    });

    if (def.formCode === 'FORM_09_RFQ' && (combinedData['request_date'] || rawFormData['request_date'])) {
      const rDate = formatLocalDate(
        (combinedData['request_date'] ?? rawFormData['request_date']) as string | Date,
      );
      if (rDate) {
        combinedData['request_date'] = rDate;
      }
    }

    const existingStep = this.step();
    const rawFiles = this.uploadedFiles()
      .map((f) => f.fileRef)
      .filter((f): f is File => !!f);

    if (existingStep) {
      // ── UPDATE OPERATION: Update existing step via dedicated endpoint (PATCH) ─
      const stepId = existingStep.id || existingStep.step_number;

      const hasDedicatedEndpoint = Boolean(
        def.apiEndpoint || getFormDefinition(def.formCode)?.apiEndpoint || (this.formApiService as any)?.updateEntry,
      );

      const update$ =
        hasDedicatedEndpoint && this.formApiService
          ? this.formApiService.updateEntry(def, pId, stepId, combinedData, rawFiles)
          : this.projectStepService.updateStep(pId, stepId, combinedData, 'completed', 100);

      update$.subscribe({
        next: (updatedStep) => this.handleStepUpdateSuccess(existingStep, updatedStep, pId, def, combinedData),
        error: () => {
          this.saving.set(false);
          this.messageService?.add({
            severity: 'error',
            summary: 'Save Failed',
            detail: 'Could not update step data on the server. Please try again.',
          });
        },
      });
    } else {
      // ── CREATE OPERATION: Create new step directly via dedicated endpoint or projectStepService ──
      const existing =
        (typeof this.existingSteps === 'function' ? this.existingSteps() : this.existingSteps) || [];
      const maxStepNumber = existing.reduce(
        (max, s) => Math.max(max, s.step_number ?? s.step_order ?? 0),
        0,
      );
      const nextStepNumber = maxStepNumber + 1;

      const targetOrder =
        typeof this.targetStepOrder === 'function' ? this.targetStepOrder() : undefined;

      const hasDedicatedEndpoint = Boolean(
        def.apiEndpoint || getFormDefinition(def.formCode)?.apiEndpoint || (this.formApiService as any)?.createEntry,
      );

      if (hasDedicatedEndpoint && this.formApiService) {
        this.formApiService
          .createEntry(def, pId, combinedData, rawFiles)
          .subscribe({
            next: (newStep) => {
              if (targetOrder !== undefined && targetOrder !== null) {
                this.projectStepService?.addStep?.(pId, def.formCode, def.name, combinedData, 'completed', 100, targetOrder)
                  ?.subscribe?.({
                    next: (attachedStep) => {
                      this.saving.set(false);
                      const finalStep = this.buildSavedStepResult(
                        newStep,
                        attachedStep,
                        pId,
                        def,
                        combinedData,
                        {
                          id: attachedStep.id ?? newStep.id,
                          step_number: targetOrder,
                          step_order: targetOrder,
                        },
                      );
                      if (finalStep.id) {
                        this.projectStepService?.registerStepInsertion?.(pId, finalStep.id, targetOrder);
                      }
                      this.messageService?.add({
                        severity: 'success',
                        summary: 'Form Attached!',
                        detail: `${def.name} has been added to the project pipeline.`,
                      });
                      this.stepSaved.emit(finalStep);
                      this.close();
                    },
                    error: () => {
                      this.saving.set(false);
                      const finalStep = this.buildSavedStepResult(
                        newStep,
                        newStep,
                        pId,
                        def,
                        combinedData,
                        {
                          id: newStep.id,
                          step_number: targetOrder,
                          step_order: targetOrder,
                        },
                      );
                      if (finalStep.id) {
                        this.projectStepService?.registerStepInsertion?.(pId, finalStep.id, targetOrder);
                      }
                      this.messageService?.add({
                        severity: 'success',
                        summary: 'Form Attached!',
                        detail: `${def.name} has been added to the project pipeline.`,
                      });
                      this.stepSaved.emit(finalStep);
                      this.close();
                    },
                  });
                return;
              }

              this.saving.set(false);
              const hasExplicitStepNumber =
                newStep.step_number &&
                newStep.step_number > 0 &&
                !existing.some((s) => s.step_number === newStep.step_number);
              const assignedStepNumber = hasExplicitStepNumber
                ? newStep.step_number
                : nextStepNumber;

              const stepWithMeta = this.buildSavedStepResult(
                newStep,
                newStep,
                pId,
                def,
                combinedData,
                {
                  id: newStep.id,
                  step_number: assignedStepNumber,
                  step_order: assignedStepNumber,
                },
              );
              if (stepWithMeta.id) {
                this.projectStepService?.registerStepInsertion?.(pId, stepWithMeta.id, null);
              }
              this.messageService?.add({
                severity: 'success',
                summary: 'Form Attached!',
                detail: `${def.name} has been added to the project pipeline.`,
              });
              this.stepSaved.emit(stepWithMeta);
              this.close();
            },
            error: () => {
              this.saving.set(false);
              this.messageService?.add({
                severity: 'error',
                summary: 'Creation Failed',
                detail: 'Could not attach step to the project on the server.',
              });
            },
          });
      } else {
        this.projectStepService?.addStep?.(pId, def.formCode, def.name, combinedData, 'completed', 100, targetOrder ?? undefined)
          ?.subscribe?.({
            next: (addedStep) => {
              this.saving.set(false);
              const assignedStepNumber =
                targetOrder !== undefined && targetOrder !== null
                  ? targetOrder
                  : addedStep.step_number || addedStep.step_order || nextStepNumber;
              const stepWithMeta = this.buildSavedStepResult(
                addedStep,
                addedStep,
                pId,
                def,
                combinedData,
                {
                  id: addedStep.id,
                  step_number: assignedStepNumber,
                  step_order: assignedStepNumber,
                },
              );
              if (stepWithMeta.id) {
                this.projectStepService?.registerStepInsertion?.(pId, stepWithMeta.id, targetOrder);
              }
              this.messageService?.add({
                severity: 'success',
                summary: 'Form Attached!',
                detail: `${def.name} has been added to the project pipeline.`,
              });
              this.stepSaved.emit(stepWithMeta);
              this.close();
            },
            error: () => {
              this.saving.set(false);
              this.messageService?.add({
                severity: 'error',
                summary: 'Creation Failed',
                detail: 'Could not attach step to the project on the server.',
              });
            },
          });
      }
    }
  }

  // ── DELETE OPERATION: Remove Step from Pipeline ─────────────────────
  promptDelete(): void {
    this.deleteConfirmVisible.set(true);
  }

  cancelDelete(): void {
    this.deleteConfirmVisible.set(false);
  }

  confirmDelete(): void {
    if (typeof this.deleting === 'function' && this.deleting()) return;

    const pId = this.projectId();
    const existingStep = this.step();
    if (!pId || !existingStep) return;

    const stepId = resolveStepEntityId(existingStep);
    const def = this.resolvedDef();
    if (stepId === null || !def) {
      this.deleteConfirmVisible.set(false);
      this.messageService.add({
        severity: 'error',
        summary: 'Delete Failed',
        detail: 'Could not remove step. Please try again.',
      });
      return;
    }

    this.deleting.set(true);

    this.formApiService
      .deleteEntry(def, pId, stepId)
      .pipe(finalize(() => this.deleting.set(false)))
      .subscribe({
        next: (deleted) => {
          if (deleted === false) {
            this.messageService.add({
              severity: 'error',
              summary: 'Delete Failed',
              detail: 'Could not remove step. Please try again.',
            });
            return;
          }
          this.deleteConfirmVisible.set(false);
          this.messageService.add({
            severity: 'info',
            summary: 'Step Removed',
            detail: `${existingStep.step_name} was removed from the project.`,
          });
          this.stepDeleted.emit(stepId);
          this.close();
        },
        error: () => {
          this.messageService.add({
            severity: 'error',
            summary: 'Delete Failed',
            detail: 'Could not remove step. Please try again.',
          });
        },
      });
  }

  isIntegerDaysField(key: string): boolean {
    const k = key.toLowerCase();
    return k.includes('validity') || k === 'delivery_period';
  }

  onNumberKeyDown(event: KeyboardEvent, fieldKey: string): void {
    const blockedKeys = this.isIntegerDaysField(fieldKey)
      ? ['e', 'E', '+', '-', '.']
      : ['e', 'E', '+', '-'];
    if (blockedKeys.includes(event.key)) {
      event.preventDefault();
    }
  }

  onNumberInput(event: Event, fieldKey: string): void {
    if (!this.isIntegerDaysField(fieldKey)) return;
    const input = event.target as HTMLInputElement;
    const digitsOnly = input.value.replace(/\D+/g, '');
    if (input.value !== digitsOnly) {
      input.value = digitsOnly;
      this.formGroup().get(fieldKey)?.setValue(digitsOnly ? Number(digitsOnly) : null, { emitEvent: false });
    }
  }

  close(): void {
    this.visible.set(false);
  }
}
