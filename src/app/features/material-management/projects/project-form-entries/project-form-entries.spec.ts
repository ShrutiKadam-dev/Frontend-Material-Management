import '@angular/compiler';
import { describe, expect, it, vi } from 'vitest';
import { of } from 'rxjs';
import { signal } from '@angular/core';

import { ProjectFormEntries, EntryDisplayField, COST_SHEET_CARD_COLUMNS } from './project-form-entries';
import { ProjectStep } from '../../../../core/models/project-step.model';
import { FORM_CATALOG, FormTableColumn, getFormDefinition } from '../../../../core/constants/form-catalog';
import { normalizeBackendEntityToStep } from '../../../../core/services/form-api';

describe('ProjectFormEntries Component', () => {
  const pqbDef = FORM_CATALOG.find((f) => f.formCode === 'FORM_01_PQB')!;

  const mockSteps: ProjectStep[] = [
    {
      id: 101,
      project_id: 5,
      step_number: 1,
      step_name: 'National Pre-Qualification Bid (PQB)',
      description: 'PQB Submission',
      status: 'completed',
      progress_percentage: 100,
      completed_at: '2026-09-20T10:00:00.000Z',
      form_code: 'FORM_01_PQB',
      data: {
        pqb_title: 'Turbine Overhaul',
        pqb_no: 'PQB-2026-01',
        items: [{ sr_no: 1, description: 'Parts', quantity: 5, total_amount: 5000 }],
        attachments: [{ file_name: 'pqb_specs.pdf', size: '2.4 MB' }],
        remarks: ['QA check passed'],
      },
      remarks: [],
    },
    {
      id: 102,
      project_id: 5,
      step_number: 1,
      step_name: 'National Pre-Qualification Bid (PQB) - Rev 2',
      description: 'PQB Revision',
      status: 'in_progress',
      progress_percentage: 50,
      completed_at: null,
      form_code: 'FORM_01_PQB',
      data: {
        pqb_title: 'Turbine Overhaul Rev 2',
        pqb_no: 'PQB-2026-02',
      },
      remarks: [],
    },
    {
      id: 201,
      project_id: 5,
      step_number: 2,
      step_name: 'Bid Document for PQB',
      description: 'Bid docs',
      status: 'pending',
      progress_percentage: 0,
      completed_at: null,
      form_code: 'FORM_02_PQB_BID_DOCUMENT',
      data: {},
      remarks: [],
    },
  ];

  const createComponent = (initialSteps: ProjectStep[] = mockSteps, code = 'FORM_01_PQB') => {
    const comp = Object.create(ProjectFormEntries.prototype);
    comp.projectId = signal(5);
    comp.formCode = signal(code);
    comp.project = signal(null);
    comp.customer = signal(null);
    comp.supplier = signal(null);
    comp.allSteps = signal(initialSteps);
    comp.loading = signal(false);
    comp.error = signal(null);
    comp.searchQuery = signal('');
    comp.dialogVisible = signal(false);
    comp.selectedStepForDialog = signal(null);
    comp.deleteConfirmVisible = signal(false);
    comp.stepToDelete = signal(null);
    comp.deleting = signal(false);
    comp.quickRemarkPending = signal(false);
    comp.openRemarksEntryIds = signal(new Set());
    comp.messageService = { add: vi.fn() };
    comp.formApiService = {
      deleteEntry: vi.fn().mockReturnValue(of(true)),
      getEntries: vi.fn().mockReturnValue(of([])),
      createEntry: vi.fn(),
      updateEntry: vi.fn(),
    };
    comp.projectStepService = {
      removeStep: vi.fn().mockReturnValue(of(true)),
      updateStep: vi.fn(),
      addStep: vi.fn(),
    };

    comp.formDefinition = () => {
      const c = comp.formCode();
      return getFormDefinition(c) || null;
    };

    comp.tableColumns = () => {
      const def = comp.formDefinition();
      return def?.tableConfig?.columns || [];
    };

    comp.entries = () => {
      const def = comp.formDefinition();
      const rawCode = (comp.formCode() || '').toLowerCase();
      return comp.allSteps().filter(
        (s: ProjectStep) =>
          (s.form_code || '').toLowerCase() === rawCode ||
          s.step_number === def?.id,
      );
    };

    comp.filteredEntries = () => {
      const q = comp.searchQuery().trim().toLowerCase();
      const list = comp.entries();
      if (!q) return list;
      return list.filter(
        (s: ProjectStep) =>
          String(s.id).includes(q) ||
          (s.step_name || '').toLowerCase().includes(q) ||
          (s.data && JSON.stringify(s.data).toLowerCase().includes(q)),
      );
    };

    return comp;
  };

  it('should resolve formDefinition correctly by formCode', () => {
    const comp = createComponent();
    const def = comp.formDefinition();
    expect(def).toBeDefined();
    expect(def?.formCode).toBe('FORM_01_PQB');
    expect(def?.name).toBe('National Pre-Qualification Bid (PQB)');
  });

  it('should filter entries belonging to this specific form', () => {
    const comp = createComponent();
    const entries = comp.entries();
    expect(entries).toHaveLength(2);
    expect(entries[0].id).toBe(101);
    expect(entries[1].id).toBe(102);
  });

  it('should filter entries based on search query', () => {
    const comp = createComponent();

    // Search by title in data
    comp.searchQuery.set('Rev 2');
    let filtered = comp.filteredEntries();
    expect(filtered).toHaveLength(1);
    expect(filtered[0].id).toBe(102);

    // Search by ID
    comp.searchQuery.set('101');
    filtered = comp.filteredEntries();
    expect(filtered).toHaveLength(1);
    expect(filtered[0].id).toBe(101);

    // Empty search returns all
    comp.searchQuery.set('');
    filtered = comp.filteredEntries();
    expect(filtered).toHaveLength(2);
  });

  it('should open create and edit dialogs with correct state', () => {
    const comp = createComponent();

    // Open create dialog
    comp.openCreateDialog();
    expect(comp.dialogVisible()).toBe(true);
    expect(comp.selectedStepForDialog()).toBeNull();

    // Open edit dialog
    comp.openEditDialog(mockSteps[0]);
    expect(comp.dialogVisible()).toBe(true);
    expect(comp.selectedStepForDialog()).toBe(mockSteps[0]);
  });

  it('should update state when onStepSaved is called', () => {
    const comp = createComponent();
    let stepsList = [...mockSteps];
    comp.allSteps = {
      update: vi.fn((fn: (s: ProjectStep[]) => ProjectStep[]) => {
        stepsList = fn(stepsList);
      }),
    };

    const newStep: ProjectStep = {
      id: 103,
      project_id: 5,
      step_number: 1,
      step_name: 'National Pre-Qualification Bid (PQB) - Rev 3',
      description: 'PQB Revision 3',
      status: 'in_progress',
      progress_percentage: 20,
      completed_at: null,
      form_code: 'FORM_01_PQB',
      data: {},
      remarks: [],
    };

    comp.onStepSaved(newStep);
    expect(comp.allSteps.update).toHaveBeenCalled();
    expect(stepsList).toHaveLength(4);
    expect(comp.messageService.add).toHaveBeenCalled();
    expect(comp.dialogVisible()).toBe(false);
  });

  it('should delete entry when executeDelete is called', () => {
    const comp = createComponent();
    let stepsList = [...mockSteps];
    comp.allSteps = {
      update: vi.fn((fn: (s: ProjectStep[]) => ProjectStep[]) => {
        stepsList = fn(stepsList);
      }),
    };
    comp.stepToDelete.set(mockSteps[0]);

    comp.executeDelete();
    expect(comp.formApiService.deleteEntry).toHaveBeenCalledWith(expect.anything(), 5, 101);
    expect(comp.allSteps.update).toHaveBeenCalled();
    expect(stepsList.some((s) => s.id === 101)).toBe(false);
    expect(comp.messageService.add).toHaveBeenCalled();
    expect(comp.deleteConfirmVisible()).toBe(false);
  });

  it('should extract display fields, line items, and attachments from entry', () => {
    const comp = createComponent();

    const fields = comp.getDisplayFields(mockSteps[0]);
    expect(fields.length).toBeGreaterThan(0);
    expect(fields.some((f: EntryDisplayField) => f.label === 'PQB Title' && f.value === 'Turbine Overhaul')).toBe(true);

    const items = comp.getTableItems(mockSteps[0]);
    expect(items).toHaveLength(1);
    expect(items[0]['description']).toBe('Parts');

    const atts = comp.getEntryAttachments(mockSteps[0]);
    expect(atts).toHaveLength(1);
    expect(atts[0].name).toBe('pqb_specs.pdf');
  });

  it('should format and align commercial specification fields in 4-column rectilinear order', () => {
    const comp = createComponent([], 'FORM_13_PAC_TENDER');
    const tenderStep: ProjectStep = {
      id: 501,
      project_id: 5,
      step_number: 13,
      step_name: 'PAC Tender',
      description: 'PAC Tender enquiry',
      progress_percentage: 50,
      completed_at: null,
      status: 'in_progress',
      form_code: 'FORM_13_PAC_TENDER',
      data: {
        tender_title: 'PROCUREMENT OF MECHANICAL SPARES FOR REWINDER SECTION',
        closing_date_time: '2025-12-17T14:30:00',
        opening_date_time: '2025-12-17T15:00:00',
        validity: '90 Days',
        delivery_terms: 'FOR',
        delivery_period: '12 MONTHS',
        warranty_period: '12 Months',
        payment_terms:
          '100% PAYMENT WILL BE MADE AFTER RECEIPT AND ACCEPTANCE OF MATERIAL AND ON PRODUCTION OF ALL REQUIRED DOCUMENTS BY SUPPLIER AT OUR SITE THROUGH RTGS/NEFT ONLY',
      },
      remarks: [],
    };

    const fields = comp.getDisplayFields(tenderStep);
    expect(fields).toHaveLength(8);

    // Row 1: Title (colSpan 4)
    expect(fields[0].key).toBe('tender_title');
    expect(fields[0].colSpan).toBe(4);
    expect(fields[0].isTitle).toBe(true);

    // Row 2: Milestones Closing & Opening (colSpan 2 each, 2 + 2 = 4)
    expect(fields[1].key).toBe('closing_date_time');
    expect(fields[1].colSpan).toBe(2);
    expect(fields[2].key).toBe('opening_date_time');
    expect(fields[2].colSpan).toBe(2);

    // Row 3: Compact pills (colSpan 1 each, 1 + 1 + 1 + 1 = 4)
    expect(fields[3].key).toBe('validity');
    expect(fields[3].colSpan).toBe(1);
    expect(fields[3].isPill).toBe(true);
    expect(fields[3].icon).toBe('pi pi-hourglass');

    expect(fields[4].key).toBe('delivery_terms');
    expect(fields[4].colSpan).toBe(1);
    expect(fields[4].isPill).toBe(true);

    expect(fields[5].key).toBe('delivery_period');
    expect(fields[5].colSpan).toBe(1);
    expect(fields[5].isPill).toBe(true);

    expect(fields[6].key).toBe('warranty_period');
    expect(fields[6].colSpan).toBe(1);
    expect(fields[6].isPill).toBe(true);
    expect(fields[6].icon).toBe('pi pi-shield');

    // Row 4: Commercial Clause (colSpan 4)
    expect(fields[7].key).toBe('payment_terms');
    expect(fields[7].colSpan).toBe(4);
    expect(fields[7].isClause).toBe(true);
  });

  it('should detect whether an entry has specifications or attachments', () => {
    const compEmpty = createComponent([], 'FORM_13_PAC_TENDER');
    const emptyStep: ProjectStep = {
      id: 999,
      project_id: 5,
      step_number: 1,
      step_name: 'Query from Customer',
      description: 'Customer inquiry',
      progress_percentage: 0,
      completed_at: null,
      status: 'pending',
      form_code: 'FORM_01_PQB',
      data: {},
      remarks: [],
    };
    expect(compEmpty.hasSpecsOrAttachments(emptyStep)).toBe(false);

    const compPqb = createComponent([], 'FORM_01_PQB');
    const stepWithSpecs: ProjectStep = {
      ...emptyStep,
      data: { pqb_title: 'Turbine Overhaul' },
    };
    expect(compPqb.hasSpecsOrAttachments(stepWithSpecs)).toBe(true);
  });

  it('should support formatters, status labels, and date extraction', () => {
    const comp = createComponent();

    expect(comp.statusLabel('completed')).toBe('Completed');
    expect(comp.statusLabel('in_progress')).toBe('In Progress');
    expect(comp.statusLabel('pending')).toBe('Pending');

    expect(comp.statusIcon('completed')).toBe('pi-check-circle');
    expect(comp.statusIcon('in_progress')).toBe('pi-spin pi-spinner');

    expect(comp.getFileIcon('document.pdf')).toBe('pi pi-file-pdf');
    expect(comp.getFileIcon('sheet.xlsx')).toBe('pi pi-file-excel');
    expect(comp.getFileIcon('image.png')).toBe('pi pi-image');

    expect(comp.getRemarkInitials('Shruti Kadam')).toBe('SK');
    expect(comp.getRemarkInitials('')).toBe('TM');
  });

  it('should compute tableColumns, formStepNumber, and formCategory', () => {
    const comp = createComponent();
    comp.formStepNumber = () => {
      const def = comp.formDefinition();
      return def ? ('0' + def.id).slice(-2) : '—';
    };
    comp.formCategory = () => comp.formDefinition()?.category || 'Project Pipeline';
    comp.tableColumns = () => {
      const def = comp.formDefinition();
      return def?.tableConfig?.columns || [];
    };

    expect(comp.formStepNumber()).toBe('01');
    expect(comp.formCategory()).toBe('Pre-Bidding & Tenders');
    const cols = comp.tableColumns();
    expect(cols.length).toBeGreaterThan(0);
    expect(cols.some((c: FormTableColumn) => c.key === 'description')).toBe(true);
  });

  it('should format cell values properly for table rendering', () => {
    const comp = createComponent();
    const row = {
      sr_no: 3,
      description: 'Stainless Steel Fasteners',
      quantity: 50,
      total_amount: 12500,
    };

    const srCol = { key: 'sr_no', label: '#', type: 'number' as const };
    const descCol = { key: 'description', label: 'Description', type: 'text' as const };
    const curCol = { key: 'total_amount', label: 'Total', type: 'currency' as const };

    expect(comp.formatCellValue(row, srCol, 2)).toBe('3');
    expect(comp.formatCellValue(row, descCol, 2)).toBe('Stainless Steel Fasteners');
    expect(comp.formatCellValue(row, curCol, 2)).toContain('12,500');
  });

  it('should calculate and format table total amount', () => {
    const comp = createComponent();
    const total = comp.calculateTableTotal(mockSteps[0]);
    expect(total).toBe(5000);

    const formatted = comp.getTableTotalFormatted(mockSteps[0]);
    expect(formatted).toContain('5,000');
  });

  it('should handle attachment download feedback', () => {
    const comp = createComponent();
    comp.downloadAttachment({ name: 'specs.pdf', size: '1.2 MB' });
    expect(comp.messageService.add).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'info',
        summary: 'Document Download',
      }),
    );
  });

  it('should load preview blob and open document in a new browser tab without a modal popup', () => {
    const comp = createComponent();
    const pdfBlob = new Blob(['%PDF-1.4'], { type: 'application/pdf' });
    comp.attachmentService = {
      getPreviewKind: vi.fn().mockReturnValue('pdf'),
      loadPreviewBlob: vi.fn().mockReturnValue(of(pdfBlob)),
      loadDownloadBlob: vi.fn().mockReturnValue(of(pdfBlob)),
      triggerBlobDownload: vi.fn(),
    };

    const createUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-preview-url');
    const fakeTab = {
      closed: false,
      opener: window,
      document: { title: '', body: { innerHTML: '' } },
      location: { replace: vi.fn() },
      close: vi.fn(),
    } as unknown as Window;
    const openSpy = vi.spyOn(window, 'open').mockReturnValue(fakeTab);

    comp.previewAttachment({
      id: 77,
      name: 'tender_specs.pdf',
      size: '240 KB',
      contentType: 'application/pdf',
    });

    expect(comp.attachmentService.loadPreviewBlob).toHaveBeenCalledWith(
      expect.objectContaining({ id: 77, name: 'tender_specs.pdf' }),
    );
    expect(openSpy).toHaveBeenCalledWith('', '_blank');
    expect((fakeTab.location.replace as ReturnType<typeof vi.fn>)).toHaveBeenCalledWith('blob:mock-preview-url');

    openSpy.mockRestore();
    createUrlSpy.mockRestore();
  });

  it('should trigger real blob download when attachment has an ID and attachment service is available', () => {
    const comp = createComponent();
    const pdfBlob = new Blob(['%PDF-1.4'], { type: 'application/pdf' });
    comp.attachmentService = {
      loadDownloadBlob: vi.fn().mockReturnValue(of(pdfBlob)),
      triggerBlobDownload: vi.fn(),
    };

    comp.downloadAttachment({
      id: 88,
      name: 'po_signed.pdf',
      size: '512 KB',
    });

    expect(comp.attachmentService.loadDownloadBlob).toHaveBeenCalledWith(
      expect.objectContaining({ id: 88, name: 'po_signed.pdf' }),
    );
    expect(comp.attachmentService.triggerBlobDownload).toHaveBeenCalledWith(pdfBlob, 'po_signed.pdf');
    expect(comp.messageService.add).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'success',
        summary: 'Document Downloaded',
      }),
    );
  });

  it('should toggle remarks panel visibility for entries', () => {
    const comp = createComponent();
    expect(comp.isRemarksOpen(101)).toBe(false);

    comp.toggleRemarks(101);
    expect(comp.isRemarksOpen(101)).toBe(true);

    comp.toggleRemarks(101);
    expect(comp.isRemarksOpen(101)).toBe(false);
  });

  it('should filter out ghost empty rows in getTableItems', () => {
    const comp = createComponent();
    const entryWithGhostRow: ProjectStep = {
      id: 301,
      project_id: 5,
      step_number: 1,
      step_name: 'National Pre-Qualification Bid (PQB)',
      description: 'PQB Submission',
      status: 'in_progress',
      progress_percentage: 50,
      completed_at: null,
      form_code: 'FORM_01_PQB',
      data: {
        pqb_title: 'Turbine Overhaul',
        items: [{ sr_no: 1, description: '', quantity: '', unit: '', unit_price: '' }],
      },
      remarks: [],
    };

    const items = comp.getTableItems(entryWithGhostRow);
    expect(items.length).toBe(0);
  });

  describe('Cost Sheet Visualization & Domain Presentation', () => {
    it('should identify cost sheet form and compute isCostSheet', () => {
      const comp = createComponent([], 'FORM_10_COST_SHEET');
      comp.isCostSheet = () => {
        const def = comp.formDefinition();
        return def?.formCode === 'FORM_10_COST_SHEET';
      };
      expect(comp.isCostSheet()).toBe(true);

      const nonCsComp = createComponent([], 'FORM_01_PQB');
      nonCsComp.isCostSheet = () => {
        const def = nonCsComp.formDefinition();
        return def?.formCode === 'FORM_10_COST_SHEET';
      };
      expect(nonCsComp.isCostSheet()).toBe(false);
    });

    it('should parse the exact backend /api/v1/cost-sheets payload in getCostSheetData', () => {
      const comp = createComponent([], 'FORM_10_COST_SHEET');
      const rawPayload = {
        id: 19,
        project_id: 19,
        step_number: 4,
        step_name: 'Cost Sheet',
        title: 'etrt',
        status: 'Draft',
        versionNumber: 1,
        hasRateIncrease: false,
        createdAt: '2026-10-27T12:35:26.257965+05:30',
        updatedAt: '2026-10-27T12:35:26.257965+05:30',
        grandTotalInclGst: 0.0,
        totalSellingPriceExclGst: 0.0,
        totalGst: 0.0,
        totalPriceInr: 0.0,
        cumulativeProjectCostInr: 0.0,
        globalParams: {
          defaultCustomsDutyRate: 7,
          eurToInr: 6.0,
          financeChargesRate: 6,
          gstRate: 8,
          igstRate: 45,
          insuranceFreightRate: 3,
          marginRate: 8,
          transportationRate: 8,
        },
        output: {
          columnTotals: {
            customsDutyInr: 0.0,
            financingChargesInr: 0.0,
            igstInr: 0.0,
            insuranceFreightEur: 0.0,
            insuranceFreightInr: 0.0,
            landedCostEur: 0.0,
            landedCostInr: 0.0,
            lessIgstInr: 0.0,
            marginInr: 0.0,
            sellingPriceExclGst: 0.0,
            sellingPriceInclGst: 0.0,
            totalCostInr: 0.0,
            totalPriceEur: 0.0,
            totalPriceInr: 0.0,
            transportationInr: 0.0,
          },
          globalParams: {
            defaultCustomsDutyRate: 7,
            eurToInr: 6.0,
            financeChargesRate: 6,
            gstRate: 8,
            igstRate: 45,
            insuranceFreightRate: 3,
            marginRate: 8,
            transportationRate: 8,
          },
          grandTotalInclGst: 0.0,
          items: [],
          totalGst: 0.0,
          totalSellingPriceExclGst: 0.0,
        },
        data: {
          title: 'etrt',
          globalParams: {
            defaultCustomsDutyRate: 7,
            eurToInr: 6.0,
            financeChargesRate: 6,
            gstRate: 8,
            igstRate: 45,
            insuranceFreightRate: 3,
            marginRate: 8,
            transportationRate: 8,
          },
          output: {
            columnTotals: {
              customsDutyInr: 0.0,
              financingChargesInr: 0.0,
              igstInr: 0.0,
              insuranceFreightEur: 0.0,
              insuranceFreightInr: 0.0,
              landedCostEur: 0.0,
              landedCostInr: 0.0,
              lessIgstInr: 0.0,
              marginInr: 0.0,
              sellingPriceExclGst: 0.0,
              sellingPriceInclGst: 0.0,
              totalCostInr: 0.0,
              totalPriceEur: 0.0,
              totalPriceInr: 0.0,
              transportationInr: 0.0,
            },
          },
        },
        items: [],
        remarks: [],
      } as unknown as ProjectStep;

      const cs = comp.getCostSheetData(rawPayload);
      expect(cs.id).toBe(19);
      expect(cs.title).toBe('etrt');
      expect(cs.status).toBe('Draft');
      expect(cs.versionNumber).toBe(1);
      expect(cs.hasRateIncrease).toBe(false);
      expect(cs.globalParams.eurToInr).toBe(6.0);
      expect(cs.globalParams.insuranceFreightRate).toBe(3);
      expect(cs.globalParams.defaultCustomsDutyRate).toBe(7);
      expect(cs.globalParams.igstRate).toBe(45);
      expect(cs.globalParams.transportationRate).toBe(8);
      expect(cs.globalParams.financeChargesRate).toBe(6);
      expect(cs.globalParams.marginRate).toBe(8);
      expect(cs.globalParams.gstRate).toBe(8);
      expect(cs.items).toEqual([]);
    });

    it('should generate matrix rows with complete calculation structure', () => {
      const comp = createComponent([], 'FORM_10_COST_SHEET');
      const cs = comp.getCostSheetData({
        id: 19,
        step_number: 4,
        data: {
          globalParams: {
            eurToInr: 90.5,
            insuranceFreightRate: 3,
            defaultCustomsDutyRate: 7.5,
            marginRate: 15,
            gstRate: 18,
          },
          output: {
            columnTotals: {
              totalPriceEur: 1000,
              totalPriceInr: 90500,
              insuranceFreightInr: 2715,
              customsDutyInr: 6991,
              landedCostInr: 100206,
              totalCostInr: 105000,
              marginInr: 15750,
              sellingPriceExclGst: 120750,
              igstInr: 21735,
              sellingPriceInclGst: 142485,
            },
          },
          grandTotalInclGst: 142485,
          totalSellingPriceExclGst: 120750,
          totalGst: 21735,
        },
      } as unknown as ProjectStep);

      const rows = comp.getCostSheetMatrixRows(cs);
      expect(rows.length).toBe(11);
      expect(rows[0].label).toBe('Base Item / Supply Price');
      expect(rows[0].eurValue).toBe(1000);
      expect(rows[0].inrValue).toBe(90500);

      const totalRow = rows.find((r: { isTotal?: boolean }) => r.isTotal);
      expect(totalRow).toBeDefined();
      expect(totalRow?.label).toBe('Grand Total (Incl. GST)');
      expect(totalRow?.inrValue).toBe(142485);
    });

    it('should format currency correctly in INR and EUR', () => {
      const comp = createComponent([], 'FORM_10_COST_SHEET');
      const inrStr = comp.formatCurrency(50000, 'INR');
      expect(inrStr).toContain('50,000');
      expect(inrStr).toContain('₹');

      const eurStr = comp.formatCurrency(1200, 'EUR');
      expect(eurStr).toContain('1,200');
      expect(eurStr).toContain('€');

      // Test icon and cell formatting for EUR
      expect(comp.getFieldIcon('total_amount_eur', 'currency')).toBe('pi pi-euro');
      const formattedCell = comp.formatCellValue(
        { price_per_unit_eur: 450 },
        { key: 'price_per_unit_eur', label: 'Price (€)', type: 'currency' },
        0,
      );
      expect(formattedCell).toContain('€');
      expect(formattedCell).toContain('450.00');
    });

    it('should generate commercial parameters table rows with all 8 cost parameters', () => {
      const comp = createComponent([], 'FORM_10_COST_SHEET');
      const cs = comp.getCostSheetData({
        id: 19,
        step_number: 4,
        data: {
          globalParams: {
            eurToInr: 6.0,
            insuranceFreightRate: 3,
            defaultCustomsDutyRate: 7,
            igstRate: 45,
            transportationRate: 8,
            financeChargesRate: 6,
            marginRate: 8,
            gstRate: 8,
          },
          output: {
            columnTotals: {
              totalPriceInr: 600,
              insuranceFreightInr: 18,
              customsDutyInr: 42,
              transportationInr: 48,
              financingChargesInr: 36,
              marginInr: 56,
              igstInr: 270,
            },
          },
        },
      } as unknown as ProjectStep);

      const paramRows = comp.getCostSheetParamRows(cs);
      expect(paramRows.length).toBe(8);
      expect(paramRows[0].parameter).toBe('EUR / INR Forex Rate');
      expect(paramRows[0].rateDisplay).toBe('€1 = ₹6');
      expect(paramRows[0].amountInr).toBe(600);
      expect(paramRows[1].parameter).toBe('Freight & Transit Insurance');
      expect(paramRows[1].rateDisplay).toBe('3%');
      expect(paramRows[2].parameter).toBe('Customs Duty (CD)');
      expect(paramRows[2].rateDisplay).toBe('7%');
      expect(paramRows[3].parameter).toBe('Import IGST');
      expect(paramRows[3].rateDisplay).toBe('45%');
      expect(paramRows[4].parameter).toBe('Inland Transportation');
      expect(paramRows[4].rateDisplay).toBe('8%');
      expect(paramRows[5].parameter).toBe('Financing Charges & LC Buffer');
      expect(paramRows[5].rateDisplay).toBe('6%');
      expect(paramRows[6].parameter).toBe('Commercial Profit Margin');
      expect(paramRows[6].rateDisplay).toBe('8%');
      expect(paramRows[6].isHighlight).toBe(true);
      expect(paramRows[7].parameter).toBe('Domestic Output GST');
      expect(paramRows[7].rateDisplay).toBe('8%');
    });

    it('should bind all Cost Sheet Line Items & Landed Cost Breakdown columns from GET response with camelCase output.items', () => {
      const comp = createComponent([], 'FORM_10_COST_SHEET');
      comp.isCostSheet = () => true;
      const costSheetDef = getFormDefinition('FORM_10_COST_SHEET')!;

      const backendResponse = {
        id: 23,
        project_id: 25,
        project_title: '2MM NCB SPM 10/26',
        title: '2MM NCB SPM 10/26',
        status: 'completed',
        versionNumber: 1,
        hasRateIncrease: false,
        createdAt: '2026-12-01T12:10:42.200480+05:30',
        updatedAt: '2026-12-01T12:10:42.200480+05:30',
        grandTotalInclGst: 6575772.798454503,
        totalSellingPriceExclGst: 6322858.460052406,
        totalGst: 252914.33840209624,
        totalPriceInr: 1850688.0,
        cumulativeProjectCostInr: 4844561.85502249,
        total_amount_eur: 154224.0,
        globalParams: {
          defaultCustomsDutyRate: 3,
          eurToInr: 12.0,
          financeChargesRate: 32,
          gstRate: 4,
          igstRate: 2,
          insuranceFreightRate: 43,
          marginRate: 32,
          transportationRate: 32,
        },
        items: [
          {
            id: 272,
            sr_no: 1,
            description: 'fdhgdhdh',
            item_code: 'fdh',
            price_per_unit_eur: 4536.0,
            price_per_unit_inr: 54432.0,
            quantity: 34.0,
            total_price_eur: 154224.0,
            total_price_inr: 1850688.0,
          },
        ],
        output: {
          columnTotals: {
            customsDutyInr: 79394.5152,
            financingChargesInr: 1174439.2375812095,
            igstInr: 54517.567104,
            insuranceFreightEur: 66316.32,
            insuranceFreightInr: 795795.84,
            landedCostEur: 220540.32,
            landedCostInr: 2646483.84,
            lessIgstInr: 4790044.287918489,
            marginInr: 1532814.1721339168,
            sellingPriceExclGst: 6322858.460052406,
            sellingPriceInclGst: 6575772.798454503,
            totalCostInr: 4844561.85502249,
            totalPriceEur: 154224.0,
            totalPriceInr: 1850688.0,
            transportationInr: 889726.69513728,
          },
          items: [
            {
              customsDutyInr: 79394.5152,
              customsDutyRate: null,
              financingChargesInr: 1174439.2375812095,
              igstInr: 54517.567104,
              insuranceFreightEur: 66316.32,
              insuranceFreightInr: 795795.84,
              itemCode: 'fdh',
              itemDescription: 'fdhgdhdh',
              landedCostEur: 220540.32,
              landedCostInr: 2646483.84,
              lessIgstInr: 4790044.287918489,
              marginInr: 1532814.1721339168,
              pricePerUnitEur: 4536.0,
              pricePerUnitInr: 54432.0,
              quantity: 34.0,
              sellingPriceExclGst: 6322858.460052406,
              sellingPriceInclGst: 6575772.798454503,
              totalCostInr: 4844561.85502249,
              totalPriceEur: 154224.0,
              totalPriceInr: 1850688.0,
              transportationInr: 889726.69513728,
            },
          ],
        },
        remarks: [],
      };

      const normalizedStep = normalizeBackendEntityToStep(backendResponse, costSheetDef, 25);
      expect(normalizedStep.created_at).toBe('2026-12-01T12:10:42.200480+05:30');
      // Editable form items remain in snake_case without key translation
      const formItems = normalizedStep.data?.['items'] as Array<Record<string, unknown>>;
      expect(formItems[0]['description']).toBe('fdhgdhdh');
      expect(formItems[0]['item_code']).toBe('fdh');
      expect(formItems[0]['price_per_unit_eur']).toBe(4536.0);

      // Card breakdown binds directly to output.items camelCase keys without conversion
      const cs = comp.getCostSheetData(normalizedStep);
      expect(cs.items.length).toBe(1);
      expect(comp.getEntryTableColumns(normalizedStep)).toBe(COST_SHEET_CARD_COLUMNS);

      const row = cs.items[0];
      for (const col of COST_SHEET_CARD_COLUMNS) {
        expect(comp.formatCellValue(row, col, 0, normalizedStep)).not.toBe('—');
      }

      expect(row['itemDescription']).toBe('fdhgdhdh');
      expect(row['itemCode']).toBe('fdh');
      expect(row['pricePerUnitEur']).toBe(4536.0);
      expect(row['quantity']).toBe(34.0);
      expect(row['totalPriceEur']).toBe(154224.0);
      expect(row['insuranceFreightEur']).toBe(66316.32);
      expect(row['landedCostEur']).toBe(220540.32);
      expect(row['landedCostInr']).toBe(2646483.84);
      expect(row['customsDutyInr']).toBe(79394.5152);
      expect(row['igstInr']).toBe(54517.567104);
      expect(row['transportationInr']).toBe(889726.69513728);
      expect(row['financingChargesInr']).toBe(1174439.2375812095);
      expect(row['totalCostInr']).toBe(4844561.85502249);
      expect(row['lessIgstInr']).toBe(4790044.287918489);
      expect(row['marginInr']).toBe(1532814.1721339168);
      expect(row['sellingPriceExclGst']).toBe(6322858.460052406);
      expect(row['sellingPriceInclGst']).toBe(6575772.798454503);

      // Raw un-normalized Cost Sheet payload also binds directly
      const rawCs = comp.getCostSheetData(backendResponse as unknown as ProjectStep);
      expect(rawCs.items.length).toBe(1);
      for (const col of COST_SHEET_CARD_COLUMNS) {
        expect(comp.formatCellValue(rawCs.items[0], col, 0, backendResponse as unknown as ProjectStep)).not.toBe('—');
      }

      // Draft Cost Sheet without output.items falls back to form tableConfig.columns (snake_case)
      const draftStep = normalizeBackendEntityToStep(
        { id: 24, project_id: 25, items: backendResponse.items },
        costSheetDef,
        25,
      );
      expect(comp.getEntryTableColumns(draftStep)).toEqual(costSheetDef.tableConfig!.columns);
      expect(comp.getTableItems(draftStep)[0]['description']).toBe('fdhgdhdh');
    });

    it('should calculate and format table totals including and excluding GST when GST is configured', () => {
      const comp = createComponent();
      const taxInvoiceDef = FORM_CATALOG.find((f) => f.formCode === 'FORM_26_TAX_INVOICE_CUSTOMER');
      comp.formDefinition = () => taxInvoiceDef || null;

      const invoiceStep: ProjectStep = {
        id: 701,
        project_id: 5,
        step_number: 26,
        step_name: 'Customer Tax Invoice',
        description: 'Customer Tax Invoice',
        status: 'completed',
        progress_percentage: 100,
        completed_at: '2026-10-20',
        form_code: 'FORM_26_TAX_INVOICE_CUSTOMER',
        data: {
          gst_rate_pct: 18,
          items: [
            { sr_no: 1, description: 'Service Item 1', quantity: 2, unit_price: 5000, total_amount: 10000 },
            { sr_no: 2, description: 'Service Item 2', quantity: 1, unit_price: 10000, total_amount: 10000 },
          ],
        },
        remarks: [],
      };

      expect(comp.hasEntryGst(invoiceStep)).toBe(true);
      expect(comp.getEntryGstRate(invoiceStep)).toBe(18);

      const totals = comp.getEntryTotals(invoiceStep);
      expect(totals).not.toBeNull();
      expect(totals?.total_net_amount).toBe(20000);
      expect(totals?.gst_rate).toBe(18);
      expect(totals?.gst_amount).toBe(3600);
      expect(totals?.total_gross_amount).toBe(23600);
      expect(totals?.has_gst).toBe(true);

      expect(comp.getTableNetTotalFormatted(invoiceStep)).toContain('20,000');
      expect(comp.getTableGstAmountFormatted(invoiceStep)).toContain('3,600');
      expect(comp.getTableGrossTotalFormatted(invoiceStep)).toContain('23,600');
    });

    it('should fallback total_gross_amount to total_net_amount when no GST is present', () => {
      const comp = createComponent();
      comp.formDefinition = () => pqbDef;

      const stepWithoutGst: ProjectStep = {
        id: 801,
        project_id: 5,
        step_number: 1,
        step_name: 'PQB Step',
        description: 'PQB Step',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_01_PQB',
        data: {
          items: [
            { sr_no: 1, description: 'Item A', quantity: 10, total_amount: 5000 },
          ],
        },
        remarks: [],
      };

      expect(comp.hasEntryGst(stepWithoutGst)).toBe(false);
      const totals = comp.getEntryTotals(stepWithoutGst);
      expect(totals?.total_net_amount).toBe(5000);
      expect(totals?.total_gross_amount).toBe(5000);
      expect(totals?.has_gst).toBe(false);
    });
  });

  describe('Dynamic Currency Handling in Entry Card and Table', () => {
    it('should determine correct icon and currency symbol based on entry data', () => {
      const comp = createComponent();

      // USD
      expect(comp.getFieldIcon('quotation_value', 'currency', { currency: 'USD' })).toBe('pi pi-dollar');
      expect(comp.getFieldIcon('quotation_value', 'currency', { quotation_value: '$ 32,434.00' })).toBe('pi pi-dollar');

      // EUR
      expect(comp.getFieldIcon('quotation_value', 'currency', { currency: 'EUR' })).toBe('pi pi-euro');
      expect(comp.getFieldIcon('quotation_value', 'currency', { quotation_value: '€ 15,000.00' })).toBe('pi pi-euro');

      // GBP
      expect(comp.getFieldIcon('quotation_value', 'currency', { currency: 'GBP' })).toBe('pi pi-pound');
      expect(comp.getFieldIcon('quotation_value', 'currency', { quotation_value: '£ 8,500.00' })).toBe('pi pi-pound');

      // INR default
      expect(comp.getFieldIcon('quotation_value', 'currency', { currency: 'INR' })).toBe('pi pi-indian-rupee');
      expect(comp.getFieldIcon('quotation_value', 'currency', {})).toBe('pi pi-indian-rupee');

      // Custom currency like AED
      expect(comp.getFieldIcon('quotation_value', 'currency', { currency: 'AED' })).toBe('pi pi-money-bill');
    });

    it('should format quotation value and display pi-dollar icon in getDisplayFields for USD supplier quotation', () => {
      const comp = createComponent([], 'FORM_11_SUPPLIER_QUOTATION');
      const suppDef = FORM_CATALOG.find((f) => f.formCode === 'FORM_11_SUPPLIER_QUOTATION')!;
      comp.formDefinition = () => suppDef;

      const usdStep: ProjectStep = {
        id: 901,
        project_id: 5,
        step_number: 11,
        step_name: 'Quotation from Supplier',
        description: 'Supplier Quote',
        status: 'completed',
        progress_percentage: 100,
        completed_at: '2026-10-15T12:00:00.000Z',
        form_code: 'FORM_11_SUPPLIER_QUOTATION',
        data: {
          supplier_name: 'Acme Turbines LLC',
          quotation_value: 32434,
          currency: 'USD',
          items: [
            { sr_no: 1, description: 'Turbine Blade', unit: 'Pcs', quantity: 2, unit_price: 16217, total_amount: 32434 },
          ],
        },
        remarks: [],
      };

      const fields = comp.getDisplayFields(usdStep);
      const qvField = fields.find((f: EntryDisplayField) => f.key === 'quotation_value');

      expect(qvField).toBeDefined();
      expect(qvField?.icon).toBe('pi pi-dollar');
      expect(qvField?.currencySymbol).toBe('$');
      expect(qvField?.value).toContain('$');
      expect(qvField?.value).toContain('32,434.00');
    });

    it('should dynamically update line-item table columns with selected currency symbol', () => {
      const comp = createComponent([], 'FORM_11_SUPPLIER_QUOTATION');
      const suppDef = FORM_CATALOG.find((f) => f.formCode === 'FORM_11_SUPPLIER_QUOTATION')!;
      comp.formDefinition = () => suppDef;

      const usdStep: ProjectStep = {
        id: 902,
        project_id: 5,
        step_number: 11,
        step_name: 'Quotation from Supplier',
        description: 'Supplier Quote',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_11_SUPPLIER_QUOTATION',
        data: {
          quotation_value: 'USD 50000',
          currency: 'USD',
        },
        remarks: [],
      };

      const cols = comp.getEntryTableColumns(usdStep);
      const unitPriceCol = cols.find((c: FormTableColumn) => c.key === 'unit_price');
      const totalAmountCol = cols.find((c: FormTableColumn) => c.key === 'total_amount');

      expect(unitPriceCol?.label).toBe('Unit Price ($)');
      expect(totalAmountCol?.label).toBe('Total Amount ($)');
    });

    it('should format table cells and totals using the entry currency', () => {
      const comp = createComponent([], 'FORM_11_SUPPLIER_QUOTATION');
      const suppDef = FORM_CATALOG.find((f) => f.formCode === 'FORM_11_SUPPLIER_QUOTATION')!;
      comp.formDefinition = () => suppDef;

      const eurStep: ProjectStep = {
        id: 903,
        project_id: 5,
        step_number: 11,
        step_name: 'Quotation from Supplier',
        description: 'Supplier Quote EUR',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_11_SUPPLIER_QUOTATION',
        data: {
          currency: 'EUR',
          items: [
            { sr_no: 1, description: 'Inverter', unit: 'Sets', quantity: 2, unit_price: 5000, total_amount: 10000 },
          ],
        },
        remarks: [],
      };

      const cols = comp.getEntryTableColumns(eurStep);
      const unitPriceCol = cols.find((c: FormTableColumn) => c.key === 'unit_price')!;
      const totalCol = cols.find((c: FormTableColumn) => c.key === 'total_amount')!;

      const items = (eurStep.data as Record<string, any>)?.['items'] as any[];
      const formattedUnitPrice = comp.formatCellValue(items[0], unitPriceCol, 0, eurStep);
      const formattedTotal = comp.formatCellValue(items[0], totalCol, 0, eurStep);

      expect(formattedUnitPrice).toContain('€');
      expect(formattedUnitPrice).toContain('5,000.00');
      expect(formattedTotal).toContain('€');
      expect(formattedTotal).toContain('10,000.00');

      const footerTotal = comp.getTableTotalFormatted(eurStep);
      expect(footerTotal).toContain('€');
      expect(footerTotal).toContain('10,000.00');
    });

    it('should format Bid Document, NAC, Purchase Order, and Order Confirmation material values and totals in selected EUR currency', () => {
      const formCases = [
        { code: 'FORM_15_BID_DOCUMENT', priceKey: 'unit_price', totalKey: 'total_amount' },
        { code: 'FORM_05_NAC', priceKey: 'per_unit_price', totalKey: 'total_amount' },
        { code: 'FORM_14_PURCHASE_ORDER', priceKey: 'unit_price', totalKey: 'total_price' },
        { code: 'FORM_16_ORDER_CONFIRMATION', priceKey: 'unit_price', totalKey: 'total_amount' },
      ];

      for (const fc of formCases) {
        const comp = createComponent([], fc.code);
        const def = getFormDefinition(fc.code)!;
        comp.formDefinition = () => def;

        const eurEntry: ProjectStep = {
          id: 910,
          project_id: 5,
          step_number: def.id,
          step_name: def.name,
          description: def.description,
          status: 'completed',
          progress_percentage: 100,
          completed_at: null,
          form_code: fc.code,
          data: {
            currency: 'EUR',
            gst_pct: 18,
            gst_rate_pct: 18,
            items: [
              { sr_no: 1, description: 'Rotor Assembly', quantity: 2, [fc.priceKey]: 1500, [fc.totalKey]: 3000 },
            ],
          },
          remarks: [],
        };

        const cols = comp.getEntryTableColumns(eurEntry);
        const priceCol = cols.find((c: FormTableColumn) => c.key === fc.priceKey)!;
        const totalCol = cols.find((c: FormTableColumn) => c.key === fc.totalKey)!;

        expect(priceCol.label).toContain('(€)');
        expect(totalCol.label).toContain('(€)');

        const rawPriceCol: FormTableColumn = { key: fc.priceKey, label: 'Price', type: 'currency' };
        const items = (eurEntry.data as Record<string, any>)['items'] as any[];
        expect(comp.formatCellValue(items[0], rawPriceCol, 0, eurEntry)).toContain('€');
        expect(comp.formatCellValue(items[0], rawPriceCol, 0, eurEntry)).toContain('1,500.00');
        expect(comp.getTableNetTotalFormatted(eurEntry)).toContain('€');
        expect(comp.getTableNetTotalFormatted(eurEntry)).toContain('3,000.00');
        expect(comp.getTableGstAmountFormatted(eurEntry)).toContain('€');
        expect(comp.getTableGrossTotalFormatted(eurEntry)).toContain('€');
      }
    });

    it("should compute and format Material Details total_weight in kg (not currency) for Supplier's Packing List", () => {
      const comp = createComponent([], 'FORM_19_SUPPLIER_PACKING_LIST');
      const packingDef = getFormDefinition('FORM_19_SUPPLIER_PACKING_LIST')!;
      comp.formDefinition = () => packingDef;

      const packingEntry: ProjectStep = {
        id: 920,
        project_id: 5,
        step_number: 19,
        step_name: packingDef.name,
        description: packingDef.description,
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_19_SUPPLIER_PACKING_LIST',
        data: {
          packing_list_no: 'PL-2026-09',
          items: [
            { sr_no: 1, description: 'Turbine Rotor', hsn_sac: '8411', quantity: 3, unit_weight: 40.5 },
            { sr_no: 2, description: 'Coupling Bolt', hsn_sac: '7318', quantity: 10, unit_weight: 2.5, total_weight: 25 },
          ],
        },
        remarks: [],
      };

      const totalWeightCol = packingDef.tableConfig!.columns.find((c) => c.key === 'total_weight')!;
      const items = (packingEntry.data as Record<string, any>)['items'] as any[];

      expect(comp.formatCellValue(items[0], totalWeightCol, 0, packingEntry)).toBe('121.5');
      expect(comp.calculateTableTotal(packingEntry)).toBe(146.5);
      expect(comp.isWeightTotalTable()).toBe(true);
      const formattedTotal = comp.getTableTotalFormatted(packingEntry);
      expect(formattedTotal).toBe('146.50 kg');
      expect(formattedTotal).not.toContain('₹');
    });

    it('should display Payment to Supplier contract/payment amounts in selected USD currency, keep INR fields in ₹, and update rate label dynamically', () => {
      const comp = createComponent([], 'FORM_20_PAYMENT_TO_SUPPLIER');
      const paymentDef = getFormDefinition('FORM_20_PAYMENT_TO_SUPPLIER')!;
      comp.formDefinition = () => paymentDef;

      const usdPaymentEntry: ProjectStep = {
        id: 930,
        project_id: 5,
        step_number: 15,
        step_name: paymentDef.name,
        description: paymentDef.description,
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_20_PAYMENT_TO_SUPPLIER',
        data: {
          currency: 'USD',
          total_contract_value: 50000,
          payment_amount: 10000,
          pending_amount: 40000,
          eur_to_inr_rate: 84.5,
          payment_amount_inr: 845000,
          bank_charges: 1500,
        },
        remarks: [],
      };

      const displayFields = comp.getDisplayFields(usdPaymentEntry);
      const contractField = displayFields.find((f: any) => f.key === 'total_contract_value');
      const paymentField = displayFields.find((f: any) => f.key === 'payment_amount');
      const pendingField = displayFields.find((f: any) => f.key === 'pending_amount');
      const inrField = displayFields.find((f: any) => f.key === 'payment_amount_inr');
      const bankField = displayFields.find((f: any) => f.key === 'bank_charges');
      const rateField = displayFields.find((f: any) => f.key === 'eur_to_inr_rate');

      expect(contractField?.value).toContain('$');
      expect(contractField?.value).toContain('50,000.00');
      expect(paymentField?.value).toContain('$');
      expect(paymentField?.value).toContain('10,000.00');
      expect(pendingField?.value).toContain('$');
      expect(pendingField?.value).toContain('40,000.00');
      expect(inrField?.value).toContain('₹');
      expect(inrField?.icon).toBe('pi pi-indian-rupee');
      expect(bankField?.value).toContain('₹');
      expect(rateField?.label).toBe('USD to INR Rate on Payment Date');
    });
  });

  describe('Entry Numbering and Newest-First Ordering', () => {
    it('should display newest entry on top as Entry #2 and oldest below as Entry #1, including when filtered', () => {
      const comp = createComponent([], 'FORM_08_CUSTOMER_QUERY');
      const firstEntry: ProjectStep = {
        id: 11,
        project_id: 5,
        step_number: 8,
        step_name: 'Query from Customer',
        description: 'First query',
        status: 'completed',
        progress_percentage: 100,
        completed_at: '2026-11-26T10:00:00.000Z',
        created_at: '2026-11-26T10:00:00.000Z',
        form_code: 'FORM_08_CUSTOMER_QUERY',
        data: { customer_name: 'Acme Alpha' },
        remarks: [],
      };
      const secondEntry: ProjectStep = {
        id: 12,
        project_id: 5,
        step_number: 8,
        step_name: 'Query from Customer',
        description: 'Second query',
        status: 'completed',
        progress_percentage: 100,
        completed_at: '2026-11-27T11:00:00.000Z',
        created_at: '2026-11-27T11:00:00.000Z',
        form_code: 'FORM_08_CUSTOMER_QUERY',
        data: { customer_name: 'Acme Beta' },
        remarks: [],
      };

      // Even if input is oldest-first, sortEntriesNewestFirst places newest at top
      comp.allSteps.set([firstEntry, secondEntry]);
      const sorted = comp.sortEntriesNewestFirst(comp.allSteps());
      comp.entries = () => sorted;

      expect(sorted[0].id).toBe(12);
      expect(sorted[1].id).toBe(11);
      expect(comp.getEntryNumber(secondEntry, 0)).toBe(2);
      expect(comp.getEntryNumber(firstEntry, 1)).toBe(1);

      // When filtered down to only the second entry (idx = 0), it should remain Entry #2
      comp.searchQuery.set('Acme Beta');
      let filtered = comp.filteredEntries();
      expect(filtered).toHaveLength(1);
      expect(comp.getEntryNumber(filtered[0], 0)).toBe(2);

      // When filtered down to only the first entry (idx = 0), it should remain Entry #1
      comp.searchQuery.set('Acme Alpha');
      filtered = comp.filteredEntries();
      expect(filtered).toHaveLength(1);
      expect(comp.getEntryNumber(filtered[0], 0)).toBe(1);
    });

    it('should prepend a second entry on create even when saved step has no id and label it Entry #2', () => {
      const firstEntry: ProjectStep = {
        id: 11,
        project_id: 5,
        step_number: 8,
        step_name: 'Query from Customer',
        description: 'First query',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_08_CUSTOMER_QUERY',
        data: {},
        remarks: [],
      };
      const comp = createComponent([firstEntry], 'FORM_08_CUSTOMER_QUERY');
      comp.selectedStepForDialog.set(null);

      const secondSaved: ProjectStep = {
        id: null,
        project_id: 5,
        step_number: 8,
        step_name: 'Query from Customer',
        description: 'Second query',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_08_CUSTOMER_QUERY',
        data: {},
        remarks: [],
      };

      comp.onStepSaved(secondSaved);

      const list = comp.allSteps();
      expect(list).toHaveLength(2);
      expect(list[0]).toMatchObject({ description: 'Second query', form_code: 'FORM_08_CUSTOMER_QUERY' });
      expect(list[1]).toBe(firstEntry);
      comp.entries = () => comp.sortEntriesNewestFirst(list);
      expect(comp.getEntryNumber(list[0], 0)).toBe(2);
      expect(comp.getEntryNumber(firstEntry, 1)).toBe(1);
    });
  });

  describe('Multi-entry Deletion Isolation (Global Form Entries)', () => {
    it('should remove only the targeted RFQ card when 3 cards share the same step_number', () => {
      const rfq1: ProjectStep = {
        id: 101,
        project_id: 5,
        step_number: 9,
        step_name: 'Request for Quotation (RFQ)',
        description: 'RFQ 1',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        created_at: '2026-11-27T09:00:00.000Z',
        form_code: 'FORM_09_RFQ',
        data: { supplier_name: 'Supplier A' },
        remarks: [],
      };
      const rfq2: ProjectStep = {
        id: 102,
        project_id: 5,
        step_number: 9,
        step_name: 'Request for Quotation (RFQ)',
        description: 'RFQ 2',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        created_at: '2026-11-27T10:00:00.000Z',
        form_code: 'FORM_09_RFQ',
        data: { supplier_name: 'Supplier B' },
        remarks: [],
      };
      const rfq3: ProjectStep = {
        id: 103,
        project_id: 5,
        step_number: 9,
        step_name: 'Request for Quotation (RFQ)',
        description: 'RFQ 3',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        created_at: '2026-11-27T11:00:00.000Z',
        form_code: 'FORM_09_RFQ',
        data: { supplier_name: 'Supplier C' },
        remarks: [],
      };

      const comp = createComponent([rfq3, rfq2, rfq1], 'FORM_09_RFQ');
      expect(comp.entries()).toHaveLength(3);

      // Remove 1st card -> 2 should remain
      comp.confirmDeleteEntry(rfq3);
      comp.executeDelete();
      expect(comp.entries()).toHaveLength(2);
      expect(comp.entries().map((e: ProjectStep) => e.id)).toEqual([102, 101]);

      // Remove 2nd card -> 1 should remain
      comp.confirmDeleteEntry(rfq2);
      comp.executeDelete();
      expect(comp.entries()).toHaveLength(1);
      expect(comp.entries().map((e: ProjectStep) => e.id)).toEqual([101]);

      // Remove 3rd card -> 0 should remain
      comp.confirmDeleteEntry(rfq1);
      comp.executeDelete();
      expect(comp.entries()).toHaveLength(0);
    });

    it('should remove only the targeted card when entries share step_number = 0 or have null ids', () => {
      const card1: ProjectStep = {
        id: null,
        project_id: 5,
        step_number: 0,
        step_name: 'Request for Quotation (RFQ)',
        description: 'Offline RFQ 1',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_09_RFQ',
        data: {},
        remarks: [],
      };
      const card2: ProjectStep = {
        ...card1,
        description: 'Offline RFQ 2',
      };
      const card3: ProjectStep = {
        ...card1,
        description: 'Offline RFQ 3',
      };

      const comp = createComponent([card1, card2, card3], 'FORM_09_RFQ');
      expect(comp.entries()).toHaveLength(3);

      comp.confirmDeleteEntry(card1);
      comp.executeDelete();
      expect(comp.entries()).toHaveLength(2);
      expect(comp.entries()).toEqual([card2, card3]);
    });

    it('should not delete sibling entries in onStepDeleted when deleted entry id equals sibling step_number', () => {
      const cardA: ProjectStep = {
        id: 9,
        project_id: 5,
        step_number: 9,
        step_name: 'Request for Quotation (RFQ)',
        description: 'RFQ A',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_09_RFQ',
        data: {},
        remarks: [],
      };
      const cardB: ProjectStep = {
        id: 10,
        project_id: 5,
        step_number: 9,
        step_name: 'Request for Quotation (RFQ)',
        description: 'RFQ B',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_09_RFQ',
        data: {},
        remarks: [],
      };
      const cardC: ProjectStep = {
        id: 11,
        project_id: 5,
        step_number: 9,
        step_name: 'Request for Quotation (RFQ)',
        description: 'RFQ C',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_09_RFQ',
        data: {},
        remarks: [],
      };

      const comp = createComponent([cardA, cardB, cardC], 'FORM_09_RFQ');
      comp.openEditDialog(cardA);
      comp.onStepDeleted(9);

      expect(comp.entries()).toHaveLength(2);
      expect(comp.entries().map((e: ProjectStep) => e.id)).toEqual([10, 11]);
      expect(comp.dialogVisible()).toBe(false);
    });

    it('should keep entry and show error toast if deleteEntry returns false', () => {
      const rfq1: ProjectStep = {
        id: 101,
        project_id: 5,
        step_number: 9,
        step_name: 'Request for Quotation (RFQ)',
        description: 'RFQ 1',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_09_RFQ',
        data: {},
        remarks: [],
      };

      const comp = createComponent([rfq1], 'FORM_09_RFQ');
      comp.formApiService.deleteEntry = vi.fn().mockReturnValue(of(false));

      comp.confirmDeleteEntry(rfq1);
      comp.executeDelete();

      expect(comp.entries()).toHaveLength(1);
      expect(comp.messageService.add).toHaveBeenCalledWith(
        expect.objectContaining({ severity: 'error', summary: 'Delete Failed' }),
      );
    });

    it('should preserve user and user_id from entry.remarks even when entry.data.remarks is empty or string-only', () => {
      const comp = createComponent([], 'FORM_01_PQB');
      const entry: ProjectStep = {
        id: 501,
        project_id: 5,
        step_number: 1,
        step_name: 'National Pre-Qualification Bid (PQB)',
        description: 'PQB',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_01_PQB',
        remarks: [
          {
            id: 77,
            remark: 'Admin remark',
            user: 'Admin User',
            user_id: 1,
            created_at: '2026-09-25T10:00:00.000Z',
          },
        ],
        data: {
          remarks: [],
        },
      };

      const remarks = comp.getEntryRemarks(entry);
      expect(remarks).toHaveLength(1);
      expect(remarks[0].user).toBe('Admin User');
      expect(remarks[0].user_id).toBe(1);
    });
  });

  describe('Corrigendum Quantity Table Formatting', () => {
    const createCorrigendumEntry = (data: Record<string, unknown>): ProjectStep => ({
      id: 301,
      project_id: 5,
      step_number: 3,
      step_name: 'Corrigendum',
      description: 'Corrigendum notice',
      status: 'completed',
      progress_percentage: 100,
      completed_at: null,
      form_code: 'FORM_03_CORRIGENDUM',
      data,
      remarks: [],
    });

    it('should detect Corrigendum entries and quantity row (sr_no 3 or QUANTITY prefix)', () => {
      const entry = createCorrigendumEntry({});
      const comp = createComponent([entry], 'FORM_03_CORRIGENDUM');

      expect(comp.isCorrigendumEntry(entry)).toBe(true);
      expect(comp.isCorrigendumQuantityRow({ sr_no: 3, as_per_tender_doc: 'QUANTITY: (TABLE)' }, 2, entry)).toBe(true);
      expect(
        comp.isCorrigendumQuantityRow(
          { sr_no: 9, as_per_tender_doc: 'QUANTITY: (TABLE) 1. Item A - Qty: 10 Nos' },
          8,
          entry,
        ),
      ).toBe(true);
      expect(comp.isCorrigendumQuantityRow({ sr_no: 1, as_per_tender_doc: 'CLOSING DATE & TIME:' }, 0, entry)).toBe(
        false,
      );

      const nonCorrComp = createComponent(mockSteps, 'FORM_01_PQB');
      expect(
        nonCorrComp.isCorrigendumQuantityRow({ sr_no: 3, description: 'Parts' }, 2, mockSteps[0]),
      ).toBe(false);
    });

    it('should map only updated/new structured corrigendum_quantity_items into aligned tender and corrigendum rows', () => {
      const row3 = {
        sr_no: 3,
        as_per_tender_doc: 'QUANTITY: (TABLE) 1. 3MM Colour Shift Security Thread for CWBN Paper - Qty: 310000 KM',
        as_per_corrigendum:
          'QUANTITY: (TABLE) 1. 3MM Colour Shift Security Thread for CWBN Paper - Qty: 310000 KM, 2. HJGHJ - Qty: 6571 GJHJNos [MODIFIED]',
      };
      const entry = createCorrigendumEntry({
        items: [row3],
        corrigendum_quantity_items: [
          {
            sr_no: 1,
            original_description: '3MM Colour Shift Security Thread for CWBN Paper',
            original_quantity: 310000,
            original_unit: 'KM',
            corrigendum_description: '3MM Colour Shift Security Thread for CWBN Paper',
            corrigendum_quantity: 310000,
            corrigendum_unit: 'KM',
            is_new: false,
          },
          {
            sr_no: 2,
            original_description: '—',
            original_quantity: null,
            original_unit: '',
            corrigendum_description: 'HJGHJ',
            corrigendum_quantity: 6571,
            corrigendum_unit: 'GJHJNos',
            is_new: true,
          },
        ],
      });
      const comp = createComponent([entry], 'FORM_03_CORRIGENDUM');

      const docRows = comp.getCorrigendumQuantityRows(entry, row3, 'as_per_tender_doc');
      expect(docRows).toEqual([
        {
          sr_no: 2,
          description: '—',
          unit: '',
          quantity: null,
          isModified: false,
          isNew: true,
        },
      ]);

      const corrRows = comp.getCorrigendumQuantityRows(entry, row3, 'as_per_corrigendum');
      expect(corrRows).toEqual([
        {
          sr_no: 2,
          description: 'HJGHJ',
          unit: 'GJHJNos',
          quantity: 6571,
          isNew: true,
          isModified: true,
        },
      ]);
    });

    it('should parse QUANTITY (TABLE) text fallback and show only updated/new rows', () => {
      const row3 = {
        sr_no: 3,
        as_per_tender_doc:
          'QUANTITY: (TABLE) 1. Unchanged Thread - Qty: 100 KM, 2. 3MM Colour Shift Security Thread for CWBN Paper - Qty: 310000 KM',
        as_per_corrigendum:
          'QUANTITY: (TABLE) 1. Unchanged Thread - Qty: 100 KM, 2. 3MM Colour Shift Security Thread for CWBN Paper - Qty: 350000 KM [MODIFIED], 3. HJGHJ - Qty: 6571 GJHJNos [MODIFIED]',
      };
      const entry = createCorrigendumEntry({ items: [row3] });
      const comp = createComponent([entry], 'FORM_03_CORRIGENDUM');

      const docRows = comp.getCorrigendumQuantityRows(entry, row3, 'as_per_tender_doc');
      expect(docRows).toEqual([
        {
          sr_no: 2,
          description: '3MM Colour Shift Security Thread for CWBN Paper',
          unit: 'KM',
          quantity: 310000,
          isNew: false,
          isModified: false,
        },
        {
          sr_no: 3,
          description: '—',
          unit: '',
          quantity: null,
          isNew: true,
          isModified: false,
        },
      ]);

      const corrRows = comp.getCorrigendumQuantityRows(entry, row3, 'as_per_corrigendum');
      expect(corrRows).toEqual([
        {
          sr_no: 2,
          description: '3MM Colour Shift Security Thread for CWBN Paper',
          unit: 'KM',
          quantity: 350000,
          isNew: false,
          isModified: true,
        },
        {
          sr_no: 3,
          description: 'HJGHJ',
          unit: 'GJHJNos',
          quantity: 6571,
          isNew: true,
          isModified: true,
        },
      ]);
    });

    it('should return empty array when QUANTITY (TABLE) has no line items and format quantities cleanly', () => {
      const emptyRow3 = {
        sr_no: 3,
        as_per_tender_doc: 'QUANTITY: (TABLE)',
        as_per_corrigendum: 'QUANTITY: (TABLE)',
      };
      const entry = createCorrigendumEntry({ items: [emptyRow3] });
      const comp = createComponent([entry], 'FORM_03_CORRIGENDUM');

      expect(comp.getCorrigendumQuantityRows(entry, emptyRow3, 'as_per_tender_doc')).toEqual([]);
      expect(comp.getCorrigendumQuantityRows(entry, emptyRow3, 'as_per_corrigendum')).toEqual([]);
      expect(comp.formatQuantityNumber(310000)).toBe('3,10,000');
    });

    it('should filter Corrigendum Details table items to show only updated fields', () => {
      const entry = createCorrigendumEntry({
        corrigendum_quantity_items: [
          {
            sr_no: 1,
            original_description: '3MM Colour Shift Security Thread for CWBN Paper',
            original_quantity: 310000,
            original_unit: 'KM',
            corrigendum_description: '3MM Colour Shift Security Thread for CWBN Paper',
            corrigendum_quantity: 310000,
            corrigendum_unit: 'KM',
            is_new: false,
          },
          {
            sr_no: 2,
            original_description: '—',
            original_quantity: null,
            original_unit: '',
            corrigendum_description: 'HJGHJ',
            corrigendum_quantity: 6571,
            corrigendum_unit: 'GJHJNos',
            is_new: true,
          },
        ],
        items: [
          {
            sr_no: 1,
            as_per_tender_doc: 'CLOSING DATE & TIME: 01-12-2026 14:00',
            as_per_corrigendum: 'CLOSING DATE & TIME: 15-12-2026 14:00',
          },
          {
            sr_no: 2,
            as_per_tender_doc: 'OPENING DATE & TIME: 01-12-2026 15:00',
            as_per_corrigendum: 'OPENING DATE & TIME: 01-12-2026 15:00',
          },
          {
            sr_no: 3,
            as_per_tender_doc:
              'QUANTITY: (TABLE) 1. 3MM Colour Shift Security Thread for CWBN Paper - Qty: 310000 KM',
            as_per_corrigendum:
              'QUANTITY: (TABLE) 1. 3MM Colour Shift Security Thread for CWBN Paper - Qty: 310000 KM, 2. HJGHJ - Qty: 6571 GJHJNos [MODIFIED]',
          },
          {
            sr_no: 4,
            as_per_tender_doc: 'PAYMENT TERMS:',
            as_per_corrigendum: 'PAYMENT TERMS:',
          },
          {
            sr_no: 5,
            as_per_tender_doc: 'EMD: ₹ 50,000',
            as_per_corrigendum: 'EMD:',
          },
          {
            sr_no: 7,
            as_per_tender_doc: 'TENDER FEE',
            as_per_corrigendum: 'TENDER FEE',
          },
        ],
      });

      const comp = createComponent([entry], 'FORM_03_CORRIGENDUM');
      const visibleRows = comp.getTableItems(entry);

      expect(visibleRows.map((r: Record<string, unknown>) => r['sr_no'])).toEqual([1, 3]);
    });

    it('should exclude Quantity row when no quantity items were modified or added', () => {
      const entry = createCorrigendumEntry({
        corrigendum_quantity_items: [
          {
            sr_no: 1,
            original_description: 'Steel',
            original_quantity: 100,
            original_unit: 'MT',
            corrigendum_description: 'Steel',
            corrigendum_quantity: 100,
            corrigendum_unit: 'MT',
            is_new: false,
          },
        ],
        items: [
          {
            sr_no: 3,
            as_per_tender_doc: 'QUANTITY: (TABLE) 1. Steel - Qty: 100 MT',
            as_per_corrigendum: 'QUANTITY: (TABLE) 1. Steel - Qty: 100 MT',
          },
          {
            sr_no: 4,
            as_per_tender_doc: 'PAYMENT TERMS:',
            as_per_corrigendum: 'PAYMENT TERMS: Net 30 Days',
          },
        ],
      });

      const comp = createComponent([entry], 'FORM_03_CORRIGENDUM');
      const visibleRows = comp.getTableItems(entry);

      expect(visibleRows.map((r: Record<string, unknown>) => r['sr_no'])).toEqual([4]);
    });

    it('should pair minimal quantity_items (description, unit, quantity) with row 3 baseline tender items', () => {
      const row3 = {
        sr_no: 3,
        as_per_tender_doc:
          'QUANTITY: (TABLE) 1. 3MM Colour Shift Security Thread for CWBN Paper - Qty: 310000 KM, 2. Unchanged Item - Qty: 50 Nos',
        as_per_corrigendum:
          'QUANTITY: (TABLE) 1. 3MM Colour Shift Security Thread for CWBN Paper - Qty: 830 KM [MODIFIED]',
      };
      const entry = createCorrigendumEntry({
        items: [row3],
        quantity_items: [
          {
            sr_no: 1,
            description: '3MM Colour Shift Security Thread for CWBN Paper',
            unit: 'KM',
            quantity: 830,
          },
        ],
      });

      const comp = createComponent([entry], 'FORM_03_CORRIGENDUM');
      expect(comp.getCorrigendumQuantityRows(entry, row3, 'as_per_tender_doc')).toEqual([
        {
          sr_no: 1,
          description: '3MM Colour Shift Security Thread for CWBN Paper',
          unit: 'KM',
          quantity: 310000,
          isNew: false,
          isModified: false,
        },
      ]);
      expect(comp.getCorrigendumQuantityRows(entry, row3, 'as_per_corrigendum')).toEqual([
        {
          sr_no: 1,
          description: '3MM Colour Shift Security Thread for CWBN Paper',
          unit: 'KM',
          quantity: 830,
          isNew: false,
          isModified: true,
        },
      ]);
    });

    it('should render clean Corrigendum payloads using FORM_CATALOG comparison columns against preceding tender baseline', () => {
      const baseTender: ProjectStep = {
        id: 201,
        project_id: 21,
        step_number: 1,
        step_name: 'Limited Tender Enquiry (LTE)',
        description: 'LTE',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_04_LTE',
        data: {
          tender_enquiry_no: 'PROCUREMENT OF 9,800 KG OF DUAL COLOUR',
          bid_submission_due_date_time: '2026-12-10T14:00:00',
          bid_opening_date_time: '2026-12-11T11:00:00',
          emd: 50000,
          items: [
            {
              sr_no: 1,
              description: 'gdfg',
              unit: null,
              quantity: 345,
            },
          ],
        },
        remarks: [],
      };

      const entry: ProjectStep = {
        ...createCorrigendumEntry({
          corrigendum_no: '2',
          against_ref_no: 'PROCUREMENT OF 9,800 KG OF DUAL COLOUR',
          closing_date_time: '2026-12-15T15:13:00',
          opening_date_time: '2026-12-22T15:13:00',
          emd: '₹ 75,000',
          items: [
            {
              sr_no: 1,
              description: 'gdfg',
              unit: 'DFGF',
              quantity: 345,
            },
          ],
        }),
        project_id: 21,
      };

      const comp = createComponent([entry], 'FORM_03_CORRIGENDUM');
      comp.pipelineSteps = signal([baseTender]);
      comp.baselineTenderStep = signal(null);

      const fields = comp.getDisplayFields(entry);
      expect(fields.some((f: any) => f.key === 'closing_date_time')).toBe(true);
      expect(fields.some((f: any) => f.key === 'emd' && f.value === '₹ 75,000')).toBe(true);
      expect(comp.getEntryTableColumns(entry).map((c: any) => c.key)).toEqual([
        'sr_no',
        'as_per_tender_doc',
        'as_per_corrigendum',
      ]);

      const rows = comp.getTableItems(entry);
      expect(rows.map((r: any) => r['sr_no'])).toEqual([1, 2, 3, 5]);
      expect(rows[0]['as_per_tender_doc']).toContain('10-12-2026');
      expect(rows[0]['as_per_corrigendum']).toContain('15-12-2026');
      expect(rows[3]['as_per_tender_doc']).toBe('₹ 50,000');
      expect(rows[3]['as_per_corrigendum']).toBe('₹ 75,000');

      const qtyRow = rows[2];
      expect(comp.isCorrigendumQuantityRow(qtyRow, 2, entry)).toBe(true);
      expect(comp.getCorrigendumQuantityRows(entry, qtyRow, 'as_per_tender_doc')).toEqual([
        {
          sr_no: 1,
          description: 'gdfg',
          unit: '',
          quantity: 345,
          isNew: false,
          isModified: false,
        },
      ]);
      expect(comp.getCorrigendumQuantityRows(entry, qtyRow, 'as_per_corrigendum')).toEqual([
        {
          sr_no: 1,
          description: 'gdfg',
          unit: 'DFGF',
          quantity: 345,
          isNew: false,
          isModified: true,
        },
      ]);
    });

    it('should compare Corrigendum #2 against cumulative changes from base tender and Corrigendum #1', () => {
      const baseTender: ProjectStep = {
        id: 10,
        project_id: 21,
        step_number: 1,
        step_name: 'National Pre-Qualification Bid (PQB)',
        description: 'PQB',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_01_PQB',
        data: {
          pqb_closing_date_time: '2026-12-10T10:00:00',
          pqb_opening_date_time: '2026-12-11T10:00:00',
          items: [
            { sr_no: 1, description: 'gdfg', unit: null, quantity: 345 },
          ],
        },
        remarks: [],
      };

      const corr1: ProjectStep = {
        ...createCorrigendumEntry({
          corrigendum_no: '1',
          closing_date_time: '2026-12-14T12:00:00',
          items: [
            { sr_no: 1, description: 'gdfg', unit: 'Unit', quantity: 345 },
          ],
        }),
        id: 301,
        project_id: 21,
      };

      const corr2: ProjectStep = {
        ...createCorrigendumEntry({
          corrigendum_no: '2',
          closing_date_time: '2026-12-15T15:13:00',
          opening_date_time: '2026-12-22T15:13:00',
          items: [
            { sr_no: 1, description: 'gdfg', unit: 'DFGF', quantity: 345 },
          ],
        }),
        id: 302,
        project_id: 21,
      };

      const comp = createComponent([corr2, corr1], 'FORM_03_CORRIGENDUM');
      comp.pipelineSteps = signal([baseTender]);
      comp.baselineTenderStep = signal(null);

      const corr2Rows = comp.getTableItems(corr2);
      expect(corr2Rows.map((r: any) => r['sr_no'])).toEqual([1, 2, 3]);

      // Closing date came from Corrigendum #1; Opening date came from PQB
      expect(corr2Rows[0]['as_per_tender_doc']).toContain('14-12-2026');
      expect(comp.getCorrigendumBaselineSource(corr2Rows[0])).toBe('Corrigendum #1');
      expect(corr2Rows[1]['as_per_tender_doc']).toContain('11-12-2026');
      expect(comp.getCorrigendumBaselineSource(corr2Rows[1])).toBe('PQB');

      // Quantity unit came from Corrigendum #1 ('Unit') and updated to 'DFGF' in Corrigendum #2
      const qtyRow = corr2Rows[2];
      expect(comp.getCorrigendumBaselineSource(qtyRow)).toBe('Corrigendum #1');
      expect(comp.getCorrigendumQuantityRows(corr2, qtyRow, 'as_per_tender_doc')[0].unit).toBe('Unit');
      expect(comp.getCorrigendumQuantityRows(corr2, qtyRow, 'as_per_corrigendum')[0].unit).toBe('DFGF');
    });

    it('should mark clean Corrigendum items as New when no baseline tender step exists', () => {
      const entry = createCorrigendumEntry({
        corrigendum_no: '1',
        closing_date_time: '2026-12-15T15:13:00',
        items: [
          { sr_no: 1, description: 'gdfg', unit: 'DFGF', quantity: 345 },
        ],
      });

      const comp = createComponent([entry], 'FORM_03_CORRIGENDUM');
      comp.pipelineSteps = signal([]);
      comp.baselineTenderStep = signal(null);

      const rows = comp.getTableItems(entry);
      expect(rows.map((r: any) => r['sr_no'])).toEqual([1, 3]);
      expect(rows[0]['as_per_tender_doc']).toBe('');
      expect(rows[0]['as_per_corrigendum']).toContain('15-12-2026');

      const qtyRow = rows[1];
      expect(comp.getCorrigendumQuantityRows(entry, qtyRow, 'as_per_tender_doc')).toEqual([
        {
          sr_no: 1,
          description: '—',
          unit: '',
          quantity: null,
          isNew: true,
          isModified: false,
        },
      ]);
      expect(comp.getCorrigendumQuantityRows(entry, qtyRow, 'as_per_corrigendum')).toEqual([
        {
          sr_no: 1,
          description: 'gdfg',
          unit: 'DFGF',
          quantity: 345,
          isNew: true,
          isModified: true,
        },
      ]);
    });
  });
});
