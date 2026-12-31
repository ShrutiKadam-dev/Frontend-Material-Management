import '@angular/compiler';
import { describe, expect, it, vi } from 'vitest';
import { of, throwError } from 'rxjs';
import { FormArray, FormControl, FormGroup } from '@angular/forms';
import { computed, signal } from '@angular/core';
import { StepFormDialog, CorrigendumQuantityItem } from './step-form-dialog';
import { ProjectStep } from '../../../../../core/models/project-step.model';
import { FormDefinition, getFormDefinition } from '../../../../../core/constants/form-catalog';

describe('StepFormDialog Unit & CRUD Logic', () => {
  const mockFormDef: FormDefinition = {
    id: 1,
    formCode: 'FORM_01_PQB',
    name: 'National Pre-Qualification Bid (PQB)',
    category: 'Pre-Bidding & Tenders',
    phaseId: 'phase-1',
    icon: 'pi pi-file',
    description: 'Pre-qualification bid terms and schedule',
    fields: [
      { key: 'pqb_title', label: 'PQB Title', type: 'text', required: true },
      { key: 'pqb_no', label: 'PQB No.', type: 'text', required: true },
      { key: 'pqb_issuing_date', label: 'PQB Issuing Date', type: 'date' },
      { key: 'pqb_closing_date_time', label: 'PQB Closing Date & Time', type: 'datetime' },
      { key: 'budget', label: 'Budget', type: 'number' },
    ],
    tableConfig: {
      title: 'Requirements',
      columns: [
        { key: 'sr_no', label: 'Sr. No.', type: 'number' },
        { key: 'quantity', label: 'Quantity', type: 'number' },
        { key: 'unit_price', label: 'Unit Price', type: 'number' },
        { key: 'total_amount', label: 'Total', type: 'number' },
      ],
      autoCalculateTotal: true,
      quantityKey: 'quantity',
      unitPriceKey: 'unit_price',
      totalKey: 'total_amount',
    },
    uploads: [{ key: 'doc', label: 'Bid Doc' }],
  };

  it('should initialize dynamic form controls with default values for catalog definition in ADD mode', () => {
    const comp = Object.create(StepFormDialog.prototype);
    comp.formGroup = { set: vi.fn() };
    comp.tableFormArray = { set: vi.fn() };
    comp.uploadedFiles = { set: vi.fn(), length: 0 };
    comp.stepRemarks = { set: vi.fn() };

    // Call populateForm
    (comp as any).populateForm(mockFormDef, {}, []);

    expect(comp.formGroup.set).toHaveBeenCalled();
    const createdGroup = comp.formGroup.set.mock.calls[0][0];
    expect(createdGroup.get('pqb_title')).toBeDefined();
    expect(createdGroup.get('pqb_no')).toBeDefined();
    expect(createdGroup.get('budget')).toBeDefined();
  });

  it('should pre-populate form controls from savedData in EDIT mode (GET)', () => {
    const comp = Object.create(StepFormDialog.prototype);
    comp.formGroup = { set: vi.fn() };
    comp.tableFormArray = { set: vi.fn() };
    comp.uploadedFiles = { set: vi.fn(), length: 0 };
    comp.stepRemarks = { set: vi.fn() };

    const savedData = {
      pqb_title: 'Turbine Overhaul Tender',
      pqb_no: 'PQB-2026-001',
      budget: 1500000,
      items: [{ sr_no: 1, quantity: 10, unit_price: 500, total_amount: 5000 }],
    };

    (comp as any).populateForm(mockFormDef, savedData, []);

    const createdGroup = comp.formGroup.set.mock.calls[0][0];
    expect(createdGroup.get('pqb_title').value).toBe('Turbine Overhaul Tender');
    expect(createdGroup.get('pqb_no').value).toBe('PQB-2026-001');
    expect(createdGroup.get('budget').value).toBe(1500000);
  });

  it('should execute POST when saving in ADD mode', () => {
    const comp = Object.create(StepFormDialog.prototype);
    const mockFormApiService = {
      createEntry: vi.fn().mockReturnValue(
        of({
          id: 999,
          step_name: 'National Pre-Qualification Bid (PQB)',
          form_code: 'FORM_01_PQB',
          status: 'in_progress',
        }),
      ),
      updateEntry: vi.fn(),
      deleteEntry: vi.fn(),
    };
    const mockMessageService = { add: vi.fn() };

    comp.formApiService = mockFormApiService;
    comp.messageService = mockMessageService;
    comp.projectId = () => 12;
    comp.resolvedDef = () => mockFormDef;
    comp.step = () => null; // ADD mode
    comp.saving = { set: vi.fn() };
    comp.formGroup = () => ({ value: { pqb_title: 'New Bid', pqb_no: 'B-01' } });
    comp.tableFormArray = () => ({ value: [] });
    comp.uploadedFiles = () => [];
    comp.stepRemarks = () => [];
    comp.stepSaved = { emit: vi.fn() };
    comp.close = vi.fn();

    // Trigger saveStep
    comp.saveStep();

    expect(mockFormApiService.createEntry).toHaveBeenCalledWith(
      mockFormDef,
      12,
      expect.objectContaining({
        pqb_title: 'New Bid',
        pqb_no: 'B-01',
        items: [],
      }),
      [],
    );
    const passedPayload = mockFormApiService.createEntry.mock.calls[0][2];
    expect(passedPayload['table_items']).toBeUndefined();
    expect(passedPayload['items']).toEqual([]);
    expect(comp.stepSaved.emit).toHaveBeenCalled();
    expect(comp.close).toHaveBeenCalled();
  });

  it('should format date 1/10/2026 to "2026-10-01" in saveStep preventing timezone shift to 30/09/2026', () => {
    const comp = Object.create(StepFormDialog.prototype);
    const mockFormApiService = {
      createEntry: vi.fn().mockReturnValue(of({ id: 101, step_name: 'National Pre-Qualification Bid (PQB)' })),
      updateEntry: vi.fn(),
      deleteEntry: vi.fn(),
    };
    const mockMessageService = { add: vi.fn() };

    comp.formApiService = mockFormApiService;
    comp.messageService = mockMessageService;
    comp.projectId = () => 15;
    comp.resolvedDef = () => mockFormDef; // FORM_01_PQB has pqb_issuing_date as type 'date'
    comp.step = () => null;
    comp.saving = { set: vi.fn() };
    // Datepicker selected 1/10/2026 (local Date object)
    comp.formGroup = () => ({
      value: {
        pqb_title: 'National Pre-Qualification Bid',
        pqb_no: 'PQB-001',
        pqb_issuing_date: new Date(2026, 9, 1), // Oct 1, 2026
        pqb_closing_date_time: new Date(2026, 9, 5, 15, 0, 0),
      },
    });
    comp.tableFormArray = () => ({ value: [] });
    comp.uploadedFiles = () => [];
    comp.stepRemarks = () => [];
    comp.stepSaved = { emit: vi.fn() };
    comp.close = vi.fn();

    comp.saveStep();

    expect(mockFormApiService.createEntry).toHaveBeenCalled();
    const passedPayload = mockFormApiService.createEntry.mock.calls[0][2];
    expect(passedPayload['pqb_issuing_date']).toBe('2026-10-01');
    expect(passedPayload['pqb_issuing_date']).not.toBe('2026-09-30');
    expect(passedPayload['pqb_closing_date_time']).toBe('2026-10-05T15:00:00');
  });

  it('should populate date field as local Date object from "2026-10-01" string', () => {
    const comp = Object.create(StepFormDialog.prototype);
    comp.formGroup = { set: vi.fn() };
    comp.tableFormArray = { set: vi.fn() };
    comp.uploadedFiles = { set: vi.fn(), length: 0 };
    comp.stepRemarks = { set: vi.fn() };
    comp.getDefaultFieldValue = StepFormDialog.prototype['getDefaultFieldValue'];

    (comp as any).populateForm(
      mockFormDef,
      {
        pqb_title: 'PQB 2026',
        pqb_no: 'PQB-100',
        pqb_issuing_date: '2026-10-01',
      },
      [],
    );

    const createdGroup = comp.formGroup.set.mock.calls[0][0];
    const dateVal = createdGroup.get('pqb_issuing_date').value;
    expect(dateVal).toBeInstanceOf(Date);
    expect(dateVal.getFullYear()).toBe(2026);
    expect(dateVal.getMonth()).toBe(9); // October
    expect(dateVal.getDate()).toBe(1);
  });

  it('should execute PUT when saving in EDIT mode', () => {
    const comp = Object.create(StepFormDialog.prototype);
    const mockFormApiService = {
      createEntry: vi.fn(),
      updateEntry: vi.fn().mockReturnValue(
        of({
          id: 55,
          step_name: 'National Pre-Qualification Bid (PQB)',
          status: 'completed',
        }),
      ),
      deleteEntry: vi.fn(),
    };
    const mockMessageService = { add: vi.fn() };

    const existingStep: ProjectStep = {
      id: 55,
      project_id: 12,
      step_number: 1,
      step_name: 'National Pre-Qualification Bid (PQB)',
      description: 'PQB step description',
      form_code: 'FORM_01_PQB',
      status: 'in_progress',
      progress_percentage: 50,
      completed_at: null,
      data: {},
    };

    comp.formApiService = mockFormApiService;
    comp.messageService = mockMessageService;
    comp.projectId = () => 12;
    comp.resolvedDef = () => mockFormDef;
    comp.step = () => existingStep; // EDIT mode
    comp.saving = { set: vi.fn() };
    comp.formGroup = () => ({ value: { pqb_title: 'Updated Bid Title' } });
    comp.tableFormArray = () => ({ value: [] });
    comp.customFields = () => [];
    comp.uploadedFiles = () => [];
    comp.stepRemarks = () => [];
    comp.stepSaved = { emit: vi.fn() };
    comp.close = vi.fn();

    // Trigger saveStep
    comp.saveStep();

    expect(mockFormApiService.updateEntry).toHaveBeenCalledWith(
      mockFormDef,
      12,
      55,
      expect.objectContaining({
        pqb_title: 'Updated Bid Title',
      }),
      [],
    );
    expect(comp.stepSaved.emit).toHaveBeenCalled();
    expect(comp.close).toHaveBeenCalled();
  });

  it('should execute DELETE when confirming delete of an existing step', () => {
    const comp = Object.create(StepFormDialog.prototype);
    const mockFormApiService = {
      deleteEntry: vi.fn().mockReturnValue(of(true)),
    };
    const mockMessageService = { add: vi.fn() };

    const existingStep: ProjectStep = {
      id: 88,
      project_id: 12,
      step_number: 2,
      step_name: 'RFQ Step',
      description: 'RFQ description',
      status: 'in_progress',
      progress_percentage: 20,
      completed_at: null,
      data: {},
    };

    comp.formApiService = mockFormApiService;
    comp.messageService = mockMessageService;
    comp.projectId = () => 12;
    comp.resolvedDef = () => mockFormDef;
    comp.step = () => existingStep;
    comp.deleting = { set: vi.fn() };
    comp.deleteConfirmVisible = { set: vi.fn() };
    comp.stepDeleted = { emit: vi.fn() };
    comp.close = vi.fn();

    // Trigger confirmDelete
    comp.confirmDelete();

    expect(mockFormApiService.deleteEntry).toHaveBeenCalledWith(mockFormDef, 12, 88);
    expect(comp.stepDeleted.emit).toHaveBeenCalledWith(88);
    expect(comp.close).toHaveBeenCalled();
  });

  it('should provide generous column widths and min-widths for table readability', () => {
    const comp = Object.create(StepFormDialog.prototype);

    expect(comp.getColumnWidth('description')).toBe('320px');
    expect(comp.getColumnMinWidth('description')).toBe('260px');

    expect(comp.getColumnWidth('sr_no')).toBe('56px');
    expect(comp.getColumnMinWidth('sr_no')).toBe('50px');

    expect(comp.getColumnWidth('unit_price')).toBe('130px');
    expect(comp.getColumnWidth('total_price')).toBe('140px');
    expect(comp.getColumnWidth('delivery_date')).toBe('150px');
  });

  it('should support timeline remarks management (add, remove, initials, and merging)', () => {
    const comp = Object.create(StepFormDialog.prototype);
    let currentRemarks: Array<Record<string, unknown>> = [];
    comp.stepRemarks = {
      update: vi.fn((fn: (arr: Array<Record<string, unknown>>) => Array<Record<string, unknown>>) => {
        currentRemarks = fn(currentRemarks);
      }),
      set: vi.fn((val: Array<Record<string, unknown>>) => {
        currentRemarks = val;
      }),
      mockGet: () => currentRemarks,
    };
    let inputVal = 'Audit check passed by QA';
    comp.newRemarkInput = Object.assign(() => inputVal, {
      set: vi.fn((val: string) => {
        inputVal = val;
      }),
    });
    Object.defineProperty(comp, 'projectId', { value: () => 10 });

    // Test addRemark
    comp.addRemark();
    expect(comp.stepRemarks.update).toHaveBeenCalled();
    expect(currentRemarks.length).toBe(1);
    expect(currentRemarks[0]['remark']).toBe('Audit check passed by QA');
    expect(comp.newRemarkInput.set).toHaveBeenCalledWith('');

    // Test getRemarkInitials
    expect(comp.getRemarkInitials('Shruti Kadam')).toBe('SK');
    expect(comp.getRemarkInitials('Admin')).toBe('AD');
    expect(comp.getRemarkInitials('')).toBe('TM');

    // Test removeRemark
    comp.removeRemark(0);
    expect(currentRemarks.length).toBe(0);
  });

  it('should support customer query aligned attachment methods (file icons, size formatting, and file management)', () => {
    const comp = Object.create(StepFormDialog.prototype);

    // Test getFileIcon
    expect(comp.getFileIcon('spec_doc.pdf')).toBe('pi pi-file-pdf');
    expect(comp.getFileIcon('estimate.xlsx')).toBe('pi pi-file-excel');
    expect(comp.getFileIcon('contract.docx')).toBe('pi pi-file-word');
    expect(comp.getFileIcon('photo.png')).toBe('pi pi-image');
    expect(comp.getFileIcon('unknown.bin')).toBe('pi pi-file');
    expect(comp.getFileIcon('')).toBe('pi pi-file');

    // Test formatFileSize
    expect(comp.formatFileSize(0)).toBe('0 B');
    expect(comp.formatFileSize(1024)).toBe('1 KB');
    expect(comp.formatFileSize(1048576)).toBe('1 MB');

    // Test file management
    let filesState: File[] = [];
    comp.uploadedFiles = Object.assign(() => filesState, {
      update: vi.fn((fn: (arr: File[]) => File[]) => {
        filesState = fn(filesState);
      }),
      set: vi.fn((val: File[]) => {
        filesState = val;
      }),
    });
    comp.messageService = { add: vi.fn() };
    comp.resolvedDef = () => mockFormDef;

    // Simulate onFilesSelected
    const fakeFile = { name: 'test.pdf', size: 2048 };
    const fakeEvent = {
      target: {
        files: [fakeFile],
        value: 'test.pdf',
      },
    } as any;

    comp.onFilesSelected(fakeEvent, 'doc');
    expect(filesState.length).toBe(1);
    expect(filesState[0].name).toBe('test.pdf');
    expect(filesState[0].size).toBe('2 KB');
    expect(comp.messageService.add).toHaveBeenCalled();

    // Test getFilesForUpload
    const filesForSlot = comp.getFilesForUpload('doc');
    expect(filesForSlot.length).toBe(1);

    // Test removeUploadedFileByRef
    comp.removeUploadedFileByRef(filesState[0]);
    expect(filesState.length).toBe(0);
  });

  describe('Multilocation & Select Helpers', () => {
    it('should normalize select options correctly whether array of strings or SelectOption objects', () => {
      const comp = Object.create(StepFormDialog.prototype);

      const fieldWithStringOpts = {
        key: 'status',
        label: 'Status',
        type: 'select' as const,
        options: ['Active', 'Pending', 'Closed'],
      };
      const normalizedStrings = comp.getSelectOptions(fieldWithStringOpts);
      expect(normalizedStrings).toEqual([
        { label: 'Active', value: 'Active' },
        { label: 'Pending', value: 'Pending' },
        { label: 'Closed', value: 'Closed' },
      ]);

      const fieldWithObjectOpts = {
        key: 'incoterms',
        label: 'Incoterms',
        type: 'select' as const,
        options: [
          { label: 'EXW - Ex Works', value: 'EXW' },
          { label: 'FOB - Free on Board', value: 'FOB' },
        ],
      };
      const normalizedObjects = comp.getSelectOptions(fieldWithObjectOpts);
      expect(normalizedObjects).toEqual([
        { label: 'EXW - Ex Works', value: 'EXW' },
        { label: 'FOB - Free on Board', value: 'FOB' },
      ]);

      const fieldWithoutOpts = { key: 'desc', label: 'Desc', type: 'text' as const };
      expect(comp.getSelectOptions(fieldWithoutOpts)).toEqual([]);
    });

    it('should add, get, and remove locations for multilocation fields', () => {
      const comp = Object.create(StepFormDialog.prototype);
      const control = {
        value: [] as string[],
        setValue: vi.fn((val) => {
          control.value = val;
        }),
        markAsDirty: vi.fn(),
      };
      const groupMock = {
        get: vi.fn((key: string) => (key === 'supply_location' ? control : null)),
      };
      comp.formGroup = () => groupMock;

      // 1. Initial locations is empty
      expect(comp.getLocations('supply_location')).toEqual([]);

      // 2. Add a single location
      const inputEl = { value: 'Mumbai' } as HTMLInputElement;
      comp.addLocation('supply_location', inputEl);
      expect(control.setValue).toHaveBeenCalledWith(['Mumbai']);
      expect(inputEl.value).toBe('');

      // 3. Add multiple locations via comma-separated string
      inputEl.value = 'Delhi, Bangalore';
      comp.addLocation('supply_location', inputEl);
      expect(control.setValue).toHaveBeenCalledWith(['Mumbai', 'Delhi', 'Bangalore']);

      // 4. Remove a location by index
      comp.removeLocation('supply_location', 1); // remove Delhi
      expect(control.setValue).toHaveBeenCalledWith(['Mumbai', 'Bangalore']);
    });

    it('should parse both string and array formats during initForm for multilocation fields', () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.formGroup = { set: vi.fn() };
      comp.tableFormArray = { set: vi.fn() };
      comp.uploadedFiles = { set: vi.fn(), length: 0 };
      comp.stepRemarks = { set: vi.fn() };

      const locationFormDef: FormDefinition = {
        id: 21,
        formCode: 'FORM_21_TRANSPORTATION_DETAILS',
        name: 'Transportation Details',
        category: 'Logistics & Customs',
        phaseId: 'phase-3',
        icon: 'pi pi-truck',
        description: 'Transport details',
        fields: [
          { key: 'from_location', label: 'From Location', type: 'multilocation' },
          { key: 'to_location', label: 'To Location', type: 'multilocation' },
        ],
        uploads: [],
      };

      (comp as any).populateForm(
        locationFormDef,
        {
          from_location: 'Mumbai, Pune',
          to_location: ['Chennai', 'Hyderabad'],
        },
        [],
      );

      const createdGroup = comp.formGroup.set.mock.calls[0][0];
      expect(createdGroup.get('from_location').value).toEqual(['Mumbai', 'Pune']);
      expect(createdGroup.get('to_location').value).toEqual(['Chennai', 'Hyderabad']);
    });
  });

  describe('Table item handling and ghost row elimination', () => {
    it('should not add a default empty row when opening form with no saved items', () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.formGroup = { set: vi.fn() };
      comp.tableFormArray = { set: vi.fn() };
      comp.uploadedFiles = { set: vi.fn(), length: 0 };
      comp.stepRemarks = { set: vi.fn() };
      comp.getDefaultFieldValue = StepFormDialog.prototype['getDefaultFieldValue'];
      comp.createTableRowGroup = StepFormDialog.prototype['createTableRowGroup'];

      (comp as any).populateForm(mockFormDef, {}, []);

      expect(comp.tableFormArray.set).toHaveBeenCalled();
      const rowsArray = comp.tableFormArray.set.mock.calls[0][0];
      expect(rowsArray.length).toBe(0);
    });

    it('should filter out ghost empty row with only sr_no during saveStep', () => {
      const comp = Object.create(StepFormDialog.prototype);
      const mockFormApiService = {
        createEntry: vi.fn().mockReturnValue(of({ id: 201, step_name: 'PQB' })),
      };
      comp.formApiService = mockFormApiService;
      comp.messageService = { add: vi.fn() };
      comp.projectId = () => 10;
      comp.resolvedDef = () => mockFormDef;
      comp.step = () => null;
      comp.saving = { set: vi.fn() };
      comp.formGroup = () => ({ value: { pqb_title: 'Test PQB' } });
      // User did not fill item details, but row had { sr_no: 1, description: '', quantity: '' }
      comp.tableFormArray = () => ({
        value: [{ sr_no: 1, description: '', quantity: '', unit: '', unit_price: '' }],
      });
      comp.uploadedFiles = () => [];
      comp.stepRemarks = () => [];
      comp.stepSaved = { emit: vi.fn() };
      comp.close = vi.fn();

      comp.saveStep();

      expect(mockFormApiService.createEntry).toHaveBeenCalled();
      const payload = mockFormApiService.createEntry.mock.calls[0][2];
      expect(payload['items']).toEqual([]);
    });

    it('should allow removing rows down to 0 and re-sequence sr_no', () => {
      const comp = Object.create(StepFormDialog.prototype);
      const row1 = new FormGroup({ sr_no: new FormControl(1), description: new FormControl('Item A') });
      const row2 = new FormGroup({ sr_no: new FormControl(2), description: new FormControl('Item B') });
      const formArray = new FormArray([row1, row2]);
      comp.tableFormArray = () => formArray;

      // Remove first row
      comp.removeTableRow(0);
      expect(formArray.length).toBe(1);
      expect(formArray.at(0).get('sr_no')?.value).toBe(1);
      expect(formArray.at(0).get('description')?.value).toBe('Item B');

      // Remove last remaining row down to 0
      comp.removeTableRow(0);
      expect(formArray.length).toBe(0);
    });

    it('should patch Description from description when editing Query from Customer', () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.formGroup = { set: vi.fn() };
      comp.tableFormArray = Object.assign(() => new FormArray([]), { set: vi.fn() });
      comp.uploadedFiles = { set: vi.fn(), length: 0 };
      comp.stepRemarks = { set: vi.fn() };
      comp.getDefaultFieldValue = StepFormDialog.prototype['getDefaultFieldValue'];
      comp.createTableRowGroup = StepFormDialog.prototype['createTableRowGroup'];

      const customerQueryDef: FormDefinition = {
        id: 8,
        formCode: 'FORM_08_CUSTOMER_QUERY',
        name: 'Query from Customer',
        category: 'Sourcing & Quotations',
        phaseId: 'phase-2',
        icon: 'pi pi-question-circle',
        description: 'Customer inquiry',
        fields: [
          { key: 'customer_name', label: 'Customer Name', type: 'text' },
          { key: 'query_date', label: 'Query Date', type: 'date' },
        ],
        tableConfig: {
          title: 'Requirement',
          columns: [
            { key: 'sr_no', label: 'Sr. No.', type: 'number', width: '80px' },
            { key: 'description', label: 'Description', type: 'text' },
            { key: 'quantity', label: 'Quantity', type: 'number', width: '140px' },
          ],
        },
        uploads: [],
      };

      const savedData = {
        customer_name: 'Bharat Heavy Electricals',
        query_date: '2026-10-15',
        items: [
          { id: 42, description: 'High Precision Turbine Blades', quantity: 20 },
        ],
      };

      (comp as any).populateForm(customerQueryDef, savedData, []);

      expect(comp.tableFormArray.set).toHaveBeenCalled();
      const rowsArray: FormArray<FormGroup> = comp.tableFormArray.set.mock.calls[0][0];
      expect(rowsArray.length).toBe(1);

      const firstRow = rowsArray.at(0);
      expect(firstRow.get('description')?.value).toBe('High Precision Turbine Blades');
      expect(firstRow.get('quantity')?.value).toBe(20);
      expect(firstRow.get('id')?.value).toBe(42);
    });

    it('should prefill customer_name, supplier_name, and project_title when filling a new form entry', () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.formGroup = { set: vi.fn() };
      comp.tableFormArray = Object.assign(() => new FormArray([]), { set: vi.fn() });
      comp.uploadedFiles = { set: vi.fn(), length: 0 };
      comp.stepRemarks = { set: vi.fn() };
      comp.effectiveCustomerName = () => 'Acme Infrastructure';
      comp.effectiveSupplierName = () => 'Steel Authority Global';
      comp.effectiveProjectTitle = () => 'Substation Expansion Project';
      comp.getDefaultFieldValue = StepFormDialog.prototype['getDefaultFieldValue'];
      comp.createTableRowGroup = StepFormDialog.prototype['createTableRowGroup'];

      const testFormDef: FormDefinition = {
        id: 99,
        formCode: 'FORM_TEST_PREFILL',
        name: 'Test Form with Prefilled Parties',
        category: 'Customer & Supplier Settlement',
        phaseId: 'phase-2',
        icon: 'pi pi-file',
        description: 'Test prefill fields',
        fields: [
          { key: 'customer_name', label: 'Customer Name', type: 'text', required: true },
          { key: 'supplier_name', label: 'Supplier Name', type: 'text', required: true },
          { key: 'project_title', label: 'Project Title', type: 'text', required: true },
        ],
        uploads: [],
      };

      // Empty savedData as in ADD MODE
      (comp as any).populateForm(testFormDef, {}, []);

      expect(comp.formGroup.set).toHaveBeenCalled();
      const fg: FormGroup = comp.formGroup.set.mock.calls[0][0];
      expect(fg.get('customer_name')?.value).toBe('Acme Infrastructure');
      expect(fg.get('supplier_name')?.value).toBe('Steel Authority Global');
      expect(fg.get('project_title')?.value).toBe('Substation Expansion Project');
    });

    it('should retain existing savedData when editing and only prefill blank fields', () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.formGroup = { set: vi.fn() };
      comp.tableFormArray = Object.assign(() => new FormArray([]), { set: vi.fn() });
      comp.uploadedFiles = { set: vi.fn(), length: 0 };
      comp.stepRemarks = { set: vi.fn() };
      comp.effectiveCustomerName = () => 'Acme Infrastructure';
      comp.effectiveSupplierName = () => 'Steel Authority Global';
      comp.effectiveProjectTitle = () => 'Substation Expansion Project';
      comp.getDefaultFieldValue = StepFormDialog.prototype['getDefaultFieldValue'];
      comp.createTableRowGroup = StepFormDialog.prototype['createTableRowGroup'];

      const testFormDef: FormDefinition = {
        id: 99,
        formCode: 'FORM_TEST_PREFILL',
        name: 'Test Form with Prefilled Parties',
        category: 'Customer & Supplier Settlement',
        phaseId: 'phase-2',
        icon: 'pi pi-file',
        description: 'Test prefill fields',
        fields: [
          { key: 'customer_name', label: 'Customer Name', type: 'text', required: true },
          { key: 'supplier_name', label: 'Supplier Name', type: 'text', required: true },
          { key: 'project_title', label: 'Project Title', type: 'text', required: true },
        ],
        uploads: [],
      };

      // Existing savedData has a custom supplier, but empty customer_name and missing project_title
      const savedData = {
        supplier_name: 'Custom Fabricator Ltd',
        customer_name: '',
      };

      (comp as any).populateForm(testFormDef, savedData, []);

      expect(comp.formGroup.set).toHaveBeenCalled();
      const fg: FormGroup = comp.formGroup.set.mock.calls[0][0];
      // Should retain custom supplier
      expect(fg.get('supplier_name')?.value).toBe('Custom Fabricator Ltd');
      // Should prefill empty customer_name and missing project_title
      expect(fg.get('customer_name')?.value).toBe('Acme Infrastructure');
      expect(fg.get('project_title')?.value).toBe('Substation Expansion Project');
    });
  });

  describe('Form Dialog Button Disabled Validation', () => {
    it('should calculate isSaveDisabled as true when form is invalid or saving or deleting', () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.isFormInvalid = () => true;
      comp.saving = () => false;
      comp.deleting = () => false;
      comp.loading = () => false;

      // When form is invalid
      expect(comp.checkSaveDisabled()).toBe(true);

      // When form is valid but saving is true
      comp.isFormInvalid = () => false;
      comp.saving = () => true;
      expect(comp.checkSaveDisabled()).toBe(true);

      // When form is valid but deleting is true
      comp.saving = () => false;
      comp.deleting = () => true;
      expect(comp.checkSaveDisabled()).toBe(true);

      // When form is valid and not saving/deleting
      comp.deleting = () => false;
      expect(comp.checkSaveDisabled()).toBe(false);
    });

    it('should stop saveStep and notify with warning when formGroup is invalid', () => {
      const comp = Object.create(StepFormDialog.prototype);
      const mockFormApiService = {
        createEntry: vi.fn(),
        updateEntry: vi.fn(),
      };
      const mockMessageService = { add: vi.fn() };
      const markAllAsTouched = vi.fn();

      comp.formApiService = mockFormApiService;
      comp.messageService = mockMessageService;
      comp.projectId = () => 10;
      comp.resolvedDef = () => mockFormDef;
      comp.saving = { set: vi.fn() };
      comp.isFormInvalid = { set: vi.fn() };
      comp.formGroup = () => ({
        invalid: true,
        markAllAsTouched,
        value: { pqb_title: '', pqb_no: '' },
      });

      comp.saveStep();

      expect(markAllAsTouched).toHaveBeenCalled();
      expect(mockMessageService.add).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: 'warn',
          summary: 'Required Fields Missing',
        }),
      );
      expect(mockFormApiService.createEntry).not.toHaveBeenCalled();
      expect(comp.saving.set).not.toHaveBeenCalled();
    });

    it('should calculate total_net_amount, gst_amount, and total_gross_amount during saveStep when GST is present', () => {
      const comp = Object.create(StepFormDialog.prototype);
      const mockFormApiService = {
        createEntry: vi.fn().mockReturnValue(of({ id: 100 })),
        updateEntry: vi.fn(),
      };
      const mockMessageService = { add: vi.fn() };

      const defWithGst = {
        ...mockFormDef,
        fields: [
          ...mockFormDef.fields,
          { key: 'gst_rate_pct', label: 'GST %', type: 'number' },
        ],
        tableConfig: {
          key: 'table_items',
          columns: [{ key: 'total_amount', label: 'Total', type: 'currency' }],
          autoCalculateTotal: true,
          totalKey: 'total_amount',
        },
      };

      comp.formApiService = mockFormApiService;
      comp.messageService = mockMessageService;
      comp.projectId = () => 10;
      comp.resolvedDef = () => defWithGst;
      comp.step = () => null;
      comp.saving = { set: vi.fn() };
      comp.formGroup = () => ({
        invalid: false,
        value: { pqb_title: 'Title', pqb_no: '001', gst_rate_pct: 18 },
      });
      comp.tableFormArray = () => ({
        value: [
          { sr_no: 1, description: 'Item 1', total_amount: 10000 },
          { sr_no: 2, description: 'Item 2', total_amount: 20000 },
        ],
      });
      comp.uploadedFiles = () => [];
      comp.stepRemarks = () => [];
      comp.stepSaved = { emit: vi.fn() };
      comp.close = vi.fn();
      comp.tableNetAmount = () => 30000;
      comp.hasTableGst = () => true;
      comp.tableGstAmount = () => 5400;
      comp.tableGrossTotalSum = () => 35400;

      comp.saveStep();

      expect(mockFormApiService.createEntry).toHaveBeenCalledWith(
        defWithGst,
        10,
        expect.objectContaining({
          total_net_amount: 30000,
          gst_amount: 5400,
          total_gross_amount: 35400,
        }),
        [],
      );
    });

    it('should set total_gross_amount equal to total_net_amount during saveStep when GST is not present', () => {
      const comp = Object.create(StepFormDialog.prototype);
      const mockFormApiService = {
        createEntry: vi.fn().mockReturnValue(of({ id: 101 })),
        updateEntry: vi.fn(),
      };
      const mockMessageService = { add: vi.fn() };

      const defWithoutGst = {
        ...mockFormDef,
        tableConfig: {
          key: 'table_items',
          columns: [{ key: 'total_amount', label: 'Total', type: 'currency' }],
          autoCalculateTotal: true,
          totalKey: 'total_amount',
        },
      };

      comp.formApiService = mockFormApiService;
      comp.messageService = mockMessageService;
      comp.projectId = () => 10;
      comp.resolvedDef = () => defWithoutGst;
      comp.step = () => null;
      comp.saving = { set: vi.fn() };
      comp.formGroup = () => ({
        invalid: false,
        value: { pqb_title: 'Title', pqb_no: '001' },
      });
      comp.tableFormArray = () => ({
        value: [{ sr_no: 1, description: 'Item 1', total_amount: 5000 }],
      });
      comp.uploadedFiles = () => [];
      comp.stepRemarks = () => [];
      comp.stepSaved = { emit: vi.fn() };
      comp.close = vi.fn();
      comp.tableNetAmount = () => 5000;
      comp.hasTableGst = () => false;

      comp.saveStep();

      expect(mockFormApiService.createEntry).toHaveBeenCalledWith(
        defWithoutGst,
        10,
        expect.objectContaining({
          total_net_amount: 5000,
          total_gross_amount: 5000,
        }),
        [],
      );
    });

    it('should keep total_net_amount and exclude table GST for FORM_10_COST_SHEET dialog', () => {
      const comp = Object.create(StepFormDialog.prototype);
      const mockFormApiService = {
        createEntry: vi.fn().mockReturnValue(of({ id: 110 })),
        updateEntry: vi.fn(),
      };
      const mockMessageService = { add: vi.fn() };

      const costSheetDef: FormDefinition = {
        id: 10,
        formCode: 'FORM_10_COST_SHEET',
        name: 'Cost Sheet',
        category: 'Sourcing & Quotations',
        phaseId: 'phase-2',
        icon: 'pi pi-calculator',
        description: 'Cost Sheet',
        fields: [
          { key: 'project_title', label: 'Project Title', type: 'text' },
          { key: 'total_amount_eur', label: 'Total Amount in EUR', type: 'currency' },
          { key: 'gst_pct', label: 'GST %', type: 'number' },
          { key: 'gst_amount', label: 'GST Amount', type: 'currency' },
        ],
        tableConfig: {
          title: 'Cost Sheet Line Items & Landed Cost Breakdown',
          autoCalculateTotal: true,
          quantityKey: 'quantity',
          unitPriceKey: 'price_per_unit_eur',
          totalKey: 'total_price_eur',
          columns: [
            { key: 'sr_no', label: 'Sr. No.', type: 'number' },
            { key: 'description', label: 'Item Description', type: 'text' },
            { key: 'item_code', label: 'Item Code', type: 'text' },
            { key: 'price_per_unit_eur', label: 'Price Per Unit [EUR]', type: 'currency' },
            { key: 'quantity', label: 'Quantity', type: 'number' },
          ],
        },
        uploads: [],
      };

      comp.formApiService = mockFormApiService;
      comp.messageService = mockMessageService;
      comp.projectId = () => 15;
      comp.resolvedDef = () => costSheetDef;
      comp.step = () => null;
      comp.saving = { set: vi.fn() };
      comp.formGroup = () => ({
        invalid: false,
        value: {
          project_title: 'Turbine Project',
          gst_pct: 18,
          gst_amount: 45000,
        },
      });
      comp.tableFormArray = () => ({
        value: [
          { sr_no: 1, description: 'Motor', item_code: 'M-1', price_per_unit_eur: 1500, quantity: 2, total_price_eur: 3000 },
          { sr_no: 2, description: 'Sensor', item_code: 'S-1', price_per_unit_eur: 500, quantity: 4, total_price_eur: 2000 },
        ],
      });
      comp.uploadedFiles = () => [];
      comp.stepRemarks = () => [];
      comp.stepSaved = { emit: vi.fn() };
      comp.close = vi.fn();
      comp.tableNetAmount = () => 5000;
      comp.tableTotalSum = () => 5000;
      comp.hasTableGst = () => false;

      comp.saveStep();

      expect(mockFormApiService.createEntry).toHaveBeenCalledWith(
        costSheetDef,
        15,
        expect.objectContaining({
          total_net_amount: 5000,
          total_amount_eur: 5000,
          gst_pct: 18,
          gst_amount: 45000,
        }),
        [],
      );
    });
  });

  describe('Quotation from Supplier Dynamic Currency Selection & Table Updating', () => {
    const supplierQuotationDef: FormDefinition = {
      id: 11,
      formCode: 'FORM_11_SUPPLIER_QUOTATION',
      name: 'Quotation from Supplier',
      category: 'Sourcing & Quotations',
      phaseId: 'phase-2',
      icon: 'pi pi-tags',
      description: 'Detailed quotation received from vendor',
      apiEndpoint: '/api/v1/supplier-quotations',
      uploads: [],
      fields: [
        { key: 'supplier_name', label: 'Supplier Name', type: 'text', required: true },
        { key: 'quotation_no', label: 'Quotation No.', type: 'text', required: true },
        { key: 'quotation_value', label: 'Quotation Value', type: 'currency', hasCurrencySelect: true },
      ],
      tableConfig: {
        title: 'Quoted Materials & Pricing',
        autoCalculateTotal: true,
        columns: [
          { key: 'sr_no', label: 'Sr. No.', type: 'number' },
          { key: 'description', label: 'Description', type: 'text' },
          { key: 'quantity', label: 'Quantity', type: 'number' },
          { key: 'unit_price', label: 'Unit Price', type: 'currency' },
          { key: 'total_amount', label: 'Total Amount', type: 'currency' },
        ],
      },
    };

    it('should identify quotation_value as currency field with select', () => {
      const comp = Object.create(StepFormDialog.prototype);
      const qvField = supplierQuotationDef.fields.find((f) => f.key === 'quotation_value');
      expect(comp.isCurrencyWithSelect(qvField!)).toBe(true);

      const regularField = supplierQuotationDef.fields.find((f) => f.key === 'supplier_name');
      expect(comp.isCurrencyWithSelect(regularField!)).toBe(false);
    });

    it('should dynamically update currency and column headers on currency selection', () => {
      const comp = Object.create(StepFormDialog.prototype);
      const fg = new FormGroup({
        currency: new FormControl('INR'),
        quotation_value: new FormControl(50000),
      });
      comp.formGroup = () => fg;
      comp.resolvedDef = () => supplierQuotationDef;
      comp.selectedCurrency = {
        val: 'INR',
        set(v: string) { this.val = v; },
      };
      // Bind signals as functions
      const curSig = () => comp.selectedCurrency.val;
      comp.selectedCurrency = Object.assign(curSig, comp.selectedCurrency);
      comp.tableCurrencySymbol = () => comp.selectedCurrency() === 'USD' ? '$' : (comp.selectedCurrency() === 'EUR' ? '€' : '₹');
      comp.formVersion = { update: vi.fn() };

      const unitPriceCol = supplierQuotationDef.tableConfig!.columns.find((c) => c.key === 'unit_price')!;
      const totalAmountCol = supplierQuotationDef.tableConfig!.columns.find((c) => c.key === 'total_amount')!;

      // Default state: INR
      expect(comp.getColumnLabel(unitPriceCol)).toBe('Unit Price (₹)');
      expect(comp.getColumnLabel(totalAmountCol)).toBe('Total Amount (₹)');

      // User changes currency to USD
      comp.onCurrencyChange('USD');

      expect(comp.selectedCurrency()).toBe('USD');
      expect(comp.tableCurrencySymbol()).toBe('$');
      expect(fg.get('currency')?.value).toBe('USD');

      // Table column headers dynamically update to USD ($)
      expect(comp.getColumnLabel(unitPriceCol)).toBe('Unit Price ($)');
      expect(comp.getColumnLabel(totalAmountCol)).toBe('Total Amount ($)');

      // User changes currency to EUR
      comp.onCurrencyChange('EUR');
      expect(comp.selectedCurrency()).toBe('EUR');
      expect(comp.tableCurrencySymbol()).toBe('€');
      expect(comp.getColumnLabel(unitPriceCol)).toBe('Unit Price (€)');
      expect(comp.getColumnLabel(totalAmountCol)).toBe('Total Amount (€)');
    });

    it('should include selected currency and symbol in payload on save', () => {
      const comp = Object.create(StepFormDialog.prototype);
      const mockFormApiService = {
        createEntry: vi.fn().mockReturnValue(of({ id: 101, step_name: 'Quotation from Supplier' })),
        updateEntry: vi.fn().mockReturnValue(of({ id: 101, step_name: 'Quotation from Supplier' })),
      };

      comp.formApiService = mockFormApiService;
      comp.messageService = { add: vi.fn() };
      comp.projectId = () => 42;
      comp.resolvedDef = () => supplierQuotationDef;
      comp.step = () => null;
      comp.saving = { set: vi.fn() };
      comp.selectedCurrency = () => 'EUR';

      const fg = new FormGroup({
        supplier_name: new FormControl('Global Tech Vendor'),
        quotation_no: new FormControl('QT-2026-099'),
        quotation_value: new FormControl(75000),
        currency: new FormControl('EUR'),
      });
      comp.formGroup = () => fg;
      comp.tableFormArray = () => ({
        value: [{ sr_no: 1, description: 'Motor Parts', quantity: 10, unit_price: 7500, total_amount: 75000 }],
      });
      comp.uploadedFiles = () => [];
      comp.stepRemarks = () => [];
      comp.stepSaved = { emit: vi.fn() };
      comp.close = vi.fn();
      comp.tableNetAmount = () => 75000;
      comp.hasTableGst = () => false;

      comp.saveStep();

      expect(mockFormApiService.createEntry).toHaveBeenCalledWith(
        supplierQuotationDef,
        42,
        expect.objectContaining({
          currency: 'EUR',
          quotation_value: 75000,
          total_net_amount: 75000,
        }),
        [],
      );
    });
  });

  describe('Form 2: Bid Document for PQB Auto-Patching from National PQB Latest API', () => {
    const pqbBidDocDef: FormDefinition = {
      id: 2,
      formCode: 'FORM_02_PQB_BID_DOCUMENT',
      name: 'Bid Document for PQB',
      category: 'Pre-Bidding & Tenders',
      phaseId: 'phase-1',
      icon: 'pi pi-book',
      description: 'Documentation for PQB submission',
      apiEndpoint: '/api/v1/pqb-bid-documents',
      fields: [
        { key: 'pqb_title', label: 'PQB Title', type: 'text', required: true },
        { key: 'pqb_no', label: 'PQB No.', type: 'text', required: true },
        { key: 'pqb_issue_date', label: 'PQB Issue Date', type: 'date' },
        { key: 'pqb_closing_date_time', label: 'PQB Closing Date & Time', type: 'datetime' },
        { key: 'pqb_opening_date_time', label: 'PQB Opening Date & Time', type: 'datetime' },
        { key: 'total_no_corrigendum_issued', label: 'Total No. Corrigendum Issued', type: 'number' },
      ],
      tableConfig: {
        title: 'Requirements',
        columns: [
          { key: 'sr_no', label: 'Sr. No.', type: 'number', width: '80px' },
          { key: 'description', label: 'Description', type: 'text' },
          { key: 'quantity', label: 'Quantity', type: 'number', width: '110px' },
        ],
      },
      uploads: [{ key: 'upload_bid_document_pqb', label: 'Upload' }],
    };

    it('should patch pqb_title and pqb_no when loadFromNationalPreQualificationBid succeeds', () => {
      const comp = Object.create(StepFormDialog.prototype);
      const fg = new FormGroup({
        pqb_title: new FormControl(''),
        pqb_no: new FormControl(''),
        pqb_issue_date: new FormControl(null),
        pqb_closing_date_time: new FormControl(null),
        pqb_opening_date_time: new FormControl(null),
      });

      const mockPqbService = {
        getLatest: vi.fn().mockReturnValue(
          of({
            pqb_title: 'National Grid High Voltage Substation',
            pqb_no: 'GRID-PQB-2026-99',
            pqb_issuing_date: '2026-04-10',
            pqb_closing_date_time: '2026-04-25T18:00',
            pqb_opening_date_time: '2026-04-26T10:00',
          }),
        ),
      };

      comp.projectId = () => 50;
      comp.preQualificationBidService = mockPqbService;
      comp.fetchingNationalPqb = { set: vi.fn() };
      comp.formGroup = () => fg;
      comp.formVersion = { update: vi.fn() };
      comp.cdr = { markForCheck: vi.fn() };
      comp.messageService = { add: vi.fn() };

      comp.loadFromNationalPreQualificationBid(true);

      expect(mockPqbService.getLatest).toHaveBeenCalledWith(50);
      expect(fg.get('pqb_title')?.value).toBe('National Grid High Voltage Substation');
      expect(fg.get('pqb_no')?.value).toBe('GRID-PQB-2026-99');
      expect(fg.get('pqb_issue_date')?.value).toBeDefined();
      expect(comp.messageService.add).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: 'success',
          summary: 'PQB Details Patched',
        }),
      );
    });

    it('should show warning if no National PQB is found for the project', () => {
      const comp = Object.create(StepFormDialog.prototype);
      const fg = new FormGroup({
        pqb_title: new FormControl(''),
        pqb_no: new FormControl(''),
      });

      const mockPqbService = {
        getLatest: vi.fn().mockReturnValue(of(null)),
      };

      comp.projectId = () => 50;
      comp.preQualificationBidService = mockPqbService;
      comp.fetchingNationalPqb = { set: vi.fn() };
      comp.formGroup = () => fg;
      comp.formVersion = { update: vi.fn() };
      comp.cdr = { markForCheck: vi.fn() };
      comp.messageService = { add: vi.fn() };

      comp.loadFromNationalPreQualificationBid(true);

      expect(comp.messageService.add).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: 'warn',
          summary: 'National PQB Not Found',
        }),
      );
      expect(fg.get('pqb_title')?.value).toBe('');
      expect(fg.get('pqb_no')?.value).toBe('');
    });

    it('should auto-trigger loadFromNationalPreQualificationBid in ADD mode for FORM_02_PQB_BID_DOCUMENT', () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.activeTab = { set: vi.fn() };
      comp.newRemarkInput = { set: vi.fn() };
      comp.ensureProjectMetadata = vi.fn();
      comp.projectId = () => 77;
      comp.resolvedDef = { set: vi.fn() };
      comp.populateForm = vi.fn();
      comp.loadFromNationalPreQualificationBid = vi.fn();

      comp.initializeModal(null, pqbBidDocDef);

      expect(comp.resolvedDef.set).toHaveBeenCalledWith(pqbBidDocDef);
      expect(comp.populateForm).toHaveBeenCalledWith(pqbBidDocDef, {}, []);
      expect(comp.loadFromNationalPreQualificationBid).toHaveBeenCalledWith(false);
    });

    it('should populate pricing table from latest Corrigendum when corrigendum exists with items', () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.createTableRowGroup = StepFormDialog.prototype['createTableRowGroup'];
      comp.extractCorrigendumItems = StepFormDialog.prototype['extractCorrigendumItems'];
      comp.populatePqbPricingTable = StepFormDialog.prototype['populatePqbPricingTable'];
      comp.parseQuantityItemsFromRow = StepFormDialog.prototype['parseQuantityItemsFromRow'];

      const fg = new FormGroup({
        pqb_title: new FormControl(''),
        pqb_no: new FormControl(''),
        total_no_corrigendum_issued: new FormControl(null),
      });

      const tableArray = signal<FormArray<FormGroup>>(new FormArray<FormGroup>([]));
      comp.tableFormArray = tableArray;
      comp.tableVersion = { update: vi.fn() };
      comp.formVersion = { update: vi.fn() };
      comp.cdr = { markForCheck: vi.fn() };
      comp.messageService = { add: vi.fn() };
      comp.fetchingNationalPqb = { set: vi.fn() };
      comp.projectId = () => 42;
      comp.formGroup = () => fg;
      comp.resolvedDef = () => pqbBidDocDef;

      const mockFormApi = {
        getLatestCorrigendum: vi.fn().mockReturnValue(
          of({
            id: 8,
            project_id: 42,
            corrigendum_no: 'CORR-01',
            tender_title: 'Turbine Procurement PQB',
            against_ref_no: 'TP-PQB-2026',
            corrigendum_quantity_items: [
              { corrigendum_description: 'Turbine Rotor Upgraded', corrigendum_quantity: 12, corrigendum_unit: 'Nos' },
              { corrigendum_description: 'Shaft Seal', corrigendum_quantity: 24, corrigendum_unit: 'Sets' },
            ],
          }),
        ),
      };

      const mockPqbService = {
        getLatest: vi.fn(),
      };

      comp.formApiService = mockFormApi;
      comp.preQualificationBidService = mockPqbService;
      comp.hasCorrigendumStep = () => true;

      comp.loadFromNationalPreQualificationBid(true);

      expect(mockFormApi.getLatestCorrigendum).toHaveBeenCalledWith(42);
      expect(mockPqbService.getLatest).not.toHaveBeenCalled();
      expect(fg.get('pqb_title')?.value).toBe('Turbine Procurement PQB');
      expect(fg.get('pqb_no')?.value).toBe('TP-PQB-2026');
      expect(fg.get('total_no_corrigendum_issued')?.value).toBe(1);

      // Verify that the pricing table rows come from Corrigendum items (not old PQB item)
      const rows = tableArray().controls;
      expect(rows.length).toBe(2);
      expect(rows[0].get('description')?.value).toBe('Turbine Rotor Upgraded');
      expect(rows[0].get('quantity')?.value).toBe(12);
      expect(rows[1].get('description')?.value).toBe('Shaft Seal');
      expect(rows[1].get('quantity')?.value).toBe(24);
      expect(comp.messageService.add).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: 'success',
          summary: 'Requirements Loaded from Corrigendum',
        }),
      );
    });

    it('should populate pricing table from latest National PQB when no corrigendum is available', () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.createTableRowGroup = StepFormDialog.prototype['createTableRowGroup'];
      comp.extractCorrigendumItems = StepFormDialog.prototype['extractCorrigendumItems'];
      comp.populatePqbPricingTable = StepFormDialog.prototype['populatePqbPricingTable'];
      comp.parseQuantityItemsFromRow = StepFormDialog.prototype['parseQuantityItemsFromRow'];
      comp.isCorrigendumAvailable = StepFormDialog.prototype['isCorrigendumAvailable'];
      comp.fetchFromNationalPqb = StepFormDialog.prototype['fetchFromNationalPqb'];

      const fg = new FormGroup({
        pqb_title: new FormControl(''),
        pqb_no: new FormControl(''),
        total_no_corrigendum_issued: new FormControl(null),
      });

      const tableArray = signal<FormArray<FormGroup>>(new FormArray<FormGroup>([]));
      comp.tableFormArray = tableArray;
      comp.tableVersion = { update: vi.fn() };
      comp.formVersion = { update: vi.fn() };
      comp.cdr = { markForCheck: vi.fn() };
      comp.messageService = { add: vi.fn() };
      comp.fetchingNationalPqb = { set: vi.fn() };
      comp.projectId = () => 42;
      comp.formGroup = () => fg;
      comp.resolvedDef = () => pqbBidDocDef;
      comp.hasCorrigendumStep = () => false;

      const mockFormApi = {
        getLatestCorrigendum: vi.fn(),
      };

      const mockPqbService = {
        getLatest: vi.fn().mockReturnValue(
          of({
            pqb_title: 'Hydel Station PQB',
            pqb_no: 'HYD-PQB-99',
            items: [
              { sr_no: 1, description: 'Hydraulic Valve', quantity: 50, unit: 'Nos' },
              { sr_no: 2, description: 'Pressure Gauge', quantity: 15, unit: 'Nos' },
            ],
          }),
        ),
      };

      comp.formApiService = mockFormApi;
      comp.preQualificationBidService = mockPqbService;

      comp.loadFromNationalPreQualificationBid(true);

      // Verify that Corrigendum API is NOT called when not available
      expect(mockFormApi.getLatestCorrigendum).not.toHaveBeenCalled();
      // Verify that National PQB API is called
      expect(mockPqbService.getLatest).toHaveBeenCalledWith(42);
      expect(fg.get('pqb_title')?.value).toBe('Hydel Station PQB');
      expect(fg.get('pqb_no')?.value).toBe('HYD-PQB-99');
      expect(fg.get('total_no_corrigendum_issued')?.value).toBe(0);

      // Verify that the pricing table rows come from National PQB items
      const rows = tableArray().controls;
      expect(rows.length).toBe(2);
      expect(rows[0].get('description')?.value).toBe('Hydraulic Valve');
      expect(rows[0].get('quantity')?.value).toBe(50);
      expect(rows[1].get('description')?.value).toBe('Pressure Gauge');
      expect(rows[1].get('quantity')?.value).toBe(15);
      expect(comp.messageService.add).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: 'success',
          summary: 'Requirements Loaded from National PQB',
        }),
      );
    });

    it('should determine source strictly from existingSteps: call only Corrigendum when available, never calling both', () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.createTableRowGroup = StepFormDialog.prototype['createTableRowGroup'];
      comp.extractCorrigendumItems = StepFormDialog.prototype['extractCorrigendumItems'];
      comp.populatePqbPricingTable = StepFormDialog.prototype['populatePqbPricingTable'];
      comp.isCorrigendumAvailable = StepFormDialog.prototype['isCorrigendumAvailable'];
      comp.fetchFromCorrigendum = StepFormDialog.prototype['fetchFromCorrigendum'];
      comp.fetchFromNationalPqb = StepFormDialog.prototype['fetchFromNationalPqb'];
      comp.extractDateFromSpecRow = StepFormDialog.prototype['extractDateFromSpecRow'];

      const fg = new FormGroup({
        pqb_title: new FormControl(''),
        pqb_no: new FormControl(''),
        pqb_closing_date_time: new FormControl(null),
        pqb_opening_date_time: new FormControl(null),
        total_no_corrigendum_issued: new FormControl(null),
      });

      const tableArray = signal<FormArray<FormGroup>>(new FormArray<FormGroup>([]));
      comp.tableFormArray = tableArray;
      comp.tableVersion = { update: vi.fn() };
      comp.formVersion = { update: vi.fn() };
      comp.cdr = { markForCheck: vi.fn() };
      comp.messageService = { add: vi.fn() };
      comp.fetchingNationalPqb = { set: vi.fn() };
      comp.projectId = () => 42;
      comp.formGroup = () => fg;
      comp.resolvedDef = () => pqbBidDocDef;

      // Project has both PQB and Corrigendum in pipeline steps
      const existingSteps: ProjectStep[] = [
        {
          id: 1,
          project_id: 42,
          step_number: 1,
          step_name: 'National Pre-Qualification Bid (PQB)',
          description: '',
          form_code: 'FORM_01_PQB',
          status: 'completed',
          progress_percentage: 100,
          completed_at: null,
          data: { pqb_title: 'Original Title', pqb_no: 'ORIG-01' },
        },
        {
          id: 2,
          project_id: 42,
          step_number: 2,
          step_name: 'Corrigendum',
          description: '',
          form_code: 'FORM_03_CORRIGENDUM',
          status: 'completed',
          progress_percentage: 100,
          completed_at: null,
          data: { ref_title: 'Updated Corrigendum Title', against_ref_no: 'CORR-REF-01' },
        },
      ];
      comp.existingSteps = () => existingSteps;

      const mockFormApi = {
        getLatestCorrigendum: vi.fn().mockReturnValue(
          of({
            id: 20,
            project_id: 42,
            corrigendum_no: 'CORR-01',
            tender_title: 'Updated Corrigendum Title',
            against_ref_no: 'CORR-REF-01',
            closing_date_time: '2026-12-15T15:00:00',
            opening_date_time: '2026-12-16T11:00:00',
            items: [],
          }),
        ),
      };

      const mockPqbService = {
        getLatest: vi.fn(),
      };

      comp.formApiService = mockFormApi;
      comp.preQualificationBidService = mockPqbService;

      comp.loadFromNationalPreQualificationBid(true);

      // Must call Corrigendum API
      expect(mockFormApi.getLatestCorrigendum).toHaveBeenCalledTimes(1);
      expect(mockFormApi.getLatestCorrigendum).toHaveBeenCalledWith(42);
      // Must NOT call NPQB API
      expect(mockPqbService.getLatest).not.toHaveBeenCalled();

      expect(fg.get('pqb_title')?.value).toBe('Updated Corrigendum Title');
      expect(fg.get('pqb_no')?.value).toBe('CORR-REF-01');
      expect(fg.get('total_no_corrigendum_issued')?.value).toBe(1);
      expect(fg.get('pqb_closing_date_time')?.value).toBeDefined();
      expect(fg.get('pqb_opening_date_time')?.value).toBeDefined();
    });

    it('should determine source strictly from existingSteps: call only National PQB when Corrigendum is absent, never calling Corrigendum API', () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.createTableRowGroup = StepFormDialog.prototype['createTableRowGroup'];
      comp.extractCorrigendumItems = StepFormDialog.prototype['extractCorrigendumItems'];
      comp.populatePqbPricingTable = StepFormDialog.prototype['populatePqbPricingTable'];
      comp.isCorrigendumAvailable = StepFormDialog.prototype['isCorrigendumAvailable'];
      comp.fetchFromCorrigendum = StepFormDialog.prototype['fetchFromCorrigendum'];
      comp.fetchFromNationalPqb = StepFormDialog.prototype['fetchFromNationalPqb'];

      const fg = new FormGroup({
        pqb_title: new FormControl(''),
        pqb_no: new FormControl(''),
        total_no_corrigendum_issued: new FormControl(null),
      });

      const tableArray = signal<FormArray<FormGroup>>(new FormArray<FormGroup>([]));
      comp.tableFormArray = tableArray;
      comp.tableVersion = { update: vi.fn() };
      comp.formVersion = { update: vi.fn() };
      comp.cdr = { markForCheck: vi.fn() };
      comp.messageService = { add: vi.fn() };
      comp.fetchingNationalPqb = { set: vi.fn() };
      comp.projectId = () => 42;
      comp.formGroup = () => fg;
      comp.resolvedDef = () => pqbBidDocDef;

      // Project only has National PQB, NO Corrigendum
      const existingSteps: ProjectStep[] = [
        {
          id: 1,
          project_id: 42,
          step_number: 1,
          step_name: 'National Pre-Qualification Bid (PQB)',
          description: '',
          form_code: 'FORM_01_PQB',
          status: 'completed',
          progress_percentage: 100,
          completed_at: null,
          data: { pqb_title: 'Original Title', pqb_no: 'ORIG-01' },
        },
      ];
      comp.existingSteps = () => existingSteps;

      const mockFormApi = {
        getLatestCorrigendum: vi.fn(),
      };

      const mockPqbService = {
        getLatest: vi.fn().mockReturnValue(
          of({
            pqb_title: 'Original Title',
            pqb_no: 'ORIG-01',
            items: [{ sr_no: 1, description: 'Power Transformer', quantity: 2, unit: 'Sets' }],
          }),
        ),
      };

      comp.formApiService = mockFormApi;
      comp.preQualificationBidService = mockPqbService;

      comp.loadFromNationalPreQualificationBid(true);

      // Must NOT call Corrigendum API
      expect(mockFormApi.getLatestCorrigendum).not.toHaveBeenCalled();
      // Must call NPQB API
      expect(mockPqbService.getLatest).toHaveBeenCalledTimes(1);
      expect(mockPqbService.getLatest).toHaveBeenCalledWith(42);

      expect(fg.get('pqb_title')?.value).toBe('Original Title');
      expect(fg.get('pqb_no')?.value).toBe('ORIG-01');
      expect(fg.get('total_no_corrigendum_issued')?.value).toBe(0);
    });
  });

  describe('Form 4: Limited Tender Enquiry (LTE) Auto-Patching from National PQB Latest', () => {
    const lteDef = getFormDefinition('FORM_04_LTE')!;

    it('should patch pqb_no and Requirements table from latest National PQB in FORM_04_LTE', () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.createTableRowGroup = StepFormDialog.prototype['createTableRowGroup'];
      comp.populatePqbPricingTable = StepFormDialog.prototype['populatePqbPricingTable'];
      comp.loadFromNationalPreQualificationBid = StepFormDialog.prototype['loadFromNationalPreQualificationBid'];
      comp.fetchFromNationalPqb = StepFormDialog.prototype['fetchFromNationalPqb'];

      const fg = new FormGroup({
        pqb_no: new FormControl(''),
        tender_title: new FormControl(''),
        tender_enquiry_no: new FormControl('LTE-101'),
      });

      const tableArray = signal<FormArray<FormGroup>>(new FormArray<FormGroup>([]));
      comp.tableFormArray = tableArray;
      comp.tableVersion = { update: vi.fn() };
      comp.formVersion = { update: vi.fn() };
      comp.cdr = { markForCheck: vi.fn() };
      comp.messageService = { add: vi.fn() };
      comp.fetchingNationalPqb = { set: vi.fn() };
      comp.projectId = () => 50;
      comp.formGroup = () => fg;
      comp.resolvedDef = () => lteDef;
      comp.isLimitedTenderEnquiry = () => true;

      const mockLatestPqb = {
        id: 99,
        project_id: 50,
        pqb_title: 'Turbine Overhaul Package',
        pqb_no: 'PQB-TO-2026',
        items: [
          { description: 'Turbine Rotor', unit: 'Nos', quantity: 2 },
          { description: 'Stator Vane', unit: 'Sets', quantity: 4 },
        ],
      };

      const mockPqbService = {
        getLatest: vi.fn().mockReturnValue(of(mockLatestPqb)),
      };
      comp.preQualificationBidService = mockPqbService;

      comp.loadFromNationalPreQualificationBid(true);

      expect(mockPqbService.getLatest).toHaveBeenCalledWith(50);
      expect(fg.get('pqb_no')?.value).toBe('PQB-TO-2026');
      expect(fg.get('tender_title')?.value).toBe('Turbine Overhaul Package');

      const rows = tableArray().controls;
      expect(rows.length).toBe(2);
      expect(rows[0].get('description')?.value).toBe('Turbine Rotor');
      expect(rows[0].get('unit')?.value).toBe('Nos');
      expect(rows[0].get('quantity')?.value).toBe(2);
      expect(rows[1].get('description')?.value).toBe('Stator Vane');
      expect(rows[1].get('unit')?.value).toBe('Sets');
      expect(rows[1].get('quantity')?.value).toBe(4);

      expect(comp.messageService.add).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: 'success',
          summary: 'Requirements Loaded from National PQB',
        }),
      );
    });

    it('should always take from National PQB latest even when Corrigendum is available in the project for FORM_04_LTE', () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.createTableRowGroup = StepFormDialog.prototype['createTableRowGroup'];
      comp.populatePqbPricingTable = StepFormDialog.prototype['populatePqbPricingTable'];
      comp.loadFromNationalPreQualificationBid = StepFormDialog.prototype['loadFromNationalPreQualificationBid'];
      comp.fetchFromNationalPqb = StepFormDialog.prototype['fetchFromNationalPqb'];
      comp.fetchFromCorrigendum = vi.fn();

      const fg = new FormGroup({
        pqb_no: new FormControl(''),
        tender_title: new FormControl('Existing LTE Title'),
      });

      const tableArray = signal<FormArray<FormGroup>>(new FormArray<FormGroup>([]));
      comp.tableFormArray = tableArray;
      comp.tableVersion = { update: vi.fn() };
      comp.formVersion = { update: vi.fn() };
      comp.cdr = { markForCheck: vi.fn() };
      comp.messageService = { add: vi.fn() };
      comp.fetchingNationalPqb = { set: vi.fn() };
      comp.projectId = () => 50;
      comp.formGroup = () => fg;
      comp.resolvedDef = () => lteDef;
      comp.isLimitedTenderEnquiry = () => true;

      // Project has Corrigendum in steps
      comp.existingSteps = () => [
        {
          id: 3,
          project_id: 50,
          form_code: 'FORM_03_CORRIGENDUM',
          step_name: 'Corrigendum',
          status: 'completed',
          progress_percentage: 100,
          completed_at: null,
          data: {},
        },
      ];
      comp.hasCorrigendumStep = () => true;

      const mockLatestPqb = {
        id: 99,
        project_id: 50,
        pqb_title: 'Turbine Overhaul Package',
        pqb_no: 'PQB-TO-2026',
        items: [{ description: 'Main Bearing', unit: 'Nos', quantity: 6 }],
      };

      const mockPqbService = {
        getLatest: vi.fn().mockReturnValue(of(mockLatestPqb)),
      };
      const mockFormApi = {
        getLatestCorrigendum: vi.fn(),
      };

      comp.preQualificationBidService = mockPqbService;
      comp.formApiService = mockFormApi;

      comp.loadFromNationalPreQualificationBid(true);

      // Verify Corrigendum is NOT called, only National PQB
      expect(mockFormApi.getLatestCorrigendum).not.toHaveBeenCalled();
      expect(comp.fetchFromCorrigendum).not.toHaveBeenCalled();
      expect(mockPqbService.getLatest).toHaveBeenCalledWith(50);
      expect(fg.get('pqb_no')?.value).toBe('PQB-TO-2026');
      expect(tableArray().controls.length).toBe(1);
    });

    it('should auto-trigger loadFromNationalPreQualificationBid in ADD mode for FORM_04_LTE', () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.activeTab = { set: vi.fn() };
      comp.newRemarkInput = { set: vi.fn() };
      comp.ensureProjectMetadata = vi.fn();
      comp.projectId = () => 50;
      comp.resolvedDef = { set: vi.fn() };
      comp.populateForm = vi.fn();
      comp.loadFromNationalPreQualificationBid = vi.fn();

      comp.initializeModal(null, lteDef);

      expect(comp.resolvedDef.set).toHaveBeenCalledWith(lteDef);
      expect(comp.populateForm).toHaveBeenCalledWith(lteDef, {}, []);
      expect(comp.loadFromNationalPreQualificationBid).toHaveBeenCalledWith(false);
    });

    it('should compute pqbSourceStepName and pqbFetchButtonLabel appropriately for FORM_04_LTE', () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.resolvedDef = () => lteDef;
      comp.isLimitedTenderEnquiry = () => true;
      comp.hasCorrigendumStep = () => true; // even if corrigendum exists

      comp.getPqbSourceStepName = StepFormDialog.prototype['getPqbSourceStepName'];
      comp.getPqbFetchButtonLabel = StepFormDialog.prototype['getPqbFetchButtonLabel'];

      // Test pqbSourceStepName computed logic
      const sourceName = comp.getPqbSourceStepName();
      expect(sourceName).toBe('latest National Pre-Qualification Bid (PQB)');

      // Test pqbFetchButtonLabel computed logic
      const buttonLabel = comp.getPqbFetchButtonLabel();
      expect(buttonLabel).toBe('Fetch from National PQB');
    });
  });

  describe('Form 33: Single Tender Enquiry (STE) Auto-Patching from National PQB Latest', () => {
    const steDef = getFormDefinition('FORM_33_STE')!;

    it('should patch pqb_no, tender_title, and Requirements table from latest National PQB in FORM_33_STE', () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.createTableRowGroup = StepFormDialog.prototype['createTableRowGroup'];
      comp.populatePqbPricingTable = StepFormDialog.prototype['populatePqbPricingTable'];
      comp.loadFromNationalPreQualificationBid = StepFormDialog.prototype['loadFromNationalPreQualificationBid'];
      comp.fetchFromNationalPqb = StepFormDialog.prototype['fetchFromNationalPqb'];

      const fg = new FormGroup({
        pqb_no: new FormControl(''),
        tender_title: new FormControl(''),
        tender_no: new FormControl('STE-2026-001'),
      });

      const tableArray = signal<FormArray<FormGroup>>(new FormArray<FormGroup>([]));
      comp.tableFormArray = tableArray;
      comp.tableVersion = { update: vi.fn() };
      comp.formVersion = { update: vi.fn() };
      comp.cdr = { markForCheck: vi.fn() };
      comp.messageService = { add: vi.fn() };
      comp.fetchingNationalPqb = { set: vi.fn() };
      comp.projectId = () => 50;
      comp.formGroup = () => fg;
      comp.resolvedDef = () => steDef;
      comp.isSingleTenderEnquiry = () => true;

      const mockLatestPqb = {
        id: 88,
        project_id: 50,
        pqb_title: 'Critical Piping Spares Package',
        pqb_no: 'PQB-STE-888',
        items: [
          { description: 'High Pressure Pipe', unit: 'Mtr', quantity: 150 },
          { description: 'Flange Joint 100mm', unit: 'Nos', quantity: 24 },
        ],
      };

      const mockPqbService = {
        getLatest: vi.fn().mockReturnValue(of(mockLatestPqb)),
      };
      comp.preQualificationBidService = mockPqbService;

      comp.loadFromNationalPreQualificationBid(true);

      expect(mockPqbService.getLatest).toHaveBeenCalledWith(50);
      expect(fg.get('pqb_no')?.value).toBe('PQB-STE-888');
      expect(fg.get('tender_title')?.value).toBe('Critical Piping Spares Package');

      const rows = tableArray().controls;
      expect(rows.length).toBe(2);
      expect(rows[0].get('description')?.value).toBe('High Pressure Pipe');
      expect(rows[0].get('unit')?.value).toBe('Mtr');
      expect(rows[0].get('quantity')?.value).toBe(150);
      expect(rows[1].get('description')?.value).toBe('Flange Joint 100mm');
      expect(rows[1].get('unit')?.value).toBe('Nos');
      expect(rows[1].get('quantity')?.value).toBe(24);

      expect(comp.messageService.add).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: 'success',
          summary: 'Requirements Loaded from National PQB',
          detail: expect.stringContaining('Critical Piping Spares Package'),
        }),
      );
    });

    it('should always take from National PQB latest even when Corrigendum is available in the project for FORM_33_STE', () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.createTableRowGroup = StepFormDialog.prototype['createTableRowGroup'];
      comp.populatePqbPricingTable = StepFormDialog.prototype['populatePqbPricingTable'];
      comp.loadFromNationalPreQualificationBid = StepFormDialog.prototype['loadFromNationalPreQualificationBid'];
      comp.fetchFromNationalPqb = StepFormDialog.prototype['fetchFromNationalPqb'];
      comp.fetchFromCorrigendum = vi.fn();

      const fg = new FormGroup({
        pqb_no: new FormControl(''),
        tender_title: new FormControl(''),
      });

      const tableArray = signal<FormArray<FormGroup>>(new FormArray<FormGroup>([]));
      comp.tableFormArray = tableArray;
      comp.tableVersion = { update: vi.fn() };
      comp.formVersion = { update: vi.fn() };
      comp.cdr = { markForCheck: vi.fn() };
      comp.messageService = { add: vi.fn() };
      comp.fetchingNationalPqb = { set: vi.fn() };
      comp.projectId = () => 50;
      comp.formGroup = () => fg;
      comp.resolvedDef = () => steDef;
      comp.isSingleTenderEnquiry = () => true;

      // Project has Corrigendum step
      comp.existingSteps = () => [
        {
          id: 3,
          project_id: 50,
          form_code: 'FORM_03_CORRIGENDUM',
          step_name: 'Corrigendum',
          status: 'completed',
          progress_percentage: 100,
          completed_at: null,
          data: {},
        },
      ];
      comp.hasCorrigendumStep = () => true;

      const mockLatestPqb = {
        id: 88,
        project_id: 50,
        pqb_title: 'STE Boiler Package',
        pqb_no: 'PQB-STE-777',
        items: [{ description: 'Safety Valve', unit: 'Nos', quantity: 5 }],
      };

      const mockPqbService = {
        getLatest: vi.fn().mockReturnValue(of(mockLatestPqb)),
      };
      const mockFormApi = {
        getLatestCorrigendum: vi.fn(),
      };

      comp.preQualificationBidService = mockPqbService;
      comp.formApiService = mockFormApi;

      comp.loadFromNationalPreQualificationBid(true);

      expect(mockFormApi.getLatestCorrigendum).not.toHaveBeenCalled();
      expect(comp.fetchFromCorrigendum).not.toHaveBeenCalled();
      expect(mockPqbService.getLatest).toHaveBeenCalledWith(50);
      expect(fg.get('pqb_no')?.value).toBe('PQB-STE-777');
      expect(fg.get('tender_title')?.value).toBe('STE Boiler Package');
      expect(tableArray().controls.length).toBe(1);
    });

    it('should auto-trigger loadFromNationalPreQualificationBid in ADD mode for FORM_33_STE', () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.activeTab = { set: vi.fn() };
      comp.newRemarkInput = { set: vi.fn() };
      comp.ensureProjectMetadata = vi.fn();
      comp.projectId = () => 50;
      comp.resolvedDef = { set: vi.fn() };
      comp.populateForm = vi.fn();
      comp.loadFromNationalPreQualificationBid = vi.fn();

      comp.initializeModal(null, steDef);

      expect(comp.resolvedDef.set).toHaveBeenCalledWith(steDef);
      expect(comp.populateForm).toHaveBeenCalledWith(steDef, {}, []);
      expect(comp.loadFromNationalPreQualificationBid).toHaveBeenCalledWith(false);
    });

    it('should auto-trigger loadFromNationalPreQualificationBid in EDIT mode if pqb_no or tender_title or items are missing', () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.activeTab = { set: vi.fn() };
      comp.newRemarkInput = { set: vi.fn() };
      comp.ensureProjectMetadata = vi.fn();
      comp.projectId = () => 50;
      comp.resolvedDef = { set: vi.fn() };
      comp.loading = { set: vi.fn() };
      comp.populateForm = vi.fn();
      comp.loadFromNationalPreQualificationBid = vi.fn();

      const incompleteStep: ProjectStep = {
        id: 33,
        project_id: 50,
        form_code: 'FORM_33_STE',
        step_name: 'Single Tender Enquiry (STE)',
        description: 'Single tender enquiry (STE) terms',
        step_number: 7,
        step_order: 7,
        status: 'in_progress',
        progress_percentage: 50,
        completed_at: null,
        data: {
          tender_no: 'STE-999',
          // missing pqb_no, tender_title, items
        },
        remarks: [],
      };

      comp.formApiService = {
        getEntryById: vi.fn().mockReturnValue(of(incompleteStep)),
      };

      comp.initializeModal(incompleteStep, null);

      expect(comp.loadFromNationalPreQualificationBid).toHaveBeenCalledWith(false);
    });

    it('should compute pqbSourceStepName and pqbFetchButtonLabel appropriately for FORM_33_STE', () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.resolvedDef = () => steDef;
      comp.isSingleTenderEnquiry = () => true;
      comp.hasCorrigendumStep = () => true; // even if corrigendum exists

      comp.getPqbSourceStepName = StepFormDialog.prototype['getPqbSourceStepName'];
      comp.getPqbFetchButtonLabel = StepFormDialog.prototype['getPqbFetchButtonLabel'];

      const sourceName = comp.getPqbSourceStepName();
      expect(sourceName).toBe('latest National Pre-Qualification Bid (PQB)');

      const buttonLabel = comp.getPqbFetchButtonLabel();
      expect(buttonLabel).toBe('Fetch from National PQB');
    });
  });

  describe('Form 3: Corrigendum Auto-Patching & Comparison Table', () => {
    const corrigendumDef: FormDefinition = {
      id: 3,
      formCode: 'FORM_03_CORRIGENDUM',
      name: 'Corrigendum',
      category: 'Pre-Bidding & Tenders',
      phaseId: 'phase-1',
      icon: 'pi pi-sync',
      description: 'Corrigendum amendment notices issued against EOI, PQB, or Tender notices',
      apiEndpoint: '/api/v1/corrigendums',
      fields: [
        { key: 'corrigendum_no', label: 'Corrigendum No.', type: 'text', required: true },
        { key: 'against_ref_no', label: 'Against EOI / PQB / Tender No.', type: 'text', required: true },
        { key: 'ref_title', label: 'EOI / PQB / Tender Title', type: 'text' },
        { key: 'issue_date', label: 'Corrigendum Issue Date', type: 'date' },
      ],
      tableConfig: {
        title: 'Corrigendum Details',
        columns: [
          { key: 'sr_no', label: 'SR. NO.', type: 'number' },
          { key: 'as_per_tender_doc', label: 'AS PER EOI/PQB/TENDER DOCUMENT', type: 'textarea' },
          { key: 'as_per_corrigendum', label: 'AS PER CORRIGENDUM', type: 'textarea' },
        ],
      },
      uploads: []
    };

    it('should initialize 8 standard amendment rows when ensureCorrigendumDefaultRows is called on empty table', () => {
      const comp = Object.create(StepFormDialog.prototype);
      const tableArray = new FormArray<any>([]);

      comp.resolvedDef = () => getFormDefinition('FORM_03_CORRIGENDUM');
      comp.tableFormArray = Object.assign(() => tableArray, {
        set: (newArr: any) => {
          tableArray.clear();
          newArr.controls.forEach((c: any) => tableArray.push(c));
        },
      });
      comp.formVersion = { update: vi.fn() };
      comp.cdr = { markForCheck: vi.fn() };

      comp.ensureCorrigendumDefaultRows();

      expect(tableArray.length).toBe(8);
      expect(tableArray.at(0).get('sr_no')?.value).toBe(1);
      expect(tableArray.at(0).get('as_per_tender_doc')?.value).toBe('CLOSING DATE & TIME:');
      expect(tableArray.at(0).get('as_per_corrigendum')?.value).toBe('CLOSING DATE & TIME:');

      expect(tableArray.at(1).get('sr_no')?.value).toBe(2);
      expect(tableArray.at(1).get('as_per_tender_doc')?.value).toBe('OPENING DATE & TIME:');

      expect(tableArray.at(2).get('sr_no')?.value).toBe(3);
      expect(tableArray.at(2).get('as_per_tender_doc')?.value).toBe('QUANTITY: (TABLE)');

      expect(tableArray.at(3).get('sr_no')?.value).toBe(4);
      expect(tableArray.at(3).get('as_per_tender_doc')?.value).toBe('PAYMENT TERMS:');

      expect(tableArray.at(4).get('sr_no')?.value).toBe(5);
      expect(tableArray.at(4).get('as_per_tender_doc')?.value).toBe('EMD:');

      expect(tableArray.at(5).get('sr_no')?.value).toBe(6);
      expect(tableArray.at(5).get('as_per_tender_doc')?.value).toBe('DELIVERY SCHEDULE:');

      expect(tableArray.at(6).get('sr_no')?.value).toBe(7);
      expect(tableArray.at(6).get('as_per_tender_doc')?.value).toBe('TENDER FEE');

      expect(tableArray.at(7).get('sr_no')?.value).toBe(8);
      expect(tableArray.at(7).get('as_per_tender_doc')?.value).toBe('TECHNICAL SPECIFICATION:');
    });

    it('should patch title, tender no, and previous document values from a preceding LTE step', () => {
      const comp = Object.create(StepFormDialog.prototype);
      const fg = new FormGroup({
        corrigendum_no: new FormControl(''),
        against_ref_no: new FormControl(''),
        ref_title: new FormControl(''),
        issue_date: new FormControl(null),
      });

      const tableArray = new FormArray<any>([]);
      comp.resolvedDef = () => getFormDefinition('FORM_03_CORRIGENDUM');
      comp.formGroup = () => fg;
      comp.tableFormArray = Object.assign(() => tableArray, {
        set: (newArr: any) => {
          tableArray.clear();
          newArr.controls.forEach((c: any) => tableArray.push(c));
        },
      });
      comp.formVersion = { update: vi.fn() };
      comp.cdr = { markForCheck: vi.fn() };
      comp.messageService = { add: vi.fn() };
      comp.linkedTenderStep = { set: vi.fn() };
      comp.effectiveProjectTitle = () => 'Substation Project';

      const lteStep: ProjectStep = {
        id: 101,
        project_id: 15,
        step_number: 1,
        step_name: 'Limited Tender Enquiry (LTE)',
        description: 'LTE Step',
        form_code: 'FORM_04_LTE',
        status: 'completed',
        progress_percentage: 100,
        completed_at: '2026-06-15T10:00:00',
        data: {
          lte_title: 'Substation Transformer Procurement',
          lte_no: 'LTE-TRANS-2026-004',
          closing_date_time: '2026-06-15T15:00:00',
          opening_date_time: '2026-06-16T11:00:00',
          tender_fee: 5000,
          emd_amount: 150000,
          payment_terms: '100% against final inspection',
          delivery_schedule: '60 days from PO issuance',
          technical_specifications: 'Standard 400kV Power Transformer Specs v2',
          items: [
            { description: '400kV Step-up Transformer', quantity: 2, unit: 'Nos.' },
            { description: 'Surge Arrester Set', quantity: 6, unit: 'Sets' },
          ],
        },
      };

      comp.applyPreviousStepToCorrigendum(lteStep, true);

      expect(fg.get('ref_title')?.value).toBe('Substation Transformer Procurement');
      expect(fg.get('against_ref_no')?.value).toBe('LTE-TRANS-2026-004');

      expect(tableArray.length).toBe(8);
      // Row 1: Closing date & time
      expect(tableArray.at(0).get('as_per_tender_doc')?.value).toContain('CLOSING DATE & TIME:');

      // Row 2: Opening date & time
      expect(tableArray.at(1).get('as_per_tender_doc')?.value).toContain('OPENING DATE & TIME:');

      // Row 3: Quantity
      expect(tableArray.at(2).get('as_per_tender_doc')?.value).toContain('QUANTITY: (TABLE)');
      expect(tableArray.at(2).get('as_per_tender_doc')?.value).toContain('400kV Step-up Transformer');
      expect(tableArray.at(2).get('as_per_tender_doc')?.value).toContain('Surge Arrester Set');

      // Row 4: Payment terms
      expect(tableArray.at(3).get('as_per_tender_doc')?.value).toContain('100% against final inspection');

      // Row 5: EMD
      expect(tableArray.at(4).get('as_per_tender_doc')?.value).toContain('1,50,000');

      // Row 6: Delivery schedule
      expect(tableArray.at(5).get('as_per_tender_doc')?.value).toContain('60 days from PO issuance');

      // Row 7: Tender fee
      expect(tableArray.at(6).get('as_per_tender_doc')?.value).toContain('5,000');

      // Row 8: Technical specification
      expect(tableArray.at(7).get('as_per_tender_doc')?.value).toContain('Standard 400kV Power Transformer Specs v2');

      expect(comp.messageService.add).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: 'success',
          summary: expect.stringMatching(/Linked|Patched|Loaded/i),
        }),
      );
      expect(comp.linkedTenderStep.set).toHaveBeenCalledWith(lteStep);
    });

    it('should ignore non-tender bid documents (e.g. FORM_02_PQB_BID_DOCUMENT) but link eligible tender steps', () => {
      const comp = Object.create(StepFormDialog.prototype);
      const mockProjectStepService = {
        getSteps: vi.fn().mockReturnValue(
          of([
            {
              id: 1,
              project_id: 20,
              step_number: 1,
              step_name: 'National Pre-Qualification Bid (PQB)',
              form_code: 'FORM_01_PQB',
              status: 'completed',
              data: {
                pqb_title: 'Thermal Plant Overhaul',
                pqb_no: 'PQB-PIPE-2026',
              },
            },
            {
              id: 1026,
              project_id: 20,
              step_number: 2,
              step_name: 'Bid Document for PQB',
              form_code: 'FORM_02_PQB_BID_DOCUMENT',
              status: 'completed',
              data: {
                customer_name: 'NTPC',
              },
            },
            {
              id: 3,
              project_id: 20,
              step_number: 3,
              step_name: 'Limited Tender Enquiry (LTE)',
              form_code: 'FORM_04_LTE',
              status: 'completed',
              data: {
                tender_title: 'Turbine Overhaul Enquiry',
                tender_enquiry_no: 'LTE-TURB-2026',
              },
            },
          ]),
        ),
      };

      const mockFormApiService = {
        getEntries: vi.fn().mockReturnValue(of([])),
        getLatestEntry: vi.fn().mockReturnValue(of(null)),
      };

      comp.projectId = () => 20;
      comp.projectStepService = mockProjectStepService;
      comp.formApiService = mockFormApiService;
      comp.fetchingPreviousStep = { set: vi.fn() };
      comp.applyPreviousStepToCorrigendum = vi.fn();
      comp.messageService = { add: vi.fn() };
      comp.step = () => null; // ADD mode

      comp.loadFromPreviousTenderStep(true);

      expect(mockProjectStepService.getSteps).toHaveBeenCalledWith(20);
      // FORM_02_PQB_BID_DOCUMENT must be ignored; matching tender step is FORM_04_LTE
      expect(comp.applyPreviousStepToCorrigendum).toHaveBeenCalledWith(
        expect.objectContaining({ form_code: 'FORM_04_LTE' }),
        true,
      );
    });

    it('should link and patch Corrigendum from preceding FORM_31_BID_DOC_LTE when present', () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.hasTenderData = StepFormDialog.prototype['hasTenderData'];
      const mockProjectStepService = {
        getSteps: vi.fn().mockReturnValue(
          of([
            {
              id: 1,
              project_id: 20,
              step_number: 1,
              step_name: 'Limited Tender Enquiry (LTE)',
              form_code: 'FORM_04_LTE',
              status: 'completed',
              updated_at: '2026-03-01T10:00:00Z',
              data: {
                tender_title: 'Turbine Overhaul Enquiry',
                tender_enquiry_no: 'LTE-TURB-2026',
              },
            },
            {
              id: 31,
              project_id: 20,
              step_number: 31,
              step_name: 'Bid Document - Limited Tender Enquiry (LTE)',
              form_code: 'FORM_31_BID_DOC_LTE',
              status: 'completed',
              updated_at: '2026-03-05T12:00:00Z',
              data: {
                tender_title: 'Turbine Overhaul Final Bid Doc',
                tender_no: 'LTE-BID-DOC-2026',
              },
            },
          ]),
        ),
      };

      const mockFormApiService = {
        getEntries: vi.fn().mockReturnValue(of([])),
        getLatestEntry: vi.fn().mockReturnValue(of(null)),
      };

      comp.projectId = () => 20;
      comp.projectStepService = mockProjectStepService;
      comp.formApiService = mockFormApiService;
      comp.fetchingPreviousStep = { set: vi.fn() };
      comp.applyPreviousStepToCorrigendum = vi.fn();
      comp.messageService = { add: vi.fn() };
      comp.step = () => null;

      comp.loadFromPreviousTenderStep(true);

      expect(comp.applyPreviousStepToCorrigendum).toHaveBeenCalledWith(
        expect.objectContaining({ form_code: 'FORM_31_BID_DOC_LTE' }),
        true,
      );
    });

    it('should call only latest National PQB and NOT fetch all/forkJoin when previous step is National PQB (in-memory candidate)', () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.findPrecedingTenderStep = StepFormDialog.prototype['findPrecedingTenderStep'];
      comp.isTenderOrPqbStep = StepFormDialog.prototype['isTenderOrPqbStep'];
      comp.isNationalPqbStep = StepFormDialog.prototype['isNationalPqbStep'];
      comp.convertPqbToProjectStep = StepFormDialog.prototype['convertPqbToProjectStep'];
      comp.fetchAndApplyLatestPqbToCorrigendum = StepFormDialog.prototype['fetchAndApplyLatestPqbToCorrigendum'];
      comp.hasTenderData = StepFormDialog.prototype['hasTenderData'];

      const mockPqbStep: ProjectStep = {
        id: 1,
        project_id: 25,
        step_number: 1,
        step_name: 'National Pre-Qualification Bid (PQB)',
        description: '',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_01_PQB',
        status: 'completed',
        data: {},
      };

      const mockLatestPqb = {
        id: 101,
        project_id: 25,
        pqb_title: 'National High Voltage Cable PQB',
        pqb_no: 'PQB-HVC-2026',
        pqb_closing_date_time: '2026-11-25T14:30:00Z',
        pqb_opening_date_time: '2026-11-26T10:00:00Z',
        items: [{ description: 'High Voltage Underground Cable', quantity: 1500, unit: 'm' }],
      };

      const mockPqbService = {
        getLatest: vi.fn().mockReturnValue(of(mockLatestPqb)),
      };

      comp.projectId = () => 25;
      comp.existingSteps = () => [mockPqbStep];
      comp.step = () => null; // ADD mode for Corrigendum
      comp.preQualificationBidService = mockPqbService;
      comp.fetchingPreviousStep = { set: vi.fn() };
      comp.applyPreviousStepToCorrigendum = vi.fn();
      comp.fetchLatestTenderFromBackend = vi.fn();
      comp.fetchLatestTenderViaForkJoin = vi.fn();
      comp.messageService = { add: vi.fn() };

      comp.loadFromPreviousTenderStep(true);

      // Verify that getLatest on PQB service was called directly
      expect(mockPqbService.getLatest).toHaveBeenCalledWith(25);
      // Verify applyPreviousStepToCorrigendum was called with converted PQB step
      expect(comp.applyPreviousStepToCorrigendum).toHaveBeenCalledWith(
        expect.objectContaining({
          form_code: 'FORM_01_PQB',
          data: expect.objectContaining({
            pqb_title: 'National High Voltage Cable PQB',
            pqb_no: 'PQB-HVC-2026',
          }),
        }),
        true,
      );
      // Verify that "get all" (forkJoin / backend tender probing) was NEVER called
      expect(comp.fetchLatestTenderFromBackend).not.toHaveBeenCalled();
      expect(comp.fetchLatestTenderViaForkJoin).not.toHaveBeenCalled();
    });

    it('should call latest National PQB directly when previous step is National PQB loaded via projectStepService', () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.findPrecedingTenderStep = StepFormDialog.prototype['findPrecedingTenderStep'];
      comp.isTenderOrPqbStep = StepFormDialog.prototype['isTenderOrPqbStep'];
      comp.isNationalPqbStep = StepFormDialog.prototype['isNationalPqbStep'];
      comp.convertPqbToProjectStep = StepFormDialog.prototype['convertPqbToProjectStep'];
      comp.fetchAndApplyLatestPqbToCorrigendum = StepFormDialog.prototype['fetchAndApplyLatestPqbToCorrigendum'];
      comp.hasTenderData = StepFormDialog.prototype['hasTenderData'];

      const mockSteps: ProjectStep[] = [
        {
          id: 5,
          project_id: 30,
          step_number: 1,
          step_name: 'National Pre-Qualification Bid (PQB)',
          description: '',
          progress_percentage: 100,
          completed_at: null,
          form_code: 'FORM_01_PQB',
          status: 'completed',
          data: {},
        },
      ];

      const mockLatestPqb = {
        id: 202,
        project_id: 30,
        pqb_title: 'Turbine Generator PQB',
        pqb_no: 'PQB-TG-2026-05',
        pqb_closing_date_time: '2026-12-01T15:00:00Z',
        items: [],
      };

      const mockProjectStepService = {
        getSteps: vi.fn().mockReturnValue(of(mockSteps)),
      };
      const mockPqbService = {
        getLatest: vi.fn().mockReturnValue(of(mockLatestPqb)),
      };

      comp.projectId = () => 30;
      comp.existingSteps = () => [];
      comp.step = () => null;
      comp.projectStepService = mockProjectStepService;
      comp.preQualificationBidService = mockPqbService;
      comp.fetchingPreviousStep = { set: vi.fn() };
      comp.applyPreviousStepToCorrigendum = vi.fn();
      comp.fetchLatestTenderFromBackend = vi.fn();
      comp.fetchLatestTenderViaForkJoin = vi.fn();
      comp.messageService = { add: vi.fn() };

      comp.loadFromPreviousTenderStep(true);

      expect(mockProjectStepService.getSteps).toHaveBeenCalledWith(30);
      expect(mockPqbService.getLatest).toHaveBeenCalledWith(30);
      expect(comp.applyPreviousStepToCorrigendum).toHaveBeenCalledWith(
        expect.objectContaining({
          form_code: 'FORM_01_PQB',
          data: expect.objectContaining({
            pqb_title: 'Turbine Generator PQB',
            pqb_no: 'PQB-TG-2026-05',
          }),
        }),
        true,
      );
      expect(comp.fetchLatestTenderFromBackend).not.toHaveBeenCalled();
      expect(comp.fetchLatestTenderViaForkJoin).not.toHaveBeenCalled();
    });

    it('should delegate fetchAndApplyTenderStep to fetchAndApplyLatestPqbToCorrigendum for National PQB target step', () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.isNationalPqbStep = StepFormDialog.prototype['isNationalPqbStep'];
      comp.convertPqbToProjectStep = StepFormDialog.prototype['convertPqbToProjectStep'];
      comp.fetchAndApplyLatestPqbToCorrigendum = StepFormDialog.prototype['fetchAndApplyLatestPqbToCorrigendum'];
      comp.hasTenderData = StepFormDialog.prototype['hasTenderData'];

      const targetStep: ProjectStep = {
        id: 7,
        project_id: 35,
        step_number: 1,
        step_name: 'National Pre-Qualification Bid (PQB)',
        description: '',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_01_PQB',
        status: 'completed',
        data: {},
      };

      const mockLatestPqb = {
        id: 303,
        project_id: 35,
        pqb_title: 'Boiler Fabrication PQB',
        pqb_no: 'PQB-BF-2026',
        items: [{ description: 'Boiler Steel Tube', quantity: 200, unit: 'pcs' }],
      };

      const mockPqbService = {
        getLatest: vi.fn().mockReturnValue(of(mockLatestPqb)),
      };

      comp.preQualificationBidService = mockPqbService;
      comp.fetchingPreviousStep = { set: vi.fn() };
      comp.applyPreviousStepToCorrigendum = vi.fn();
      comp.fetchLatestTenderFromBackend = vi.fn();

      comp['fetchAndApplyTenderStep'](35, targetStep, true);

      expect(mockPqbService.getLatest).toHaveBeenCalledWith(35);
      expect(comp.applyPreviousStepToCorrigendum).toHaveBeenCalledWith(
        expect.objectContaining({
          form_code: 'FORM_01_PQB',
          data: expect.objectContaining({
            pqb_title: 'Boiler Fabrication PQB',
            pqb_no: 'PQB-BF-2026',
          }),
        }),
        true,
      );
      expect(comp.fetchLatestTenderFromBackend).not.toHaveBeenCalled();
    });

    it('should correctly identify National PQB steps with isNationalPqbStep and exclude Bid Documents', () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.isNationalPqbStep = StepFormDialog.prototype['isNationalPqbStep'];

      expect(comp.isNationalPqbStep({ form_code: 'FORM_01_PQB', step_name: 'National PQB' })).toBe(true);
      expect(comp.isNationalPqbStep({ form_code: 'FORM_01_PQB' })).toBe(true);
      expect(comp.isNationalPqbStep({ step_name: 'National Pre-Qualification Bid (PQB)' })).toBe(true);
      expect(comp.isNationalPqbStep({ step_name: 'Pre-Qualification Bid (PQB)' })).toBe(true);
      expect(comp.isNationalPqbStep({ step_name: 'pqb' })).toBe(true);

      // Must strictly exclude Bid Document and other steps
      expect(comp.isNationalPqbStep({ form_code: 'FORM_02_PQB_BID_DOCUMENT' })).toBe(false);
      expect(comp.isNationalPqbStep({ step_name: 'Bid Document - Pre-Qualification Bid' })).toBe(false);
      expect(comp.isNationalPqbStep({ form_code: 'FORM_04_LTE', step_name: 'Limited Tender Enquiry (LTE)' })).toBe(false);
      expect(comp.isNationalPqbStep({ form_code: 'FORM_35_ICB', step_name: 'ICB' })).toBe(false);
      expect(comp.isNationalPqbStep(null)).toBe(false);
    });

    it('should fall back to fetchLatestTenderFromBackend when candidate in-memory step has 0 tender data and /latest returns null', () => {
      const comp = Object.create(StepFormDialog.prototype);
      const emptyCandidate: ProjectStep = {
        id: 31,
        project_id: 20,
        step_number: 31,
        step_name: 'Bid Document - Limited Tender Enquiry (LTE)',
        form_code: 'FORM_31_BID_DOC_LTE',
        status: 'pending',
        progress_percentage: 0,
        completed_at: null,
        description: '',
        data: {},
      };

      const mockFormApiService = {
        getLatestEntry: vi.fn().mockReturnValue(of(null)),
      };

      comp.formApiService = mockFormApiService;
      comp.fetchingPreviousStep = { set: vi.fn() };
      comp.fetchLatestTenderFromBackend = vi.fn();
      comp.applyPreviousStepToCorrigendum = vi.fn();
      comp.hasTenderData = StepFormDialog.prototype['hasTenderData'];

      comp['fetchAndApplyTenderStep'](20, emptyCandidate, true);

      expect(mockFormApiService.getLatestEntry).toHaveBeenCalled();
      expect(comp.applyPreviousStepToCorrigendum).not.toHaveBeenCalled();
      expect(comp.fetchLatestTenderFromBackend).toHaveBeenCalledWith(20, true);
    });

    it('should auto-trigger default rows and loadFromPreviousTenderStep in ADD mode for FORM_03_CORRIGENDUM', () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.activeTab = { set: vi.fn() };
      comp.newRemarkInput = { set: vi.fn() };
      comp.ensureProjectMetadata = vi.fn();
      comp.projectId = () => 42;
      comp.resolvedDef = { set: vi.fn() };
      comp.populateForm = vi.fn();
      comp.loadFromNationalPreQualificationBid = vi.fn();
      comp.ensureCorrigendumDefaultRows = vi.fn();
      comp.loadFromPreviousTenderStep = vi.fn();

      comp.initializeModal(null, corrigendumDef);

      expect(comp.resolvedDef.set).toHaveBeenCalledWith(corrigendumDef);
      expect(comp.populateForm).toHaveBeenCalledWith(corrigendumDef, {}, []);
      expect(comp.ensureCorrigendumDefaultRows).toHaveBeenCalled();
      expect(comp.loadFromPreviousTenderStep).toHaveBeenCalledWith(false);
    });

    it('should initialize normally in ADD mode for FORM_34_BID_DOC_STE without STE auto-linking', () => {
      const comp = Object.create(StepFormDialog.prototype);
      const steBidDocDef = getFormDefinition('FORM_34_BID_DOC_STE')!;

      comp.activeTab = { set: vi.fn() };
      comp.newRemarkInput = { set: vi.fn() };
      comp.ensureProjectMetadata = vi.fn();
      comp.projectId = () => 42;
      comp.resolvedDef = { set: vi.fn() };
      comp.populateForm = vi.fn();

      comp.initializeModal(null, steBidDocDef);

      expect(comp.resolvedDef.set).toHaveBeenCalledWith(steBidDocDef);
      expect(comp.populateForm).toHaveBeenCalledWith(steBidDocDef, {}, []);
    });

    it('should probe backend /latest endpoints and patch Corrigendum when no preceding step is in memory or pipeline', () => {
      const comp = Object.create(StepFormDialog.prototype);
      const mockProjectStepService = {
        getSteps: vi.fn().mockReturnValue(of([])),
      };

      const mockLatestLteStep = {
        id: 99,
        project_id: 55,
        step_number: 4,
        step_name: 'Limited Tender Enquiry (LTE)',
        form_code: 'FORM_04_LTE',
        data: {
          tender_title: 'Substation Transformer Overhaul',
          tender_enquiry_no: 'LTE-SUB-2026-01',
          closing_date_time: '2026-11-20T14:00',
        },
      };

      const mockFormApiService = {
        getLatestEntry: vi.fn().mockImplementation((def: FormDefinition) => {
          if (def.formCode === 'FORM_04_LTE') {
            return of(mockLatestLteStep);
          }
          return of(null);
        }),
      };

      comp.projectId = () => 55;
      comp.projectStepService = mockProjectStepService;
      comp.formApiService = mockFormApiService;
      comp.fetchingPreviousStep = { set: vi.fn() };
      comp.applyPreviousStepToCorrigendum = vi.fn();
      comp.messageService = { add: vi.fn() };
      comp.step = () => null;

      comp.loadFromPreviousTenderStep(true);

      // Should have probed /latest endpoints via getLatestEntry
      expect(mockFormApiService.getLatestEntry).toHaveBeenCalled();
      expect(comp.applyPreviousStepToCorrigendum).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tender_title: 'Substation Transformer Overhaul',
            tender_enquiry_no: 'LTE-SUB-2026-01',
          }),
        }),
        true,
      );
    });

    it('should find preceding tender step with flexible names like National PQB or PAC Tender', () => {
      const comp = Object.create(StepFormDialog.prototype);
      const allSteps = [
        {
          id: 1,
          project_id: 10,
          step_number: 1,
          step_name: 'National PQB',
          form_code: 'FORM_01_PQB',
          status: 'completed',
          data: {
            pqb_title: 'National Grid Infrastructure Bid',
            pqb_no: 'PQB-GRID-101',
          },
        },
      ];

      const matched = comp.findPrecedingTenderStep(allSteps, null);
      expect(matched).toBeDefined();
      expect(matched?.data?.['pqb_no']).toBe('PQB-GRID-101');
    });

    it('should recognize FORM_31_BID_DOC_LTE and FORM_34_BID_DOC_STE in isTenderOrPqbStep', () => {
      const comp = Object.create(StepFormDialog.prototype);

      const lteBidDocStep = {
        id: 31,
        form_code: 'FORM_31_BID_DOC_LTE',
        step_name: 'Bid Document - Limited Tender Enquiry (LTE)',
      } as any;

      const steBidDocStep = {
        id: 34,
        form_code: 'FORM_34_BID_DOC_STE',
        step_name: 'Bid Document - Single Tender Enquiry (STE)',
      } as any;

      const pqbBidDocStep = {
        id: 2,
        form_code: 'FORM_02_PQB_BID_DOCUMENT',
        step_name: 'Bid Document - National Pre-Qualification Bid (PQB)',
      } as any;

      expect(comp['isTenderOrPqbStep'](lteBidDocStep)).toBe(true);
      expect(comp['isTenderOrPqbStep'](steBidDocStep)).toBe(true);
      expect(comp['isTenderOrPqbStep'](pqbBidDocStep)).toBe(false);
    });

    it('should select latest Bid Document LTE or STE over older tender enquiry steps', () => {
      const comp = Object.create(StepFormDialog.prototype);
      const allSteps = [
        {
          id: 4,
          project_id: 10,
          step_number: 4,
          step_name: 'Limited Tender Enquiry (LTE)',
          form_code: 'FORM_04_LTE',
          status: 'completed',
          updated_at: '2026-03-01T10:00:00Z',
          data: {
            tender_title: 'LTE Transformer Tender',
            tender_enquiry_no: 'LTE-101',
          },
        },
        {
          id: 31,
          project_id: 10,
          step_number: 31,
          step_name: 'Bid Document - Limited Tender Enquiry (LTE)',
          form_code: 'FORM_31_BID_DOC_LTE',
          status: 'completed',
          updated_at: '2026-03-05T12:00:00Z',
          data: {
            tender_title: 'LTE Transformer Tender Final Bid Doc',
            tender_no: 'BID-DOC-LTE-101',
          },
        },
      ];

      const matched = comp['findPrecedingTenderStep'](allSteps, null);
      expect(matched).toBeDefined();
      expect(matched?.form_code).toBe('FORM_31_BID_DOC_LTE');
      expect(matched?.data?.['tender_no']).toBe('BID-DOC-LTE-101');
    });

    it('should automatically link and patch Corrigendum from Bid Document - Single Tender Enquiry (STE)', () => {
      const comp = Object.create(StepFormDialog.prototype);
      const fg = new FormGroup({
        corrigendum_no: new FormControl('CORR-001'),
        against_ref_no: new FormControl(''),
        ref_title: new FormControl(''),
      });
      comp.formGroup = () => fg;
      comp.resolvedDef = () => corrigendumDef;
      comp.tableFormArray = signal(new FormArray<FormGroup>([]));
      comp.tableVersion = { update: vi.fn() };
      comp.formVersion = { update: vi.fn() };
      comp.cdr = { markForCheck: vi.fn() };
      comp.linkedTenderStep = { set: vi.fn() };
      comp.createTableRowGroup = StepFormDialog.prototype['createTableRowGroup'];
      comp.effectiveProjectTitle = () => 'Default Title';

      const targetStep: ProjectStep = {
        id: 34,
        project_id: 10,
        step_number: 34,
        step_name: 'Bid Document - Single Tender Enquiry (STE)',
        form_code: 'FORM_34_BID_DOC_STE',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        description: '',
        data: {
          tender_title: 'Specialized GIS Switchgear Procurement',
          tender_no: 'STE-GIS-2026-99',
          bid_submission_date: '2026-04-15T15:00:00Z',
          payment_terms: '100% against dispatch',
          delivery_period: '8 Weeks',
          items: [
            { description: 'Gas Insulated Switchgear 132kV', quantity: 2, unit: 'Sets' },
          ],
        },
      };

      comp['applyPreviousStepToCorrigendum'](targetStep, false);

      expect(fg.get('ref_title')?.value).toBe('Specialized GIS Switchgear Procurement');
      expect(fg.get('against_ref_no')?.value).toBe('STE-GIS-2026-99');
      expect(comp.linkedTenderStep.set).toHaveBeenCalledWith(targetStep);

      const tableRows = comp.tableFormArray().value;
      expect(tableRows.length).toBe(8);
      // Row 4: PAYMENT TERMS
      const payRow = tableRows.find((r: any) => r.sr_no === 4);
      expect(payRow.as_per_tender_doc).toContain('100% against dispatch');
      // Row 3: QUANTITY (TABLE)
      const qtyRow = tableRows.find((r: any) => r.sr_no === 3);
      expect(qtyRow.as_per_tender_doc).toContain('Gas Insulated Switchgear 132kV');
    });

    it('should compute correct corrigendumFetchButtonLabel for all 7 tender steps and Bid Documents', () => {
      const comp = Object.create(StepFormDialog.prototype);

      // 1. ICB & Bid Doc ICB
      expect(comp.getCorrigendumFetchButtonLabel({
        stepName: 'Bid Document - International Competitive Bidding (ICB)',
        formCode: 'FORM_36_BID_DOC_ICB',
      })).toBe('Fetch from Bid Doc ICB');

      expect(comp.getCorrigendumFetchButtonLabel({
        stepName: 'International Competitive Bidding (ICB)',
        formCode: 'FORM_35_ICB',
      })).toBe('Fetch from ICB');

      // 2. Techno Commercial Tender & Bid Doc Techno Commercial
      expect(comp.getCorrigendumFetchButtonLabel({
        stepName: 'Bid Document - Techno Commercial Tender',
        formCode: 'FORM_29_BID_DOC_TECHNO_COMMERCIAL',
      })).toBe('Fetch from Bid Doc Techno Commercial');

      expect(comp.getCorrigendumFetchButtonLabel({
        stepName: 'Techno Commercial Tender',
        formCode: 'FORM_30_TECHNO_COMMERCIAL_TENDER',
      })).toBe('Fetch from Techno Commercial Tender');

      // 3. PAC Tender
      expect(comp.getCorrigendumFetchButtonLabel({
        stepName: 'PAC Tender',
        formCode: 'FORM_13_PAC_TENDER',
      })).toBe('Fetch from PAC Tender');

      // 4. Expression of Interest (EOI)
      expect(comp.getCorrigendumFetchButtonLabel({
        stepName: 'Expression of Interest (EOI)',
        formCode: 'FORM_07_EOI',
      })).toBe('Fetch from EOI');

      // 5. Bid Doc STE & STE
      expect(comp.getCorrigendumFetchButtonLabel({
        stepName: 'Bid Document - Single Tender Enquiry (STE)',
        formCode: 'FORM_34_BID_DOC_STE',
      })).toBe('Fetch from Bid Doc STE');

      expect(comp.getCorrigendumFetchButtonLabel({
        stepName: 'Single Tender Enquiry (STE)',
        formCode: 'FORM_33_STE',
      })).toBe('Fetch from STE');

      // 6. Bid Doc LTE & LTE
      expect(comp.getCorrigendumFetchButtonLabel({
        stepName: 'Bid Document - Limited Tender Enquiry (LTE)',
        formCode: 'FORM_31_BID_DOC_LTE',
      })).toBe('Fetch from Bid Doc LTE');

      expect(comp.getCorrigendumFetchButtonLabel({
        stepName: 'Limited Tender Enquiry (LTE)',
        formCode: 'FORM_04_LTE',
      })).toBe('Fetch from LTE');

      // 7. National PQB & Bid Doc PQB
      expect(comp.getCorrigendumFetchButtonLabel({
        stepName: 'Bid Document for PQB',
        formCode: 'FORM_02_PQB_BID_DOCUMENT',
      })).toBe('Fetch from Bid Doc PQB');

      expect(comp.getCorrigendumFetchButtonLabel({
        stepName: 'National Pre-Qualification Bid (PQB)',
        formCode: 'FORM_01_PQB',
      })).toBe('Fetch from National PQB');
    });

    it('should link and patch Corrigendum dialogue and table details from International Competitive Bidding (ICB)', () => {
      const comp = Object.create(StepFormDialog.prototype);
      const fg = new FormGroup({
        corrigendum_no: new FormControl('CORR-ICB-01'),
        against_ref_no: new FormControl(''),
        ref_title: new FormControl(''),
        issue_date: new FormControl(null),
      });

      comp.formGroup = () => fg;
      comp.resolvedDef = () => corrigendumDef;
      comp.tableFormArray = signal<FormArray<FormGroup>>(new FormArray<FormGroup>([]));
      comp.createTableRowGroup = StepFormDialog.prototype['createTableRowGroup'];
      comp.messageService = { add: vi.fn() };
      comp.linkedTenderStep = { set: vi.fn() };
      comp.tableVersion = { update: vi.fn() };
      comp.formVersion = { update: vi.fn() };
      comp.cdr = { markForCheck: vi.fn() };

      const icbStep: ProjectStep = {
        id: 35,
        project_id: 10,
        step_number: 1,
        step_name: 'International Competitive Bidding (ICB)',
        form_code: 'FORM_35_ICB',
        status: 'completed',
        description: '',
        progress_percentage: 100,
        completed_at: null,
        data: {
          tender_title: 'Global High-Voltage Transmission Network Package',
          tender_no: 'ICB-TRANS-GLOBAL-2026',
          bid_submission_due_date_time: '2026-12-15T15:30',
          bid_opening_date_time: '2026-12-16T11:00',
          tender_fee: 10000,
          emd: 500000,
          tender_validity: '180 days',
          items: [
            { description: 'High Voltage DC Converter Transformer', quantity: 4, unit: 'Sets' },
            { description: 'Fiber Optic Cable Line', quantity: 120, unit: 'KM' },
          ],
        },
      };

      comp['applyPreviousStepToCorrigendum'](icbStep, true);

      expect(fg.get('ref_title')?.value).toBe('Global High-Voltage Transmission Network Package');
      expect(fg.get('against_ref_no')?.value).toBe('ICB-TRANS-GLOBAL-2026');
      expect(comp.linkedTenderStep.set).toHaveBeenCalledWith(icbStep);

      const tableRows = comp.tableFormArray().value;
      expect(tableRows.length).toBe(8);
      // Row 1: Closing date
      expect(tableRows[0].as_per_tender_doc).toContain('CLOSING DATE & TIME: 15-12-2026 15:30');
      // Row 2: Opening date
      expect(tableRows[1].as_per_tender_doc).toContain('OPENING DATE & TIME: 16-12-2026 11:00');
      // Row 3: Items
      expect(tableRows[2].as_per_tender_doc).toContain('High Voltage DC Converter Transformer - Qty: 4 Sets');
      expect(tableRows[2].as_per_tender_doc).toContain('Fiber Optic Cable Line - Qty: 120 KM');
      // Row 5: EMD
      expect(tableRows[4].as_per_tender_doc).toContain('5,00,000');
      // Row 7: Tender Fee
      expect(tableRows[6].as_per_tender_doc).toContain('10,000');
    });

    it('should link and patch Corrigendum dialogue and table details from Techno Commercial Tender', () => {
      const comp = Object.create(StepFormDialog.prototype);
      const fg = new FormGroup({
        corrigendum_no: new FormControl('CORR-TECHNO-01'),
        against_ref_no: new FormControl(''),
        ref_title: new FormControl(''),
        issue_date: new FormControl(null),
      });

      comp.formGroup = () => fg;
      comp.resolvedDef = () => corrigendumDef;
      comp.tableFormArray = signal<FormArray<FormGroup>>(new FormArray<FormGroup>([]));
      comp.createTableRowGroup = StepFormDialog.prototype['createTableRowGroup'];
      comp.messageService = { add: vi.fn() };
      comp.linkedTenderStep = { set: vi.fn() };
      comp.tableVersion = { update: vi.fn() };
      comp.formVersion = { update: vi.fn() };
      comp.cdr = { markForCheck: vi.fn() };

      const technoStep: ProjectStep = {
        id: 30,
        project_id: 10,
        step_number: 1,
        step_name: 'Techno Commercial Tender',
        form_code: 'FORM_30_TECHNO_COMMERCIAL_TENDER',
        status: 'completed',
        description: '',
        progress_percentage: 100,
        completed_at: null,
        data: {
          tender_title: 'Thermal Plant Control Instrumentation',
          tender_no: 'TECHNO-COMM-2026-77',
          bid_submission_due_date_time: '2026-11-28T14:00',
          bid_opening_date_time: '2026-11-29T10:00',
          tender_fee: 2500,
          emd: 75000,
          items: [
            { description: 'Programmable Logic Controller Rack', quantity: 3, unit: 'Units' },
          ],
        },
      };

      comp['applyPreviousStepToCorrigendum'](technoStep, false);

      expect(fg.get('ref_title')?.value).toBe('Thermal Plant Control Instrumentation');
      expect(fg.get('against_ref_no')?.value).toBe('TECHNO-COMM-2026-77');

      const tableRows = comp.tableFormArray().value;
      expect(tableRows.length).toBe(8);
      expect(tableRows[0].as_per_tender_doc).toContain('28-11-2026 14:00');
      expect(tableRows[2].as_per_tender_doc).toContain('Programmable Logic Controller Rack');
      expect(tableRows[4].as_per_tender_doc).toContain('75,000');
      expect(tableRows[6].as_per_tender_doc).toContain('2,500');
    });

    it('should link and patch Corrigendum dialogue and table details from PAC Tender', () => {
      const comp = Object.create(StepFormDialog.prototype);
      const fg = new FormGroup({
        corrigendum_no: new FormControl('CORR-PAC-01'),
        against_ref_no: new FormControl(''),
        ref_title: new FormControl(''),
        issue_date: new FormControl(null),
      });

      comp.formGroup = () => fg;
      comp.resolvedDef = () => corrigendumDef;
      comp.tableFormArray = signal<FormArray<FormGroup>>(new FormArray<FormGroup>([]));
      comp.createTableRowGroup = StepFormDialog.prototype['createTableRowGroup'];
      comp.messageService = { add: vi.fn() };
      comp.linkedTenderStep = { set: vi.fn() };
      comp.tableVersion = { update: vi.fn() };
      comp.formVersion = { update: vi.fn() };
      comp.cdr = { markForCheck: vi.fn() };

      const pacStep: ProjectStep = {
        id: 13,
        project_id: 10,
        step_number: 1,
        step_name: 'PAC Tender',
        form_code: 'FORM_13_PAC_TENDER',
        status: 'completed',
        description: '',
        progress_percentage: 100,
        completed_at: null,
        data: {
          tender_title: 'Proprietary Turbine Blades Supply',
          tender_no: 'PAC-GE-2026-009',
          closing_date_time: '2026-11-25T16:00',
          opening_date_time: '2026-11-26T11:00',
          payment_terms: '90% against dispatch, 10% on commissioning',
          delivery_period: '8 Weeks',
          delivery_terms: 'DDP Site',
          items: [
            { description: 'High Pressure Turbine Rotor Blades', quantity: 24, unit: 'Nos.' },
          ],
        },
      };

      comp['applyPreviousStepToCorrigendum'](pacStep, false);

      expect(fg.get('ref_title')?.value).toBe('Proprietary Turbine Blades Supply');
      expect(fg.get('against_ref_no')?.value).toBe('PAC-GE-2026-009');

      const tableRows = comp.tableFormArray().value;
      expect(tableRows.length).toBe(8);
      expect(tableRows[0].as_per_tender_doc).toContain('25-11-2026 16:00');
      expect(tableRows[2].as_per_tender_doc).toContain('High Pressure Turbine Rotor Blades - Qty: 24 Nos.');
      expect(tableRows[3].as_per_tender_doc).toContain('90% against dispatch');
      expect(tableRows[5].as_per_tender_doc).toContain('8 Weeks (DDP Site)');
    });

    it('should link and patch Corrigendum dialogue and table details from Expression of Interest (EOI)', () => {
      const comp = Object.create(StepFormDialog.prototype);
      const fg = new FormGroup({
        corrigendum_no: new FormControl('CORR-EOI-01'),
        against_ref_no: new FormControl(''),
        ref_title: new FormControl(''),
        issue_date: new FormControl(null),
      });

      comp.formGroup = () => fg;
      comp.resolvedDef = () => corrigendumDef;
      comp.tableFormArray = signal<FormArray<FormGroup>>(new FormArray<FormGroup>([]));
      comp.createTableRowGroup = StepFormDialog.prototype['createTableRowGroup'];
      comp.messageService = { add: vi.fn() };
      comp.linkedTenderStep = { set: vi.fn() };
      comp.tableVersion = { update: vi.fn() };
      comp.formVersion = { update: vi.fn() };
      comp.cdr = { markForCheck: vi.fn() };

      const eoiStep: ProjectStep = {
        id: 7,
        project_id: 10,
        step_number: 1,
        step_name: 'Expression of Interest (EOI)',
        form_code: 'FORM_07_EOI',
        status: 'completed',
        description: '',
        progress_percentage: 100,
        completed_at: null,
        data: {
          eoi_title: 'Solar Power Plant 50MW Feasibility EOI',
          eoi_no: 'EOI-SOLAR-2026-001',
          eoi_closing_date_time: '2026-11-30T17:00',
          eoi_opening_date_time: '2026-12-01T10:00',
          items: [
            { description: 'Photovoltaic Array 50MW', quantity: 1, unit: 'Lot' },
          ],
        },
      };

      comp['applyPreviousStepToCorrigendum'](eoiStep, false);

      expect(fg.get('ref_title')?.value).toBe('Solar Power Plant 50MW Feasibility EOI');
      expect(fg.get('against_ref_no')?.value).toBe('EOI-SOLAR-2026-001');

      const tableRows = comp.tableFormArray().value;
      expect(tableRows.length).toBe(8);
      expect(tableRows[0].as_per_tender_doc).toContain('30-11-2026 17:00');
      expect(tableRows[1].as_per_tender_doc).toContain('01-12-2026 10:00');
      expect(tableRows[2].as_per_tender_doc).toContain('Photovoltaic Array 50MW');
    });

    it('should link and patch Corrigendum dialogue and table details from National latest Pre-Qualification Bid (PQB)', () => {
      const comp = Object.create(StepFormDialog.prototype);
      const fg = new FormGroup({
        corrigendum_no: new FormControl('CORR-PQB-01'),
        against_ref_no: new FormControl(''),
        ref_title: new FormControl(''),
        issue_date: new FormControl(null),
      });

      comp.formGroup = () => fg;
      comp.resolvedDef = () => corrigendumDef;
      comp.tableFormArray = signal<FormArray<FormGroup>>(new FormArray<FormGroup>([]));
      comp.createTableRowGroup = StepFormDialog.prototype['createTableRowGroup'];
      comp.messageService = { add: vi.fn() };
      comp.linkedTenderStep = { set: vi.fn() };
      comp.tableVersion = { update: vi.fn() };
      comp.formVersion = { update: vi.fn() };
      comp.cdr = { markForCheck: vi.fn() };

      const pqbStep: ProjectStep = {
        id: 1,
        project_id: 10,
        step_number: 1,
        step_name: 'National Pre-Qualification Bid (PQB)',
        form_code: 'FORM_01_PQB',
        status: 'completed',
        description: '',
        progress_percentage: 100,
        completed_at: null,
        data: {
          pqb_title: 'Substation Civil Construction PQB',
          pqb_no: 'PQB-CIVIL-2026-88',
          pqb_closing_date_time: '2026-11-10T15:00',
          pqb_opening_date_time: '2026-11-11T11:00',
          items: [
            { description: 'Foundation Excavation & Concreting', quantity: 500, unit: 'Cum' },
          ],
        },
      };

      comp['applyPreviousStepToCorrigendum'](pqbStep, false);

      expect(fg.get('ref_title')?.value).toBe('Substation Civil Construction PQB');
      expect(fg.get('against_ref_no')?.value).toBe('PQB-CIVIL-2026-88');

      const tableRows = comp.tableFormArray().value;
      expect(tableRows.length).toBe(8);
      expect(tableRows[0].as_per_tender_doc).toContain('10-11-2026 15:00');
      expect(tableRows[1].as_per_tender_doc).toContain('11-11-2026 11:00');
      expect(tableRows[2].as_per_tender_doc).toContain('Foundation Excavation & Concreting');
    });

    it('should respect project step order so Corrigendum links to the step immediately preceding it in the pipeline', () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.hasTenderData = StepFormDialog.prototype['hasTenderData'];

      const allSteps: ProjectStep[] = [
        {
          id: 101,
          project_id: 50,
          step_number: 1,
          step_name: 'Expression of Interest (EOI)',
          form_code: 'FORM_07_EOI',
          status: 'completed',
          description: '',
          progress_percentage: 100,
          completed_at: null,
          data: { eoi_title: 'Early EOI Tender', eoi_no: 'EOI-001' },
        },
        {
          id: 102,
          project_id: 50,
          step_number: 2,
          step_name: 'Corrigendum',
          form_code: 'FORM_03_CORRIGENDUM',
          status: 'completed',
          description: '',
          progress_percentage: 100,
          completed_at: null,
          data: { ref_title: 'Early EOI Tender', against_ref_no: 'EOI-001' },
        },
        {
          id: 103,
          project_id: 50,
          step_number: 3,
          step_name: 'Limited Tender Enquiry (LTE)',
          form_code: 'FORM_04_LTE',
          status: 'completed',
          description: '',
          progress_percentage: 100,
          completed_at: null,
          data: { tender_title: 'Midstream LTE Enquiry', tender_enquiry_no: 'LTE-002' },
        },
        {
          id: 104,
          project_id: 50,
          step_number: 4,
          step_name: 'Single Tender Enquiry (STE)',
          form_code: 'FORM_33_STE',
          status: 'completed',
          description: '',
          progress_percentage: 100,
          completed_at: null,
          data: { tender_title: 'Downstream STE Package', tender_no: 'STE-003' },
        },
      ];

      // Case A: Corrigendum at step_number 2 must link to EOI (step 1), NOT LTE (step 3) or STE (step 4)
      const currentStep2 = allSteps[1];
      const matchedForStep2 = comp.findPrecedingTenderStep(allSteps, currentStep2);
      expect(matchedForStep2).toBeDefined();
      expect(matchedForStep2?.id).toBe(101);
      expect(matchedForStep2?.data?.['eoi_no']).toBe('EOI-001');

      // Case B: Adding a new Corrigendum (step is null) should link to the latest preceding tender step (STE at step 4)
      const matchedForNew = comp.findPrecedingTenderStep(allSteps, null);
      expect(matchedForNew).toBeDefined();
      expect(matchedForNew?.id).toBe(104);
      expect(matchedForNew?.data?.['tender_no']).toBe('STE-003');
    });

    it('should link to the latest preceding Corrigendum when adding another new Corrigendum', () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.findPrecedingTenderStep = StepFormDialog.prototype['findPrecedingTenderStep'];
      comp.isTenderOrPqbStep = StepFormDialog.prototype['isTenderOrPqbStep'];
      comp.isCorrigendumStep = StepFormDialog.prototype['isCorrigendumStep'];
      comp.hasTenderData = StepFormDialog.prototype['hasTenderData'];

      const allSteps: ProjectStep[] = [
        {
          id: 201,
          project_id: 60,
          step_number: 1,
          step_name: 'Limited Tender Enquiry (LTE)',
          form_code: 'FORM_04_LTE',
          status: 'completed',
          description: '',
          progress_percentage: 100,
          completed_at: null,
          data: { tender_title: 'Substation Transformer Package', tender_enquiry_no: 'LTE-SUB-2026' },
        },
        {
          id: 202,
          project_id: 60,
          step_number: 2,
          step_name: 'Corrigendum 1',
          form_code: 'FORM_03_CORRIGENDUM',
          status: 'completed',
          description: '',
          progress_percentage: 100,
          completed_at: null,
          data: {
            ref_title: 'Substation Transformer Package',
            against_ref_no: 'LTE-SUB-2026',
            corrigendum_no: '1',
            items: [{ sr_no: 1, as_per_corrigendum: '25-11-2026 15:00' }],
          },
        },
        {
          id: 203,
          project_id: 60,
          step_number: 3,
          step_name: 'Corrigendum 2',
          form_code: 'FORM_03_CORRIGENDUM',
          status: 'completed',
          description: '',
          progress_percentage: 100,
          completed_at: null,
          data: {
            ref_title: 'Substation Transformer Package',
            against_ref_no: 'LTE-SUB-2026',
            corrigendum_no: '2',
            items: [{ sr_no: 1, as_per_corrigendum: '30-11-2026 15:00' }],
          },
        },
      ];

      // Adding Corrigendum 3 (null step) should fetch from Corrigendum 2 (the latest corrigendum, id 203)
      const matched = comp.findPrecedingTenderStep(allSteps, null);
      expect(matched).toBeDefined();
      expect(matched?.id).toBe(203);
      expect(matched?.step_name).toBe('Corrigendum 2');
      expect(matched?.data?.['corrigendum_no']).toBe('2');

      // Editing Corrigendum 2 (currentStep is id 203) should fetch from Corrigendum 1 (id 202)
      const matchedForEdit = comp.findPrecedingTenderStep(allSteps, allSteps[2]);
      expect(matchedForEdit).toBeDefined();
      expect(matchedForEdit?.id).toBe(202);
      expect(matchedForEdit?.step_name).toBe('Corrigendum 1');
      expect(matchedForEdit?.data?.['corrigendum_no']).toBe('1');
    });

    it('should return Fetch from Latest Corrigendum in getCorrigendumFetchButtonLabel for FORM_03_CORRIGENDUM', () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.getCorrigendumFetchButtonLabel = StepFormDialog.prototype['getCorrigendumFetchButtonLabel'];
      comp.hasCorrigendumStep = () => true;

      expect(comp.getCorrigendumFetchButtonLabel({ formCode: 'FORM_03_CORRIGENDUM', stepName: 'Corrigendum' })).toBe('Fetch from Latest Corrigendum');
      expect(comp.getCorrigendumFetchButtonLabel(null)).toBe('Fetch from Latest Corrigendum');
    });

    it('should correctly parse stringified JSON in hasTenderData', () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.hasTenderData = StepFormDialog.prototype['hasTenderData'];

      const stepWithStringJson: ProjectStep = {
        id: 301,
        project_id: 70,
        step_number: 1,
        step_name: 'Corrigendum',
        form_code: 'FORM_03_CORRIGENDUM',
        status: 'completed',
        description: '',
        progress_percentage: 100,
        completed_at: null,
        data: JSON.stringify({
          corrigendum_no: '1',
          against_ref_no: 'TENDER-XYZ',
          ref_title: 'Grid Power Project',
        }) as unknown as Record<string, unknown>,
      };

      expect(comp.hasTenderData(stepWithStringJson)).toBe(true);
    });

    it('should call getLatestEntry (/api/v1/corrigendums/latest) and NOT getEntryById (/api/v1/corrigendums/:id) when adding 2nd Corrigendum', () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.projectId = () => 42;
      comp.step = () => null;
      comp.fetchingPreviousStep = { set: vi.fn() };
      comp.formGroup = () =>
        new FormGroup({
          corrigendum_no: new FormControl(''),
          against_ref_no: new FormControl(''),
          ref_title: new FormControl(''),
        });
      comp.applyPreviousStepToCorrigendum = vi.fn();
      comp.fetchLatestTenderFromBackend = vi.fn();

      const firstCorrigendum: ProjectStep = {
        id: 8,
        project_id: 42,
        step_number: 2,
        step_name: 'Corrigendum',
        form_code: 'FORM_03_CORRIGENDUM',
        status: 'completed',
        description: '',
        progress_percentage: 100,
        completed_at: null,
        data: {
          corrigendum_no: '1',
          against_ref_no: 'PQB-2026-01',
          ref_title: 'Solar Plant Package',
        },
      };

      const latestCorrigendumFromApi: ProjectStep = {
        ...firstCorrigendum,
        id: 15,
        data: {
          corrigendum_no: '1',
          against_ref_no: 'PQB-2026-01',
          ref_title: 'Solar Plant Package',
          items: [
            {
              sr_no: 1,
              as_per_tender_doc: 'CLOSING DATE & TIME: 20-11-2026 14:00',
              as_per_corrigendum: 'CLOSING DATE & TIME: 25-11-2026 16:00',
            },
          ],
        },
      };

      comp.existingSteps = () => [firstCorrigendum];
      const mockFormApiService = {
        getEntryById: vi.fn(),
        getLatestEntry: vi.fn().mockReturnValue(of(latestCorrigendumFromApi)),
      };
      comp.formApiService = mockFormApiService;

      comp.loadFromPreviousTenderStep(true);

      expect(mockFormApiService.getEntryById).not.toHaveBeenCalled();
      expect(mockFormApiService.getLatestEntry).toHaveBeenCalledTimes(1);
      expect(mockFormApiService.getLatestEntry).toHaveBeenCalledWith(
        expect.objectContaining({
          formCode: 'FORM_03_CORRIGENDUM',
          apiEndpoint: '/api/v1/corrigendums',
        }),
        42,
      );
      expect(comp.applyPreviousStepToCorrigendum).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 15,
          form_code: 'FORM_03_CORRIGENDUM',
        }),
        true,
      );
    });

    it('should link and patch Corrigendum dialogue and table details from Global Tender Enquiry (GTE) including multi-currency EMD', () => {
      const comp = Object.create(StepFormDialog.prototype);
      const fg = new FormGroup({
        corrigendum_no: new FormControl('CORR-GTE-01'),
        against_ref_no: new FormControl(''),
        ref_title: new FormControl(''),
        issue_date: new FormControl(null),
      });

      comp.formGroup = () => fg;
      comp.resolvedDef = () => getFormDefinition('FORM_03_CORRIGENDUM');
      comp.tableFormArray = signal<FormArray<FormGroup>>(new FormArray<FormGroup>([]));
      comp.createTableRowGroup = StepFormDialog.prototype['createTableRowGroup'];
      comp.extractCorrigendumRefAndTitle = StepFormDialog.prototype['extractCorrigendumRefAndTitle'];
      comp.syncCorrigendumQuantityToTableFormArray = StepFormDialog.prototype['syncCorrigendumQuantityToTableFormArray'];
      comp.isCorrigendumItemModified = StepFormDialog.prototype['isCorrigendumItemModified'];
      comp.corrigendumQuantityItems = signal<CorrigendumQuantityItem[]>([]);
      comp.messageService = { add: vi.fn() };
      comp.linkedTenderStep = { set: vi.fn() };
      comp.tableVersion = { update: vi.fn() };
      comp.formVersion = { update: vi.fn() };
      comp.cdr = { markForCheck: vi.fn() };

      const gteStep: ProjectStep = {
        id: 37,
        project_id: 10,
        step_number: 1,
        step_name: 'Global Tender Enquiry (GTE)',
        form_code: 'FORM_37_GTE',
        status: 'completed',
        description: '',
        progress_percentage: 100,
        completed_at: null,
        data: {
          tender_title: 'HVDC Substation Equipment Supply',
          tender_no: 'GTE-HVDC-2026-01',
          closing_date_time: '2026-12-20T16:00',
          opening_date_time: '2026-12-21T11:30',
          tender_fee: 15000,
          emd: 50000,
          currency: 'USD',
          payment_terms: '80% LC at sight, 20% post SAT',
          delivery_period: '16 Weeks',
          delivery_terms: 'CIF',
          items: [
            { description: 'HVDC Converter Valve', quantity: 6, unit: 'Sets' },
          ],
        },
      };

      comp['applyPreviousStepToCorrigendum'](gteStep, true);

      expect(fg.get('ref_title')?.value).toBe('HVDC Substation Equipment Supply');
      expect(fg.get('against_ref_no')?.value).toBe('GTE-HVDC-2026-01');

      const tableRows = comp.tableFormArray().value;
      expect(tableRows.length).toBe(8);
      expect(tableRows[0].as_per_tender_doc).toContain('20-12-2026 16:00');
      expect(tableRows[1].as_per_tender_doc).toContain('21-12-2026 11:30');
      expect(tableRows[2].as_per_tender_doc).toContain('HVDC Converter Valve - Qty: 6 Sets');
      expect(tableRows[3].as_per_tender_doc).toContain('80% LC at sight, 20% post SAT');
      expect(tableRows[4].as_per_tender_doc).toContain('$ 50,000');
      expect(tableRows[5].as_per_tender_doc).toContain('16 Weeks (CIF)');
      expect(tableRows[6].as_per_tender_doc).toContain('15,000');
    });

    it('should automatically fetch common fields into Corrigendum in ADD mode from whichever of the 8 tender forms was previously filled', () => {
      const tenderCases: Array<{
        label: string;
        formCode: string;
        stepName: string;
        latestPayload: Record<string, unknown>;
        expectedRefNo: string;
        expectedTitle: string;
        expectedClosing: string;
        expectedOpening: string;
        expectedItemDesc: string;
        expectedPayTerms?: string;
        expectedEmd?: string;
        expectedDelivery?: string;
        expectedFee?: string;
      }> = [
        {
          label: 'LTE',
          formCode: 'FORM_04_LTE',
          stepName: 'Limited Tender Enquiry (LTE)',
          latestPayload: {
            tender_title: 'LTE Busbar Package',
            tender_enquiry_no: 'LTE-2026-01',
            bid_submission_due_date_time: '2026-11-10T14:00',
            bid_opening_date_time: '2026-11-11T10:00',
            tender_fee: 5000,
            emd: 100000,
            items: [{ description: 'Copper Busbar', quantity: 10, unit: 'Sets' }],
          },
          expectedRefNo: 'LTE-2026-01',
          expectedTitle: 'LTE Busbar Package',
          expectedClosing: '10-11-2026 14:00',
          expectedOpening: '11-11-2026 10:00',
          expectedItemDesc: 'Copper Busbar',
          expectedEmd: '1,00,000',
          expectedFee: '5,000',
        },
        {
          label: 'STE',
          formCode: 'FORM_33_STE',
          stepName: 'Single Tender Enquiry (STE)',
          latestPayload: {
            tender_title: 'STE Relay Upgrade',
            tender_no: 'STE-2026-02',
            bid_submission_due_date_time: '2026-11-12T15:00',
            bid_opening_date_time: '2026-11-13T11:00',
            tender_fee: 2500,
            emd: 50000,
            items: [{ description: 'Numerical Relay', quantity: 4, unit: 'Nos' }],
          },
          expectedRefNo: 'STE-2026-02',
          expectedTitle: 'STE Relay Upgrade',
          expectedClosing: '12-11-2026 15:00',
          expectedOpening: '13-11-2026 11:00',
          expectedItemDesc: 'Numerical Relay',
          expectedEmd: '50,000',
          expectedFee: '2,500',
        },
        {
          label: 'PAC Tender',
          formCode: 'FORM_13_PAC_TENDER',
          stepName: 'PAC Tender',
          latestPayload: {
            tender_title: 'PAC Spare Shaft Assembly',
            tender_no: 'PAC-2026-03',
            closing_date_time: '2026-11-14T16:00',
            opening_date_time: '2026-11-15T10:30',
            tender_fee: 1000,
            payment_terms: '100% within 30 days',
            delivery_period: '6 Weeks',
            delivery_terms: 'DDP',
            items: [{ description: 'OEM Turbine Shaft', quantity: 2, unit: 'Nos' }],
          },
          expectedRefNo: 'PAC-2026-03',
          expectedTitle: 'PAC Spare Shaft Assembly',
          expectedClosing: '14-11-2026 16:00',
          expectedOpening: '15-11-2026 10:30',
          expectedItemDesc: 'OEM Turbine Shaft',
          expectedPayTerms: '100% within 30 days',
          expectedDelivery: '6 Weeks (DDP)',
          expectedFee: '1,000',
        },
        {
          label: 'EOI',
          formCode: 'FORM_07_EOI',
          stepName: 'Expression of Interest (EOI)',
          latestPayload: {
            eoi_title: 'EOI Green Hydrogen Pilot',
            eoi_no: 'EOI-2026-04',
            eoi_closing_date_time: '2026-11-16T17:00',
            eoi_opening_date_time: '2026-11-17T11:00',
            items: [{ description: 'Electrolyzer Stack', quantity: 1, unit: 'Lot' }],
          },
          expectedRefNo: 'EOI-2026-04',
          expectedTitle: 'EOI Green Hydrogen Pilot',
          expectedClosing: '16-11-2026 17:00',
          expectedOpening: '17-11-2026 11:00',
          expectedItemDesc: 'Electrolyzer Stack',
        },
        {
          label: 'ICB',
          formCode: 'FORM_35_ICB',
          stepName: 'International Competitive Bidding (ICB)',
          latestPayload: {
            tender_title: 'ICB GIS Switchyard',
            tender_no: 'ICB-2026-05',
            bid_submission_due_date_time: '2026-11-18T14:30',
            bid_opening_date_time: '2026-11-19T11:30',
            tender_fee: 10000,
            emd: 250000,
            items: [{ description: '400kV GIS Bay', quantity: 3, unit: 'Sets' }],
          },
          expectedRefNo: 'ICB-2026-05',
          expectedTitle: 'ICB GIS Switchyard',
          expectedClosing: '18-11-2026 14:30',
          expectedOpening: '19-11-2026 11:30',
          expectedItemDesc: '400kV GIS Bay',
          expectedEmd: '2,50,000',
          expectedFee: '10,000',
        },
        {
          label: 'PQB',
          formCode: 'FORM_01_PQB',
          stepName: 'National Pre-Qualification Bid (PQB)',
          latestPayload: {
            pqb_title: 'PQB Hydro Civil Works',
            pqb_no: 'PQB-2026-06',
            pqb_closing_date_time: '2026-11-20T13:00',
            pqb_opening_date_time: '2026-11-21T10:00',
            items: [{ description: 'Tunnel Lining Segment', quantity: 50, unit: 'Nos' }],
          },
          expectedRefNo: 'PQB-2026-06',
          expectedTitle: 'PQB Hydro Civil Works',
          expectedClosing: '20-11-2026 13:00',
          expectedOpening: '21-11-2026 10:00',
          expectedItemDesc: 'Tunnel Lining Segment',
        },
        {
          label: 'Techno Commercial Tender',
          formCode: 'FORM_30_TECHNO_COMMERCIAL_TENDER',
          stepName: 'Techno Commercial Tender',
          latestPayload: {
            tender_title: 'Techno Comm Boiler Controls',
            tender_no: 'TC-2026-07',
            bid_submission_due_date_time: '2026-11-22T15:30',
            bid_opening_date_time: '2026-11-23T11:00',
            tender_fee: 3000,
            emd: 75000,
            items: [{ description: 'DCS Controller', quantity: 5, unit: 'Units' }],
          },
          expectedRefNo: 'TC-2026-07',
          expectedTitle: 'Techno Comm Boiler Controls',
          expectedClosing: '22-11-2026 15:30',
          expectedOpening: '23-11-2026 11:00',
          expectedItemDesc: 'DCS Controller',
          expectedEmd: '75,000',
          expectedFee: '3,000',
        },
        {
          label: 'GTE',
          formCode: 'FORM_37_GTE',
          stepName: 'Global Tender Enquiry (GTE)',
          latestPayload: {
            tender_title: 'GTE Offshore Wind Cable',
            tender_no: 'GTE-2026-08',
            closing_date_time: '2026-11-24T16:00',
            opening_date_time: '2026-11-25T12:00',
            tender_fee: 20000,
            emd: 40000,
            currency: 'EUR',
            payment_terms: '70% LC, 30% Commissioning',
            delivery_period: '12 Weeks',
            delivery_terms: 'FOB',
            items: [{ description: 'Subsea Power Cable', quantity: 25, unit: 'KM' }],
          },
          expectedRefNo: 'GTE-2026-08',
          expectedTitle: 'GTE Offshore Wind Cable',
          expectedClosing: '24-11-2026 16:00',
          expectedOpening: '25-11-2026 12:00',
          expectedItemDesc: 'Subsea Power Cable',
          expectedPayTerms: '70% LC, 30% Commissioning',
          expectedEmd: '€ 40,000',
          expectedDelivery: '12 Weeks (FOB)',
          expectedFee: '20,000',
        },
      ];

      for (const tc of tenderCases) {
        const comp = Object.create(StepFormDialog.prototype);
        const corrCatalogDef = getFormDefinition('FORM_03_CORRIGENDUM')!;
        comp.projectId = () => 99;
        comp.step = () => null;
        comp.resolvedDef = signal<FormDefinition | null>(null);
        comp.formGroup = signal<FormGroup>(new FormGroup({}));
        comp.tableFormArray = signal<FormArray<FormGroup>>(new FormArray<FormGroup>([]));
        comp.stepRemarks = signal([]);
        comp.uploadedFiles = signal([]);
        comp.corrigendumQuantityItems = signal<CorrigendumQuantityItem[]>([]);
        comp.linkedTenderStep = signal<ProjectStep | null>(null);
        comp.activeTab = signal<'fields' | 'table' | 'uploads' | 'remarks'>('fields');
        comp.newRemarkInput = signal('');
        comp.fetchingPreviousStep = signal(false);
        comp.isFormInvalid = signal(false);
        comp.selectedCurrency = signal('INR');
        comp.tableVersion = signal(0);
        comp.formVersion = signal(0);
        comp.cdr = { markForCheck: vi.fn() };
        comp.messageService = { add: vi.fn() };
        comp.ensureProjectMetadata = vi.fn();
        comp.effectiveProjectTitle = () => '';
        comp.effectiveCustomerName = () => '';
        comp.effectiveSupplierName = () => '';
        comp.existingSteps = () => [
          {
            id: 500,
            project_id: 99,
            step_number: 1,
            step_name: tc.stepName,
            form_code: tc.formCode,
            status: 'completed',
            description: '',
            progress_percentage: 100,
            completed_at: null,
            data: {},
          },
        ];
        comp.formApiService = {
          getLatestEntry: vi.fn().mockImplementation((def: FormDefinition) => {
            if (def.formCode === tc.formCode) {
              return of({
                id: 500,
                project_id: 99,
                step_number: 1,
                step_name: tc.stepName,
                form_code: tc.formCode,
                status: 'completed',
                description: '',
                progress_percentage: 100,
                completed_at: null,
                data: tc.latestPayload,
              });
            }
            return of(null);
          }),
        };
        if (tc.formCode === 'FORM_01_PQB') {
          comp.preQualificationBidService = {
            getLatest: vi.fn().mockReturnValue(of({ id: 500, project_id: 99, ...tc.latestPayload })),
          };
        }
        if (tc.formCode === 'FORM_30_TECHNO_COMMERCIAL_TENDER') {
          comp.technoCommercialTenderService = {
            getLatest: vi.fn().mockReturnValue(of({ id: 500, project_id: 99, ...tc.latestPayload })),
          };
        }

        comp['initializeModal'](null, corrCatalogDef);

        const fg = comp.formGroup();
        expect(fg.get('against_ref_no')?.value, `${tc.label} against_ref_no`).toBe(tc.expectedRefNo);
        expect(fg.get('ref_title')?.value, `${tc.label} ref_title`).toBe(tc.expectedTitle);

        const rows = comp.tableFormArray().value;
        expect(rows.length, `${tc.label} row count`).toBe(8);
        expect(rows[0].as_per_tender_doc, `${tc.label} closing`).toContain(tc.expectedClosing);
        expect(rows[1].as_per_tender_doc, `${tc.label} opening`).toContain(tc.expectedOpening);
        expect(rows[2].as_per_tender_doc, `${tc.label} items`).toContain(tc.expectedItemDesc);
        if (tc.expectedPayTerms) {
          expect(rows[3].as_per_tender_doc, `${tc.label} payment_terms`).toContain(tc.expectedPayTerms);
        }
        if (tc.expectedEmd) {
          expect(rows[4].as_per_tender_doc, `${tc.label} emd`).toContain(tc.expectedEmd);
        }
        if (tc.expectedDelivery) {
          expect(rows[5].as_per_tender_doc, `${tc.label} delivery`).toContain(tc.expectedDelivery);
        }
        if (tc.expectedFee) {
          expect(rows[6].as_per_tender_doc, `${tc.label} tender_fee`).toContain(tc.expectedFee);
        }
      }
    });

    it('should select later completed tender step over earlier PQB step even when pipeline summary data is empty', () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.hasTenderData = StepFormDialog.prototype['hasTenderData'];

      const allSteps: ProjectStep[] = [
        {
          id: 1,
          project_id: 77,
          step_number: 1,
          step_name: 'National Pre-Qualification Bid (PQB)',
          form_code: 'FORM_01_PQB',
          status: 'completed',
          description: '',
          progress_percentage: 100,
          completed_at: null,
          data: { pqb_title: 'Old PQB', pqb_no: 'PQB-01' },
        },
        {
          id: 2,
          project_id: 77,
          step_number: 2,
          step_name: 'Limited Tender Enquiry (LTE)',
          form_code: 'FORM_04_LTE',
          status: 'completed',
          description: '',
          progress_percentage: 100,
          completed_at: null,
          data: {}, // Summary endpoint omitted dedicated LTE fields
        },
      ];

      const matched = comp.findPrecedingTenderStep(allSteps, null);
      expect(matched).toBeDefined();
      expect(matched?.form_code).toBe('FORM_04_LTE');
    });

    it('should pick newer tender form over older Corrigendum when probing backend endpoints', () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.hasTenderData = StepFormDialog.prototype['hasTenderData'];
      comp.isCorrigendumStep = StepFormDialog.prototype['isCorrigendumStep'];
      comp.fetchingPreviousStep = { set: vi.fn() };
      comp.applyPreviousStepToCorrigendum = vi.fn();
      comp.linkedTenderStep = { set: vi.fn() };
      comp.ensureCorrigendumDefaultRows = vi.fn();
      comp.cdr = { markForCheck: vi.fn() };
      comp.messageService = { add: vi.fn() };

      const olderCorrigendum: ProjectStep = {
        id: 10,
        project_id: 88,
        step_number: 1,
        step_name: 'Corrigendum',
        form_code: 'FORM_03_CORRIGENDUM',
        status: 'completed',
        description: '',
        progress_percentage: 100,
        completed_at: null,
        updated_at: '2026-11-01T10:00:00Z',
        data: { against_ref_no: 'PQB-OLD', ref_title: 'Old PQB' },
      };
      const newerGte: ProjectStep = {
        id: 20,
        project_id: 88,
        step_number: 2,
        step_name: 'Global Tender Enquiry (GTE)',
        form_code: 'FORM_37_GTE',
        status: 'completed',
        description: '',
        progress_percentage: 100,
        completed_at: null,
        updated_at: '2026-11-10T10:00:00Z',
        data: { tender_no: 'GTE-NEW-01', tender_title: 'New Global Tender' },
      };

      comp.formApiService = {
        getLatestEntry: vi.fn().mockImplementation((def: FormDefinition) => {
          if (def.formCode === 'FORM_03_CORRIGENDUM') return of(olderCorrigendum);
          if (def.formCode === 'FORM_37_GTE') return of(newerGte);
          return of(null);
        }),
      };

      comp['fetchLatestTenderFromBackend'](88, false);

      expect(comp.applyPreviousStepToCorrigendum).toHaveBeenCalledWith(
        expect.objectContaining({ form_code: 'FORM_37_GTE' }),
        false,
      );
    });
  });

  describe('Form 3: Corrigendum Quantity Table & Material Modification Logic', () => {
    const corrigendumDef: FormDefinition = {
      id: 3,
      formCode: 'FORM_03_CORRIGENDUM',
      name: 'Corrigendum',
      category: 'Pre-Bidding & Tenders',
      phaseId: 'phase-1',
      icon: 'pi pi-file-edit',
      description: 'Corrigendum notices',
      apiEndpoint: '/api/v1/corrigendums',
      fields: [
        { key: 'corrigendum_no', label: 'Corrigendum No.', type: 'text', required: true },
        { key: 'against_ref_no', label: 'Against Ref No.', type: 'text' },
        { key: 'ref_title', label: 'Ref Title', type: 'text' },
        { key: 'issue_date', label: 'Corrigendum Issue Date', type: 'date' },
      ],
      tableConfig: {
        title: 'Corrigendum Details',
        columns: [
          { key: 'sr_no', label: 'SR. NO.', type: 'number', width: '80px' },
          { key: 'as_per_tender_doc', label: 'AS PER TENDER DOCUMENT (ORIGINAL)', type: 'textarea' },
          { key: 'as_per_corrigendum', label: 'AS PER CORRIGENDUM (AMENDED / NEW UPDATES)', type: 'textarea' },
        ],
      },
      uploads: [],
    };

    function setupCorrigendumComp() {
      const comp = Object.create(StepFormDialog.prototype);
      const fg = new FormGroup({
        corrigendum_no: new FormControl('CORR-2026-001'),
        against_ref_no: new FormControl('LTE-TRANS-2026'),
        ref_title: new FormControl('Substation Package'),
        issue_date: new FormControl(new Date('2026-08-01')),
      });

      const tableArray = new FormArray<FormGroup>([]);
      comp.resolvedDef = () => corrigendumDef;
      comp.formGroup = () => fg;
      comp.tableFormArray = signal<FormArray<FormGroup>>(tableArray);
      comp.createTableRowGroup = StepFormDialog.prototype['createTableRowGroup'];
      comp.messageService = { add: vi.fn() };
      comp.linkedTenderStep = signal<ProjectStep | null>(null);
      comp.tableVersion = signal<number>(0);
      comp.formVersion = signal<number>(0);
      comp.cdr = { markForCheck: vi.fn() };
      comp.corrigendumQuantityItems = signal<CorrigendumQuantityItem[]>([]);
      comp.effectiveProjectTitle = () => 'Substation Package';
      comp.isCorrigendum = () => true;
      comp.corrigendumTotalAmendedCount = () => comp.computeCorrigendumTotalAmendedCount();
      comp.corrigendumClosingDateControl = new FormControl<Date | null>(null);
      comp.corrigendumOpeningDateControl = new FormControl<Date | null>(null);

      return { comp, fg, tableArray };
    }

    it('should parse and populate CorrigendumQuantityItem array from preceding tender step items', () => {
      const { comp, tableArray } = setupCorrigendumComp();

      const tenderStep: ProjectStep = {
        id: 77,
        project_id: 10,
        step_number: 1,
        step_name: 'Limited Tender Enquiry (LTE)',
        form_code: 'FORM_04_LTE',
        status: 'completed',
        description: '',
        progress_percentage: 100,
        completed_at: null,
        data: {
          tender_title: 'Substation Transformer Package',
          tender_enquiry_no: 'LTE-TRANS-2026',
          items: [
            { description: '400kV Power Transformer', quantity: 2, unit: 'Nos.' },
            { description: 'Surge Arrester Set', quantity: 6, unit: 'Sets' },
          ],
        },
      };

      comp['applyPreviousStepToCorrigendum'](tenderStep, false);

      const items = comp.corrigendumQuantityItems();
      expect(items.length).toBe(2);
      expect(items[0].original_description).toBe('400kV Power Transformer');
      expect(items[0].original_quantity).toBe(2);
      expect(items[0].original_unit).toBe('Nos.');
      expect(items[0].corrigendum_description).toBe('400kV Power Transformer');
      expect(items[0].corrigendum_quantity).toBe(2);
      expect(items[0].is_new).toBe(false);

      expect(items[1].original_description).toBe('Surge Arrester Set');
      expect(items[1].original_quantity).toBe(6);

      // Verify row 3 was formatted with line items
      const row3 = comp.tableFormArray().at(2);
      expect(row3.get('as_per_tender_doc')?.value).toContain('400kV Power Transformer - Qty: 2 Nos.');
      expect(row3.get('as_per_tender_doc')?.value).toContain('Surge Arrester Set - Qty: 6 Sets');
    });

    it('should update particular item quantity or description and reflect modified state in row 3', () => {
      const { comp } = setupCorrigendumComp();

      const tenderStep: ProjectStep = {
        id: 77,
        project_id: 10,
        step_number: 1,
        step_name: 'Techno Commercial Tender',
        form_code: 'FORM_30_TECHNO_COMMERCIAL_TENDER',
        status: 'completed',
        description: '',
        progress_percentage: 100,
        completed_at: null,
        data: {
          items: [
            { description: 'PLC Control Panel', quantity: 1, unit: 'EA' },
            { description: 'Signal Cable 500m', quantity: 10, unit: 'Rolls' },
          ],
        },
      };

      comp['applyPreviousStepToCorrigendum'](tenderStep, false);

      // Initially unchanged
      expect(comp.isCorrigendumItemModified(comp.corrigendumQuantityItems()[0])).toBe(false);

      // Update quantity of item 0: from 1 to 3
      comp.updateCorrigendumItem(0, { corrigendum_quantity: 3 });

      const updatedItem0 = comp.corrigendumQuantityItems()[0];
      expect(comp.isCorrigendumItemModified(updatedItem0)).toBe(true);
      expect(comp.getCorrigendumItemChangeLabel(updatedItem0)).toBe('Qty: 1 → 3');

      // Row 3 should show modified indicator and amended quantity
      const row3 = comp.tableFormArray().at(2);
      expect(row3.get('as_per_corrigendum')?.value).toContain('PLC Control Panel - Qty: 3 EA [MODIFIED]');

      // Update description of item 1
      comp.updateCorrigendumItem(1, { corrigendum_description: 'Shielded Signal Cable 1000m' });
      const updatedItem1 = comp.corrigendumQuantityItems()[1];
      expect(comp.isCorrigendumItemModified(updatedItem1)).toBe(true);
      expect(comp.getCorrigendumItemChangeLabel(updatedItem1)).toBe('Description Changed');
    });

    it('should support adding a new line item, updating it, and removing it', () => {
      const { comp } = setupCorrigendumComp();

      comp.corrigendumQuantityItems.set([
        {
          id: 'item-1',
          sr_no: 1,
          original_description: 'Turbine Valve',
          original_quantity: 4,
          original_unit: 'Nos',
          corrigendum_description: 'Turbine Valve',
          corrigendum_quantity: 4,
          corrigendum_unit: 'Nos',
          is_new: false,
        },
      ]);
      comp.ensureCorrigendumDefaultRows();
      comp.syncCorrigendumQuantityToTableFormArray();

      expect(comp.corrigendumQuantityItems().length).toBe(1);

      // Add new item
      comp.addCorrigendumItem();
      expect(comp.corrigendumQuantityItems().length).toBe(2);
      const newItem = comp.corrigendumQuantityItems()[1];
      expect(newItem.is_new).toBe(true);
      expect(newItem.sr_no).toBe(2);
      expect(comp.getCorrigendumItemChangeLabel(newItem)).toBe('New Item');

      // Update new item
      comp.updateCorrigendumItem(1, {
        corrigendum_description: 'Additional Bypass Gasket Set',
        corrigendum_quantity: 8,
        corrigendum_unit: 'Sets',
      });
      expect(comp.corrigendumQuantityItems()[1].corrigendum_description).toBe('Additional Bypass Gasket Set');
      expect(comp.tableFormArray().at(2).get('as_per_corrigendum')?.value).toContain('Additional Bypass Gasket Set - Qty: 8 Sets');

      // Remove the original item at index 0
      comp.removeCorrigendumItem(0);
      expect(comp.corrigendumQuantityItems().length).toBe(1);
      expect(comp.corrigendumQuantityItems()[0].sr_no).toBe(1);
      expect(comp.corrigendumQuantityItems()[0].corrigendum_description).toBe('Additional Bypass Gasket Set');
    });

    it('should reset an individual modified item back to original and reset all items', () => {
      const { comp } = setupCorrigendumComp();

      comp.corrigendumQuantityItems.set([
        {
          id: 'item-1',
          sr_no: 1,
          original_description: 'Inverter 50kW',
          original_quantity: 5,
          original_unit: 'Nos',
          corrigendum_description: 'Inverter 50kW',
          corrigendum_quantity: 5,
          corrigendum_unit: 'Nos',
          is_new: false,
        },
      ]);

      // Modify item 0
      comp.updateCorrigendumItem(0, { corrigendum_quantity: 10, corrigendum_description: 'Inverter 100kW' });
      expect(comp.isCorrigendumItemModified(comp.corrigendumQuantityItems()[0])).toBe(true);

      // Reset single item
      comp.resetCorrigendumItem(0);
      expect(comp.corrigendumQuantityItems()[0].corrigendum_quantity).toBe(5);
      expect(comp.corrigendumQuantityItems()[0].corrigendum_description).toBe('Inverter 50kW');
      expect(comp.isCorrigendumItemModified(comp.corrigendumQuantityItems()[0])).toBe(false);

      // Now add a new item and modify item 0 again
      comp.addCorrigendumItem();
      comp.updateCorrigendumItem(0, { corrigendum_quantity: 20 });
      expect(comp.corrigendumQuantityItems().length).toBe(2);

      // Reset all items
      comp.resetAllCorrigendumItems();
      expect(comp.corrigendumQuantityItems().length).toBe(1); // new item dropped
      expect(comp.corrigendumQuantityItems()[0].corrigendum_quantity).toBe(5);
    });

    it('should detect row modification status and copy original to corrigendum for standard rows', () => {
      const { comp } = setupCorrigendumComp();

      const row = new FormGroup({
        sr_no: new FormControl(1),
        as_per_tender_doc: new FormControl('CLOSING DATE & TIME: 20-08-2026 15:00'),
        as_per_corrigendum: new FormControl('CLOSING DATE & TIME: 25-08-2026 15:00'),
      });
      const tableArr = new FormArray<FormGroup>([row]);
      comp.tableFormArray.set(tableArr);

      // Values differ -> row 0 is modified
      expect(comp.isCorrigendumRowModified(0)).toBe(true);

      // Copy original to corrigendum
      comp.copyOriginalToCorrigendum(0);
      expect(row.get('as_per_corrigendum')?.value).toBe('CLOSING DATE & TIME: 20-08-2026 15:00');

      // Now values match -> row 0 is not modified
      expect(comp.isCorrigendumRowModified(0)).toBe(false);
    });

    it('should persist clean material items and omit corrigendum_quantity_items / quantity_items during saveStep', () => {
      const { comp } = setupCorrigendumComp();

      const mockFormApiService = {
        createEntry: vi.fn().mockReturnValue(of({ id: 501, step_name: 'Corrigendum' })),
      };

      comp.formApiService = mockFormApiService;
      comp.projectId = () => 10;
      comp.step = () => null;
      comp.saving = signal<boolean>(false);
      comp.uploadedFiles = signal<any[]>([]);
      comp.stepRemarks = signal<any[]>([]);
      comp.stepSaved = { emit: vi.fn() };
      comp.close = vi.fn();

      comp.corrigendumQuantityItems.set([
        {
          id: 'item-1',
          sr_no: 1,
          original_description: 'Step-up Transformer',
          original_quantity: 2,
          original_unit: 'Nos',
          corrigendum_description: 'Step-up Transformer Heavy Duty',
          corrigendum_quantity: 4,
          corrigendum_unit: 'Nos',
          is_new: false,
        },
      ]);
      comp.ensureCorrigendumDefaultRows();
      comp.syncCorrigendumQuantityToTableFormArray();

      comp.saveStep();

      expect(mockFormApiService.createEntry).toHaveBeenCalled();
      const payload = mockFormApiService.createEntry.mock.calls[0][2];
      expect(payload.corrigendum_quantity_items).toBeUndefined();
      expect(payload.quantity_items).toBeUndefined();
      expect(payload.items).toEqual([
        {
          sr_no: 1,
          description: 'Step-up Transformer Heavy Duty',
          unit: 'Nos',
          quantity: 4,
        },
      ]);
    });

    it('should return accurate parameter metadata from getCorrigendumParameterMeta', () => {
      const { comp } = setupCorrigendumComp();
      expect(comp.getCorrigendumParameterMeta(0).title).toBe('Closing Date & Time');
      expect(comp.getCorrigendumParameterMeta(1).title).toBe('Opening Date & Time');
      expect(comp.getCorrigendumParameterMeta(2).title).toBe('Quantity / Material Items');
      expect(comp.getCorrigendumParameterMeta(3).title).toBe('Payment Terms');
      expect(comp.getCorrigendumParameterMeta(4).title).toBe('Earnest Money Deposit (EMD)');
      expect(comp.getCorrigendumParameterMeta(5).title).toBe('Delivery Schedule');
      expect(comp.getCorrigendumParameterMeta(6).title).toBe('Tender Fee');
      expect(comp.getCorrigendumParameterMeta(7).title).toBe('Technical Specification');
      expect((comp.getCorrigendumParameterMeta(0) as { subtitle?: string }).subtitle).toBeUndefined();
      expect((comp.getCorrigendumParameterMeta(1) as { subtitle?: string }).subtitle).toBeUndefined();
    });

    it('should compute corrigendumTotalAmendedCount accurately', () => {
      const { comp, tableArray } = setupCorrigendumComp();
      comp.ensureCorrigendumDefaultRows();
      expect(comp.corrigendumTotalAmendedCount()).toBe(0);

      // Modify Row 1 (Closing Date)
      comp.tableFormArray().at(0).get('as_per_corrigendum')?.setValue('CLOSING DATE & TIME: 30-11-2026 17:00');
      comp.onCorrigendumRowChange(0);
      expect(comp.corrigendumTotalAmendedCount()).toBe(1);

      // Modify Row 3 items
      comp.corrigendumQuantityItems.set([
        {
          original_description: 'Item A',
          original_quantity: 10,
          original_unit: 'Nos',
          corrigendum_description: 'Item A',
          corrigendum_quantity: 20,
          corrigendum_unit: 'Nos',
        },
      ]);
      comp.syncCorrigendumQuantityToTableFormArray();
      expect(comp.corrigendumTotalAmendedCount()).toBe(2);
    });

    it('should identify Closing and Opening Date & Time rows and bind reactive date controls', () => {
      const { comp } = setupCorrigendumComp();
      comp.ensureCorrigendumDefaultRows();

      const rows = comp.tableFormArray().controls;
      expect(comp.isCorrigendumDateTimeRow(0, rows[0])).toBe(true);
      expect(comp.isCorrigendumDateTimeRow(1, rows[1])).toBe(true);
      expect(comp.isCorrigendumDateTimeRow(3, rows[3])).toBe(false);
      expect(comp.isCorrigendumOpeningDateRow(0, rows[0])).toBe(false);
      expect(comp.isCorrigendumOpeningDateRow(1, rows[1])).toBe(true);
      expect(comp.getCorrigendumDateControl(0, rows[0])).toBe(comp.corrigendumClosingDateControl);
      expect(comp.getCorrigendumDateControl(1, rows[1])).toBe(comp.corrigendumOpeningDateControl);
    });

    it('should format selected Date & Time into as_per_corrigendum and clear back to header prefix', () => {
      const { comp } = setupCorrigendumComp();
      comp.ensureCorrigendumDefaultRows();

      const closingRow = comp.tableFormArray().at(0);
      closingRow.get('as_per_tender_doc')?.setValue('CLOSING DATE & TIME: 20-08-2026 15:00');

      const newClosing = new Date(2026, 7, 25, 16, 45, 0);
      comp.corrigendumClosingDateControl.setValue(newClosing, { emitEvent: false });
      comp.onCorrigendumDateControlChange(1, newClosing);

      expect(closingRow.get('as_per_corrigendum')?.value).toBe('CLOSING DATE & TIME: 25-08-2026 16:45');
      expect(comp.isCorrigendumRowModified(0)).toBe(true);
      expect(comp.corrigendumTotalAmendedCount()).toBe(1);
      expect(comp.getCorrigendumRowMinDate(1, comp.tableFormArray().at(1))).toEqual(newClosing);

      // Clearing date resets back to header prefix and clears modified flag
      comp.corrigendumClosingDateControl.setValue(null, { emitEvent: false });
      comp.onCorrigendumDateControlChange(1, null);
      expect(closingRow.get('as_per_corrigendum')?.value).toBe('CLOSING DATE & TIME:');
      expect(comp.isCorrigendumRowModified(0)).toBe(false);
      expect(comp.corrigendumTotalAmendedCount()).toBe(0);
    });

    it('should sync Closing and Opening date controls when copying baseline or hydrating saved corrigendum rows', () => {
      const { comp } = setupCorrigendumComp();
      comp.ensureCorrigendumDefaultRows();

      const closingRow = comp.tableFormArray().at(0);
      const openingRow = comp.tableFormArray().at(1);
      closingRow.get('as_per_tender_doc')?.setValue('CLOSING DATE & TIME: 10-09-2026 14:00');
      openingRow.get('as_per_tender_doc')?.setValue('OPENING DATE & TIME: 11-09-2026 11:30');

      comp.copyOriginalToCorrigendum(0);
      expect(closingRow.get('as_per_corrigendum')?.value).toBe('CLOSING DATE & TIME: 10-09-2026 14:00');
      expect(comp.corrigendumClosingDateControl.value).toEqual(new Date(2026, 8, 10, 14, 0, 0));
      expect(comp.isCorrigendumRowModified(0)).toBe(false);

      // Simulate hydrating saved amended values
      openingRow.get('as_per_corrigendum')?.setValue('OPENING DATE & TIME: 15-09-2026 10:15');
      comp.syncCorrigendumDateControlsFromTable();
      expect(comp.corrigendumOpeningDateControl.value).toEqual(new Date(2026, 8, 15, 10, 15, 0));
    });

    it('should block saveStep when Corrigendum Opening Date & Time is earlier than Closing Date & Time', () => {
      const { comp } = setupCorrigendumComp();
      comp.ensureCorrigendumDefaultRows();

      const mockFormApiService = {
        createEntry: vi.fn().mockReturnValue(of({ id: 502, step_name: 'Corrigendum' })),
      };
      comp.formApiService = mockFormApiService;
      comp.projectId = () => 10;
      comp.step = () => null;
      comp.saving = signal<boolean>(false);
      comp.uploadedFiles = signal<any[]>([]);
      comp.stepRemarks = signal<any[]>([]);
      comp.activeTab = signal<'fields' | 'table' | 'uploads' | 'remarks'>('fields');
      comp.stepSaved = { emit: vi.fn() };
      comp.close = vi.fn();

      const closing = new Date(2026, 8, 20, 15, 0, 0);
      const earlierOpening = new Date(2026, 8, 18, 11, 0, 0);
      comp.corrigendumClosingDateControl.setValue(closing, { emitEvent: false });
      comp.corrigendumOpeningDateControl.setValue(earlierOpening, { emitEvent: false });
      comp.onCorrigendumDateControlChange(1, closing);
      comp.onCorrigendumDateControlChange(2, earlierOpening);

      expect(comp.isCorrigendumOpeningBeforeClosing()).toBe(true);

      comp.saveStep();

      expect(mockFormApiService.createEntry).not.toHaveBeenCalled();
      expect(comp.activeTab()).toBe('table');
      expect(comp.messageService.add).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: 'warn',
          summary: 'Invalid Date Sequence',
        }),
      );
    });

    it('should pass ONLY updated Corrigendum fields and clean { sr_no, description, unit, quantity } items in saveStep', () => {
      const { comp } = setupCorrigendumComp();

      const mockFormApiService = {
        createEntry: vi.fn().mockReturnValue(of({ id: 503, step_name: 'Corrigendum' })),
      };
      comp.formApiService = mockFormApiService;
      comp.projectId = () => 20;
      comp.step = () => null;
      comp.saving = signal<boolean>(false);
      comp.uploadedFiles = signal<any[]>([]);
      comp.stepRemarks = signal<any[]>([]);
      comp.stepSaved = { emit: vi.fn() };
      comp.close = vi.fn();

      const tenderStep: ProjectStep = {
        id: 88,
        project_id: 20,
        step_number: 1,
        step_name: 'Limited Tender Enquiry (LTE)',
        form_code: 'FORM_04_LTE',
        status: 'completed',
        description: '',
        progress_percentage: 100,
        completed_at: null,
        data: {
          tender_title: 'Security Thread Procurement',
          tender_enquiry_no: 'LTE-2026-01',
          emd: 5811000,
          items: [
            { description: '3MM Colour Shift Security Thread for CWBN Paper', quantity: 310000, unit: 'KM' },
            { description: 'Unchanged Packaging Roll', quantity: 500, unit: 'Nos' },
          ],
        },
      };

      comp['applyPreviousStepToCorrigendum'](tenderStep, false);

      // Update Closing Date (row 1), Payment Terms (row 4), Item 0 qty (310000 -> 830), and add a new item
      const newClosing = new Date(2026, 11, 10, 12, 31, 0);
      comp.corrigendumClosingDateControl.setValue(newClosing, { emitEvent: false });
      comp.onCorrigendumDateControlChange(1, newClosing);
      comp.tableFormArray().at(3).get('as_per_corrigendum')?.setValue('PAYMENT TERMS: Net 45 Days');

      comp.updateCorrigendumItem(0, { corrigendum_quantity: 830 });
      comp.addCorrigendumItem();
      comp.updateCorrigendumItem(2, {
        corrigendum_description: 'Hologram Foil Strip',
        corrigendum_quantity: 120,
        corrigendum_unit: 'Rolls',
      });

      comp.saveStep();

      expect(mockFormApiService.createEntry).toHaveBeenCalledTimes(1);
      const payload = mockFormApiService.createEntry.mock.calls[0][2];

      // Should not include legacy or duplicate arrays/comparison keys
      expect(payload.corrigendum_quantity_items).toBeUndefined();
      expect(payload.quantity_items).toBeUndefined();

      // Should include only updated Corrigendum spec fields
      expect(payload.closing_date_time).toBe('2026-12-10T12:31:00');
      expect(payload.payment_terms).toBe('Net 45 Days');
      expect(payload.opening_date_time).toBeUndefined();
      expect(payload.emd).toBeUndefined();
      expect(payload.delivery_schedule).toBeUndefined();
      expect(payload.tender_fee).toBeUndefined();
      expect(payload.technical_specifications).toBeUndefined();

      // items contains ONLY updated/added material rows with sr_no, description, unit, quantity
      expect(payload.items).toEqual([
        {
          sr_no: 1,
          description: '3MM Colour Shift Security Thread for CWBN Paper',
          unit: 'KM',
          quantity: 830,
        },
        {
          sr_no: 2,
          description: 'Hologram Foil Strip',
          unit: 'Rolls',
          quantity: 120,
        },
      ]);
      expect(payload.items[0].as_per_tender_doc).toBeUndefined();
      expect(payload.items[0].as_per_corrigendum).toBeUndefined();
    });

    it('should hydrate all 8 rows and merge baseline + updated quantity items in edit mode from clean Corrigendum data', () => {
      const { comp } = setupCorrigendumComp();

      const cleanSavedData = {
        closing_date_time: '2026-12-10T12:31:00',
        emd: '₹ 75,000',
        items: [{ sr_no: 1, description: 'Security Thread', unit: 'KM', quantity: 830 }],
      };

      const mergedRows = comp['mergeCorrigendumSavedRows'](cleanSavedData.items, cleanSavedData);
      expect(mergedRows.length).toBe(8);
      expect(mergedRows[0]['as_per_corrigendum']).toBe('CLOSING DATE & TIME: 10-12-2026 12:31');
      expect(mergedRows[4]['as_per_corrigendum']).toBe('EMD: ₹ 75,000');
      expect(mergedRows[3]['as_per_corrigendum']).toBe('PAYMENT TERMS:');

      const baselineItems = [
        {
          id: 'base-1',
          sr_no: 1,
          original_description: 'Security Thread',
          original_quantity: 310000,
          original_unit: 'KM',
          corrigendum_description: 'Security Thread',
          corrigendum_quantity: 310000,
          corrigendum_unit: 'KM',
          is_new: false,
        },
        {
          id: 'base-2',
          sr_no: 2,
          original_description: 'Unchanged Roll',
          original_quantity: 500,
          original_unit: 'Nos',
          corrigendum_description: 'Unchanged Roll',
          corrigendum_quantity: 500,
          corrigendum_unit: 'Nos',
          is_new: false,
        },
      ];
      const hydratedSaved = comp['hydrateCorrigendumQuantityItemsForEdit'](cleanSavedData.items);
      const mergedItems = comp['mergeBaselineWithSavedCorrigendumItems'](baselineItems, hydratedSaved);

      expect(mergedItems.length).toBe(2);
      expect(mergedItems[0]).toEqual(
        expect.objectContaining({
          original_description: 'Security Thread',
          original_quantity: 310000,
          corrigendum_quantity: 830,
          is_new: false,
        }),
      );
      expect(mergedItems[1]).toEqual(
        expect.objectContaining({
          original_description: 'Unchanged Roll',
          original_quantity: 500,
          corrigendum_quantity: 500,
          is_new: false,
        }),
      );
    });

    it('should auto-generate sequential corrigendum_no (1, 2, 3, ...) from existing steps and backend entries', () => {
      const { comp, fg } = setupCorrigendumComp();
      fg.get('corrigendum_no')?.setValue('');
      comp.existingSteps = () => [];
      comp.formApiService = {
        getEntries: vi.fn().mockReturnValue(of([])),
        getLatestCorrigendum: vi.fn().mockReturnValue(of(null)),
      };

      // 0 existing -> '1'
      comp['resolveNextCorrigendumNumber'](20);
      expect(fg.get('corrigendum_no')?.value).toBe('1');

      // Backend has Corrigendum 1 even when existingSteps is empty -> '2'
      fg.get('corrigendum_no')?.setValue('');
      comp.formApiService = {
        getEntries: vi.fn().mockReturnValue(
          of([
            {
              id: 101,
              project_id: 20,
              form_code: 'FORM_03_CORRIGENDUM',
              step_name: 'Corrigendum',
              status: 'completed',
              data: { corrigendum_no: '1' },
            },
          ]),
        ),
      };
      comp['resolveNextCorrigendumNumber'](20);
      expect(fg.get('corrigendum_no')?.value).toBe('2');

      // Backend has Corrigendum 1 and 2 -> '3'
      fg.get('corrigendum_no')?.setValue('');
      comp.formApiService = {
        getEntries: vi.fn().mockReturnValue(
          of([
            { id: 101, form_code: 'FORM_03_CORRIGENDUM', data: { corrigendum_no: '1' } },
            { id: 102, form_code: 'FORM_03_CORRIGENDUM', data: { corrigendum_no: '2' } },
          ]),
        ),
      };
      comp['resolveNextCorrigendumNumber'](20);
      expect(fg.get('corrigendum_no')?.value).toBe('3');

      // Gap after deletion (only Corrigendum 2 remains) -> '3' (not duplicate '2')
      fg.get('corrigendum_no')?.setValue('');
      comp.formApiService = {
        getEntries: vi.fn().mockReturnValue(
          of([{ id: 102, form_code: 'FORM_03_CORRIGENDUM', data: { corrigendum_no: '2' } }]),
        ),
      };
      comp['resolveNextCorrigendumNumber'](20);
      expect(fg.get('corrigendum_no')?.value).toBe('3');

      // Respects user manual edit when control is dirty
      fg.get('corrigendum_no')?.setValue('CUSTOM-99');
      fg.get('corrigendum_no')?.markAsDirty();
      comp['resolveNextCorrigendumNumber'](20);
      expect(fg.get('corrigendum_no')?.value).toBe('CUSTOM-99');
    });
  });

  describe('Form 31: Bid Document - Limited Tender Enquiry (LTE) Tender Title Auto-Patching', () => {
    const bidDocLteDef = getFormDefinition('FORM_31_BID_DOC_LTE')!;

    const setupBidDocLteComp = () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.loadForBidDocumentLte = StepFormDialog.prototype['loadForBidDocumentLte'];
      comp.fetchFromLimitedTenderEnquiry = StepFormDialog.prototype['fetchFromLimitedTenderEnquiry'];
      comp.fetchFromSingleTenderEnquiry = StepFormDialog.prototype['fetchFromSingleTenderEnquiry'];
      comp.applyEnquiryStepToBidDocLte = StepFormDialog.prototype['applyEnquiryStepToBidDocLte'];
      comp.resolveLinkedStepForBidDocLte = StepFormDialog.prototype['resolveLinkedStepForBidDocLte'];
      comp.isLteStep = StepFormDialog.prototype['isLteStep'];
      comp.isSteStep = StepFormDialog.prototype['isSteStep'];
      comp.isLteOrSteStep = StepFormDialog.prototype['isLteOrSteStep'];
      comp.isSingleTenderEnquiryAvailable = StepFormDialog.prototype['isSingleTenderEnquiryAvailable'];
      comp.isLimitedTenderEnquiryAvailable = StepFormDialog.prototype['isLimitedTenderEnquiryAvailable'];
      comp.getAvailableEnquiryStep = StepFormDialog.prototype['getAvailableEnquiryStep'];
      comp.extractCandidateTenderTitle = StepFormDialog.prototype['extractCandidateTenderTitle'];
      comp.hasTenderTitle = StepFormDialog.prototype['hasTenderTitle'];
      comp.extractCandidateTenderNo = StepFormDialog.prototype['extractCandidateTenderNo'];
      comp.pickLatestLteOrSteCandidate = StepFormDialog.prototype['pickLatestLteOrSteCandidate'];

      const fg = new FormGroup({
        tender_title: new FormControl(''),
        tender_no: new FormControl(''),
        customer_name: new FormControl(''),
      });

      const linkedStepSignal = signal<ProjectStep | null>(null);
      const fetchingSignal = signal<boolean>(false);
      const resolvedDefSignal = signal<FormDefinition | undefined>(bidDocLteDef);

      comp.formGroup = () => fg;
      comp.formVersion = { update: vi.fn() };
      comp.cdr = { markForCheck: vi.fn() };
      comp.messageService = { add: vi.fn() };
      comp.projectId = () => 10;
      comp.existingSteps = () => [];
      comp.bidDocLteLinkedStep = linkedStepSignal;
      comp.fetchingBidDocLte = fetchingSignal;
      comp.resolvedDef = resolvedDefSignal;

      return { comp, fg, linkedStepSignal, fetchingSignal, resolvedDefSignal };
    };

    it('should call ONLY Limited Tender Enquiry API when LTE is available, never calling Single Tender Enquiry', () => {
      const { comp, fg } = setupBidDocLteComp();

      const mockLteStep: ProjectStep = {
        id: 41,
        project_id: 10,
        step_number: 4,
        step_name: 'Limited Tender Enquiry (LTE)',
        description: '',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_04_LTE',
        status: 'completed',
        updated_at: '2026-03-01T10:00:00Z',
        data: {
          tender_title: 'Solar Power Plant Equipment Tender',
          tender_enquiry_no: 'LTE-SPP-2026-004',
        },
      };

      comp.existingSteps = () => [mockLteStep];

      const mockFormApi = {
        getLatestEntry: vi.fn().mockImplementation((def: FormDefinition) => {
          if (def.formCode === 'FORM_04_LTE') return of(mockLteStep);
          return of(null);
        }),
      };
      comp.formApiService = mockFormApi;

      comp.loadForBidDocumentLte(true);

      // Verify ONLY LTE is called
      expect(mockFormApi.getLatestEntry).toHaveBeenCalledTimes(1);
      expect(mockFormApi.getLatestEntry).toHaveBeenCalledWith(
        expect.objectContaining({ formCode: 'FORM_04_LTE' }),
        10,
      );
      expect(fg.get('tender_title')?.value).toBe('Solar Power Plant Equipment Tender');
      expect(fg.get('tender_no')?.value).toBe('LTE-SPP-2026-004');
      expect(comp.bidDocLteLinkedStep()).toEqual(mockLteStep);
      expect(comp.messageService.add).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: 'success',
          summary: 'Tender Title Patched',
          detail: expect.stringContaining('Solar Power Plant Equipment Tender'),
        }),
      );
    });

    it('should call ONLY Single Tender Enquiry API when STE is available, never calling Limited Tender Enquiry', () => {
      const { comp, fg } = setupBidDocLteComp();

      const mockSteStep: ProjectStep = {
        id: 331,
        project_id: 10,
        step_number: 33,
        step_name: 'Single Tender Enquiry (STE)',
        description: '',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_33_STE',
        status: 'completed',
        updated_at: '2026-03-02T11:00:00Z',
        data: {
          tender_title: 'Proprietary OEM Turbomachinery Upgrade',
          tender_no: 'STE-OEM-9921',
        },
      };

      comp.existingSteps = () => [mockSteStep];

      const mockFormApi = {
        getLatestEntry: vi.fn().mockImplementation((def: FormDefinition) => {
          if (def.formCode === 'FORM_33_STE') return of(mockSteStep);
          return of(null);
        }),
      };
      comp.formApiService = mockFormApi;

      comp.loadForBidDocumentLte(true);

      // Verify ONLY STE is called, NEVER LTE
      expect(mockFormApi.getLatestEntry).toHaveBeenCalledTimes(1);
      expect(mockFormApi.getLatestEntry).toHaveBeenCalledWith(
        expect.objectContaining({ formCode: 'FORM_33_STE' }),
        10,
      );
      expect(fg.get('tender_title')?.value).toBe('Proprietary OEM Turbomachinery Upgrade');
      expect(fg.get('tender_no')?.value).toBe('STE-OEM-9921');
      expect(comp.bidDocLteLinkedStep()).toEqual(mockSteStep);
    });

    it('should pick the latest available enquiry step from project steps when both exist and call only that one', () => {
      const { comp, fg } = setupBidDocLteComp();

      const olderLte: ProjectStep = {
        id: 10,
        project_id: 10,
        step_number: 4,
        step_name: 'Limited Tender Enquiry (LTE)',
        description: '',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_04_LTE',
        status: 'completed',
        updated_at: '2026-02-15T08:00:00Z',
        data: { tender_title: 'Older LTE Title', tender_enquiry_no: 'LTE-OLD' },
      };

      const newerSte: ProjectStep = {
        id: 20,
        project_id: 10,
        step_number: 33,
        step_name: 'Single Tender Enquiry (STE)',
        description: '',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_33_STE',
        status: 'completed',
        updated_at: '2026-02-25T14:00:00Z',
        data: { tender_title: 'Newer STE Title', tender_no: 'STE-NEW' },
      };

      // Project has both LTE and STE; STE is newer
      comp.existingSteps = () => [olderLte, newerSte];

      const mockFormApi = {
        getLatestEntry: vi.fn().mockImplementation((def: FormDefinition) => {
          if (def.formCode === 'FORM_33_STE') return of(newerSte);
          return of(null);
        }),
      };
      comp.formApiService = mockFormApi;

      comp.loadForBidDocumentLte(false);

      // STE is latest -> only STE API is called
      expect(mockFormApi.getLatestEntry).toHaveBeenCalledTimes(1);
      expect(mockFormApi.getLatestEntry).toHaveBeenCalledWith(
        expect.objectContaining({ formCode: 'FORM_33_STE' }),
        10,
      );
      expect(fg.get('tender_title')?.value).toBe('Newer STE Title');

      // Now reverse: LTE is newer than STE
      olderLte.updated_at = '2026-03-05T09:00:00Z';
      newerSte.updated_at = '2026-02-25T14:00:00Z';
      mockFormApi.getLatestEntry.mockReset();
      mockFormApi.getLatestEntry.mockImplementation((def: FormDefinition) => {
        if (def.formCode === 'FORM_04_LTE') return of(olderLte);
        return of(null);
      });

      comp.loadForBidDocumentLte(false);
      // LTE is latest -> only LTE API is called
      expect(mockFormApi.getLatestEntry).toHaveBeenCalledTimes(1);
      expect(mockFormApi.getLatestEntry).toHaveBeenCalledWith(
        expect.objectContaining({ formCode: 'FORM_04_LTE' }),
        10,
      );
      expect(fg.get('tender_title')?.value).toBe('Older LTE Title');
    });

    it('should use in-memory candidate from existingSteps if backend call returns null or fails', () => {
      const { comp, fg } = setupBidDocLteComp();

      const inMemorySte: ProjectStep = {
        id: 999,
        project_id: 10,
        step_number: 33,
        step_name: 'Single Tender Enquiry (STE)',
        description: '',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_33_STE',
        status: 'completed',
        data: { tender_title: 'In-Memory STE Title', tender_no: 'STE-MEM-01' },
      };
      comp.existingSteps = () => [inMemorySte];

      comp.formApiService = {
        getLatestEntry: vi.fn().mockReturnValue(of(null)),
      };

      comp.loadForBidDocumentLte(false);
      expect(fg.get('tender_title')?.value).toBe('In-Memory STE Title');
      expect(fg.get('tender_no')?.value).toBe('STE-MEM-01');
    });

    it('should show warning message when the available enquiry is not found in backend or memory', () => {
      const { comp, fg } = setupBidDocLteComp();

      comp.formApiService = {
        getLatestEntry: vi.fn().mockReturnValue(of(null)),
      };

      comp.loadForBidDocumentLte(true);

      expect(fg.get('tender_title')?.value).toBe('');
      expect(comp.messageService.add).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: 'warn',
          summary: expect.stringContaining('Not Found'),
        }),
      );
    });

    it('should compute isBidDocumentLte, source step name, and fetch button label properly based on available enquiry', () => {
      const comp = Object.create(StepFormDialog.prototype);
      const defSignal = signal<FormDefinition | undefined>(bidDocLteDef);
      const linkedSignal = signal<ProjectStep | null>(null);

      comp.resolvedDef = defSignal;
      comp.bidDocLteLinkedStep = linkedSignal;
      comp.existingSteps = () => [];
      comp.isSingleTenderEnquiryAvailable = () => false;

      expect(StepFormDialog.prototype['isBidDocumentLte'].call(comp)).toBe(true);
      expect(StepFormDialog.prototype['bidDocLteSourceStepName'].call(comp)).toBe(
        'latest Limited Tender Enquiry (LTE)',
      );
      expect(StepFormDialog.prototype['bidDocLteFetchButtonLabel'].call(comp)).toBe('Fetch from LTE');

      // When STE is the available enquiry in the project
      comp.isSingleTenderEnquiryAvailable = () => true;
      expect(StepFormDialog.prototype['bidDocLteSourceStepName'].call(comp)).toBe(
        'latest Single Tender Enquiry (STE)',
      );
      expect(StepFormDialog.prototype['bidDocLteFetchButtonLabel'].call(comp)).toBe('Fetch from STE');

      // Linked to STE
      linkedSignal.set({
        id: 1,
        project_id: 1,
        step_number: 33,
        step_name: 'Single Tender Enquiry (STE)',
        description: '',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_33_STE',
        status: 'completed',
        data: {},
      });
      expect(StepFormDialog.prototype['bidDocLteSourceStepName'].call(comp)).toBe('Single Tender Enquiry (STE)');
      expect(StepFormDialog.prototype['bidDocLteFetchButtonLabel'].call(comp)).toBe('Fetch from STE');

      // Linked to LTE
      linkedSignal.set({
        id: 2,
        project_id: 1,
        step_number: 4,
        step_name: 'Limited Tender Enquiry (LTE)',
        description: '',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_04_LTE',
        status: 'completed',
        data: {},
      });
      expect(StepFormDialog.prototype['bidDocLteSourceStepName'].call(comp)).toBe('Limited Tender Enquiry (LTE)');
      expect(StepFormDialog.prototype['bidDocLteFetchButtonLabel'].call(comp)).toBe('Fetch from LTE');
    });

    it('should correctly filter isLteOrSteStep, isLteStep, isSteStep and exclude Bid Documents', () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.isLteOrSteStep = StepFormDialog.prototype['isLteOrSteStep'];
      comp.isLteStep = StepFormDialog.prototype['isLteStep'];
      comp.isSteStep = StepFormDialog.prototype['isSteStep'];

      expect(comp.isLteStep({ form_code: 'FORM_04_LTE', step_name: 'Limited Tender Enquiry (LTE)' })).toBe(true);
      expect(comp.isLteStep({ form_code: 'FORM_33_STE', step_name: 'Single Tender Enquiry (STE)' })).toBe(false);

      expect(comp.isSteStep({ form_code: 'FORM_33_STE', step_name: 'Single Tender Enquiry (STE)' })).toBe(true);
      expect(comp.isSteStep({ form_code: 'FORM_04_LTE', step_name: 'Limited Tender Enquiry (LTE)' })).toBe(false);

      expect(comp.isLteOrSteStep({ form_code: 'FORM_04_LTE', step_name: 'Limited Tender Enquiry (LTE)' })).toBe(true);
      expect(comp.isLteOrSteStep({ form_code: 'FORM_33_STE', step_name: 'Single Tender Enquiry (STE)' })).toBe(true);
      expect(comp.isLteOrSteStep({ form_code: 'FORM_31_BID_DOC_LTE', step_name: 'Bid Document - Limited Tender Enquiry (LTE)' })).toBe(false);
      expect(comp.isLteOrSteStep({ form_code: 'FORM_34_BID_DOC_STE', step_name: 'Bid Document - Single Tender Enquiry (STE)' })).toBe(false);
      expect(comp.isLteOrSteStep({ form_code: 'FORM_01_PQB', step_name: 'National Pre-Qualification Bid (PQB)' })).toBe(false);
    });
  });

  describe('Form 14: Purchase Order Auto-Patching from Bid Document LTE / STE', () => {
    const poDef = getFormDefinition('FORM_14_PURCHASE_ORDER')!;

    const setupPoComp = () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.loadForPurchaseOrder = StepFormDialog.prototype['loadForPurchaseOrder'];
      comp.fetchFromBidDocSte = StepFormDialog.prototype['fetchFromBidDocSte'];
      comp.fetchFromBidDocLte = StepFormDialog.prototype['fetchFromBidDocLte'];
      comp.applyBidDocStepToPurchaseOrder = StepFormDialog.prototype['applyBidDocStepToPurchaseOrder'];
      comp.resolveLinkedStepForPurchaseOrder = StepFormDialog.prototype['resolveLinkedStepForPurchaseOrder'];
      comp.isBidDocSteStep = StepFormDialog.prototype['isBidDocSteStep'];
      comp.isBidDocLteStep = StepFormDialog.prototype['isBidDocLteStep'];
      comp.isBidDocSteAvailable = StepFormDialog.prototype['isBidDocSteAvailable'];
      comp.isBidDocLteAvailable = StepFormDialog.prototype['isBidDocLteAvailable'];
      comp.getAvailableBidDocStep = StepFormDialog.prototype['getAvailableBidDocStep'];
      comp.pickLatestBidDocCandidate = StepFormDialog.prototype['pickLatestBidDocCandidate'];
      comp.hasBidDocData = StepFormDialog.prototype['hasBidDocData'];
      comp.populatePoItemsTable = StepFormDialog.prototype['populatePoItemsTable'];
      comp.createTableRowGroup = StepFormDialog.prototype['createTableRowGroup'];
      comp.isSingleTenderEnquiryAvailable = StepFormDialog.prototype['isSingleTenderEnquiryAvailable'];
      comp.isLimitedTenderEnquiryAvailable = StepFormDialog.prototype['isLimitedTenderEnquiryAvailable'];

      const fg = new FormGroup({
        customer_name: new FormControl(''),
        po_title: new FormControl(''),
        po_no: new FormControl(''),
        po_date: new FormControl(''),
        delivery_terms: new FormControl(''),
        payment_terms: new FormControl(''),
        warranty_period: new FormControl(''),
        gst_rate_pct: new FormControl<number | null>(null),
      });

      const tableArraySignal = signal<FormArray<FormGroup>>(new FormArray<FormGroup>([]));
      const tableVersionSignal = signal<number>(0);
      const formVersionSignal = signal<number>(0);
      const poLinkedStepSignal = signal<ProjectStep | null>(null);
      const fetchingPoDataSignal = signal<boolean>(false);
      const resolvedDefSignal = signal<FormDefinition | undefined>(poDef);

      comp.formGroup = () => fg;
      comp.tableFormArray = tableArraySignal;
      comp.tableVersion = tableVersionSignal;
      comp.formVersion = formVersionSignal;
      comp.poLinkedStep = poLinkedStepSignal;
      comp.fetchingPoData = fetchingPoDataSignal;
      comp.resolvedDef = resolvedDefSignal;
      comp.cdr = { markForCheck: vi.fn() };
      comp.messageService = { add: vi.fn() };
      comp.projectId = () => 10;
      comp.existingSteps = () => [];

      return {
        comp,
        fg,
        tableArraySignal,
        poLinkedStepSignal,
        fetchingPoDataSignal,
        resolvedDefSignal,
        poDef,
      };
    };

    const mockBidDocLteStep: ProjectStep = {
      id: 310,
      project_id: 10,
      step_number: 31,
      step_name: 'Bid Document - Limited Tender Enquiry (LTE)',
      description: '',
      progress_percentage: 100,
      completed_at: null,
      form_code: 'FORM_31_BID_DOC_LTE',
      status: 'completed',
      updated_at: '2026-03-01T10:00:00Z',
      data: {
        delivery_terms: 'FOB',
        gst_pct: 18,
        payment_terms: '100% against delivery',
        warranty_period: '12 Months',
        tender_title: 'LTE Solar Equipment Supply',
        customer_name: 'Solar Power Corp',
        items: [
          {
            sr_no: 1,
            description: 'Solar Photovoltaic Inverter 50kW',
            hsn_sac: '85044090',
            unit: 'Nos',
            quantity: 5,
            unit_price: 120000,
            total_amount: 600000,
          },
          {
            sr_no: 2,
            description: 'Monocrystalline Solar Panel 540W',
            hsn_sac: '85414011',
            unit: 'Nos',
            quantity: 200,
            unit_price: 8500,
            total_amount: 1700000,
          },
        ],
      },
    };

    const mockBidDocSteStep: ProjectStep = {
      id: 340,
      project_id: 10,
      step_number: 34,
      step_name: 'Bid Document - Single Tender Enquiry (STE)',
      description: '',
      progress_percentage: 100,
      completed_at: null,
      form_code: 'FORM_34_BID_DOC_STE',
      status: 'completed',
      updated_at: '2026-03-02T11:00:00Z',
      data: {
        delivery_terms: 'CIF',
        gst_pct: 12,
        payment_terms: 'Net 30',
        warranty_period: '24 Months',
        tender_title: 'Proprietary Turbomachinery Spares',
        customer_name: 'National Gas Utility',
        items: [
          {
            sr_no: 1,
            description: 'High Pressure Rotor Assembly',
            hsn_sac: '84069000',
            unit: 'Set',
            quantity: 2,
            unit_price: 450000,
            total_amount: 900000,
          },
        ],
      },
    };

    it('should call ONLY Bid Document LTE API when Bid Doc LTE is available, never calling Bid Document STE', () => {
      const { comp, fg, tableArraySignal } = setupPoComp();

      comp.existingSteps = () => [mockBidDocLteStep];

      const mockFormApi = {
        getLatestEntry: vi.fn().mockImplementation((def: FormDefinition) => {
          if (def.formCode === 'FORM_31_BID_DOC_LTE') return of(mockBidDocLteStep);
          if (def.formCode === 'FORM_34_BID_DOC_STE') return of(mockBidDocSteStep);
          return of(null);
        }),
      };
      comp.formApiService = mockFormApi;

      comp.loadForPurchaseOrder(true);

      // Verify ONLY Bid Doc LTE is called, NEVER STE
      expect(mockFormApi.getLatestEntry).toHaveBeenCalledTimes(1);
      expect(mockFormApi.getLatestEntry).toHaveBeenCalledWith(
        expect.objectContaining({ formCode: 'FORM_31_BID_DOC_LTE' }),
        10,
      );

      // Verify fields patched
      expect(fg.get('delivery_terms')?.value).toBe('FOB');
      expect(fg.get('gst_rate_pct')?.value).toBe(18);
      expect(fg.get('payment_terms')?.value).toBe('100% against delivery');
      expect(fg.get('warranty_period')?.value).toBe('12 Months');
      expect(fg.get('po_title')?.value).toBe('LTE Solar Equipment Supply');
      expect(fg.get('customer_name')?.value).toBe('Solar Power Corp');

      // Verify table rows populated
      expect(tableArraySignal().length).toBe(2);
      const row1 = tableArraySignal().at(0).value;
      expect(row1.description).toBe('Solar Photovoltaic Inverter 50kW');
      expect(row1.hsn_sac).toBe('85044090');
      expect(row1.quantity).toBe(5);
      expect(row1.unit_price).toBe(120000);
      expect(row1.total_price).toBe(600000);

      const row2 = tableArraySignal().at(1).value;
      expect(row2.description).toBe('Monocrystalline Solar Panel 540W');
      expect(row2.quantity).toBe(200);

      expect(comp.poLinkedStep()).toEqual(mockBidDocLteStep);
      expect(comp.messageService.add).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: 'success',
          summary: 'Purchase Order Details Patched',
          detail: expect.stringContaining('2 line items loaded'),
        }),
      );
    });

    it('should call ONLY Bid Document STE API when Bid Doc STE is available, never calling Bid Document LTE', () => {
      const { comp, fg, tableArraySignal } = setupPoComp();

      comp.existingSteps = () => [mockBidDocSteStep];

      const mockFormApi = {
        getLatestEntry: vi.fn().mockImplementation((def: FormDefinition) => {
          if (def.formCode === 'FORM_34_BID_DOC_STE') return of(mockBidDocSteStep);
          if (def.formCode === 'FORM_31_BID_DOC_LTE') return of(mockBidDocLteStep);
          return of(null);
        }),
      };
      comp.formApiService = mockFormApi;

      comp.loadForPurchaseOrder(true);

      // Verify ONLY Bid Doc STE is called, NEVER LTE
      expect(mockFormApi.getLatestEntry).toHaveBeenCalledTimes(1);
      expect(mockFormApi.getLatestEntry).toHaveBeenCalledWith(
        expect.objectContaining({ formCode: 'FORM_34_BID_DOC_STE' }),
        10,
      );

      // Verify fields patched
      expect(fg.get('delivery_terms')?.value).toBe('CIF');
      expect(fg.get('gst_rate_pct')?.value).toBe(12);
      expect(fg.get('payment_terms')?.value).toBe('Net 30');
      expect(fg.get('warranty_period')?.value).toBe('24 Months');
      expect(fg.get('po_title')?.value).toBe('Proprietary Turbomachinery Spares');
      expect(fg.get('customer_name')?.value).toBe('National Gas Utility');

      // Verify table rows populated
      expect(tableArraySignal().length).toBe(1);
      const row1 = tableArraySignal().at(0).value;
      expect(row1.description).toBe('High Pressure Rotor Assembly');
      expect(row1.hsn_sac).toBe('84069000');
      expect(row1.unit).toBe('Set');
      expect(row1.quantity).toBe(2);
      expect(row1.unit_price).toBe(450000);
      expect(row1.total_price).toBe(900000);

      expect(comp.poLinkedStep()).toEqual(mockBidDocSteStep);
    });

    it('should pick the latest available Bid Document step when both LTE and STE exist in project steps and call only that one', () => {
      const { comp, fg } = setupPoComp();

      const olderLte = { ...mockBidDocLteStep, updated_at: '2026-02-10T08:00:00Z' };
      const newerSte = { ...mockBidDocSteStep, updated_at: '2026-02-28T14:00:00Z' };

      // STE is newer
      comp.existingSteps = () => [olderLte, newerSte];

      const mockFormApi = {
        getLatestEntry: vi.fn().mockImplementation((def: FormDefinition) => {
          if (def.formCode === 'FORM_34_BID_DOC_STE') return of(newerSte);
          return of(null);
        }),
      };
      comp.formApiService = mockFormApi;

      comp.loadForPurchaseOrder(false);

      // STE is latest -> only STE API is called
      expect(mockFormApi.getLatestEntry).toHaveBeenCalledTimes(1);
      expect(mockFormApi.getLatestEntry).toHaveBeenCalledWith(
        expect.objectContaining({ formCode: 'FORM_34_BID_DOC_STE' }),
        10,
      );
      expect(fg.get('delivery_terms')?.value).toBe('CIF');
      expect(fg.get('gst_rate_pct')?.value).toBe(12);

      // Now reverse: LTE is newer than STE
      olderLte.updated_at = '2026-03-05T09:00:00Z';
      newerSte.updated_at = '2026-02-28T14:00:00Z';
      mockFormApi.getLatestEntry.mockReset();
      mockFormApi.getLatestEntry.mockImplementation((def: FormDefinition) => {
        if (def.formCode === 'FORM_31_BID_DOC_LTE') return of(olderLte);
        return of(null);
      });

      comp.loadForPurchaseOrder(false);
      // LTE is latest -> only LTE API is called
      expect(mockFormApi.getLatestEntry).toHaveBeenCalledTimes(1);
      expect(mockFormApi.getLatestEntry).toHaveBeenCalledWith(
        expect.objectContaining({ formCode: 'FORM_31_BID_DOC_LTE' }),
        10,
      );
      expect(fg.get('delivery_terms')?.value).toBe('FOB');
      expect(fg.get('gst_rate_pct')?.value).toBe(18);
    });

    it('should infer STE workflow and call ONLY Bid Doc STE when Single Tender Enquiry step is in project without Bid Doc step yet', () => {
      const { comp, fg } = setupPoComp();

      const steEnquiryStep: ProjectStep = {
        id: 330,
        project_id: 10,
        step_number: 33,
        step_name: 'Single Tender Enquiry (STE)',
        description: '',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_33_STE',
        status: 'completed',
        data: { tender_title: 'STE Workflow Project' },
      };

      comp.existingSteps = () => [steEnquiryStep];
      comp.isSingleTenderEnquiryAvailable = () => true;

      const mockFormApi = {
        getLatestEntry: vi.fn().mockImplementation((def: FormDefinition) => {
          if (def.formCode === 'FORM_34_BID_DOC_STE') return of(mockBidDocSteStep);
          return of(null);
        }),
      };
      comp.formApiService = mockFormApi;

      comp.loadForPurchaseOrder(false);

      expect(mockFormApi.getLatestEntry).toHaveBeenCalledTimes(1);
      expect(mockFormApi.getLatestEntry).toHaveBeenCalledWith(
        expect.objectContaining({ formCode: 'FORM_34_BID_DOC_STE' }),
        10,
      );
      expect(fg.get('delivery_terms')?.value).toBe('CIF');
      expect(fg.get('payment_terms')?.value).toBe('Net 30');
    });

    it('should default to Bid Doc LTE and call ONLY Bid Doc LTE when no STE exists', () => {
      const { comp, fg } = setupPoComp();

      comp.existingSteps = () => [];
      comp.isSingleTenderEnquiryAvailable = () => false;

      const mockFormApi = {
        getLatestEntry: vi.fn().mockImplementation((def: FormDefinition) => {
          if (def.formCode === 'FORM_31_BID_DOC_LTE') return of(mockBidDocLteStep);
          return of(null);
        }),
      };
      comp.formApiService = mockFormApi;

      comp.loadForPurchaseOrder(false);

      expect(mockFormApi.getLatestEntry).toHaveBeenCalledTimes(1);
      expect(mockFormApi.getLatestEntry).toHaveBeenCalledWith(
        expect.objectContaining({ formCode: 'FORM_31_BID_DOC_LTE' }),
        10,
      );
      expect(fg.get('delivery_terms')?.value).toBe('FOB');
      expect(fg.get('warranty_period')?.value).toBe('12 Months');
    });

    it('should use in-memory candidate from existingSteps if backend call returns null or fails', () => {
      const { comp, fg, tableArraySignal } = setupPoComp();

      comp.existingSteps = () => [mockBidDocSteStep];

      comp.formApiService = {
        getLatestEntry: vi.fn().mockReturnValue(of(null)),
      };

      comp.loadForPurchaseOrder(false);

      expect(fg.get('delivery_terms')?.value).toBe('CIF');
      expect(fg.get('gst_rate_pct')?.value).toBe(12);
      expect(fg.get('payment_terms')?.value).toBe('Net 30');
      expect(fg.get('warranty_period')?.value).toBe('24 Months');
      expect(tableArraySignal().length).toBe(1);
    });

    it('should show warning message when neither backend nor memory has Bid Document', () => {
      const { comp, fg } = setupPoComp();

      comp.formApiService = {
        getLatestEntry: vi.fn().mockReturnValue(of(null)),
      };

      comp.loadForPurchaseOrder(true);

      expect(fg.get('delivery_terms')?.value).toBe('');
      expect(comp.messageService.add).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: 'warn',
          summary: expect.stringContaining('Not Found'),
        }),
      );
    });

    it('should compute isPurchaseOrder, poSourceStepName, and poFetchButtonLabel properly based on available Bid Document', () => {
      const comp = Object.create(StepFormDialog.prototype);
      const defSignal = signal<FormDefinition | undefined>(poDef);
      const linkedSignal = signal<ProjectStep | null>(null);

      comp.resolvedDef = defSignal;
      comp.poLinkedStep = linkedSignal;
      comp.existingSteps = () => [];
      comp.isBidDocSteAvailable = () => false;
      comp.isBidDocLteAvailable = () => false;
      comp.isSingleTenderEnquiryAvailable = () => false;
      comp.isBidDocSteStep = StepFormDialog.prototype['isBidDocSteStep'];
      comp.isBidDocLteStep = StepFormDialog.prototype['isBidDocLteStep'];

      expect(StepFormDialog.prototype['isPurchaseOrder'].call(comp)).toBe(true);
      expect(StepFormDialog.prototype['poSourceStepName'].call(comp)).toBe(
        'latest Bid Document - Limited Tender Enquiry (LTE)',
      );
      expect(StepFormDialog.prototype['poFetchButtonLabel'].call(comp)).toBe('Fetch from Bid Doc LTE');

      // When STE is available in the project
      comp.isSingleTenderEnquiryAvailable = () => true;
      expect(StepFormDialog.prototype['poSourceStepName'].call(comp)).toBe(
        'latest Bid Document - Single Tender Enquiry (STE)',
      );
      expect(StepFormDialog.prototype['poFetchButtonLabel'].call(comp)).toBe('Fetch from Bid Doc STE');

      // Linked to STE
      linkedSignal.set(mockBidDocSteStep);
      expect(StepFormDialog.prototype['poSourceStepName'].call(comp)).toBe(
        'Bid Document - Single Tender Enquiry (STE)',
      );
      expect(StepFormDialog.prototype['poFetchButtonLabel'].call(comp)).toBe('Fetch from Bid Doc STE');

      // Linked to LTE
      linkedSignal.set(mockBidDocLteStep);
      expect(StepFormDialog.prototype['poSourceStepName'].call(comp)).toBe(
        'Bid Document - Limited Tender Enquiry (LTE)',
      );
      expect(StepFormDialog.prototype['poFetchButtonLabel'].call(comp)).toBe('Fetch from Bid Doc LTE');
    });

    it('should correctly classify isBidDocSteStep and isBidDocLteStep', () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.isBidDocSteStep = StepFormDialog.prototype['isBidDocSteStep'];
      comp.isBidDocLteStep = StepFormDialog.prototype['isBidDocLteStep'];

      expect(comp.isBidDocLteStep({ form_code: 'FORM_31_BID_DOC_LTE', step_name: 'Bid Document - Limited Tender Enquiry (LTE)' })).toBe(true);
      expect(comp.isBidDocLteStep({ form_code: 'FORM_34_BID_DOC_STE', step_name: 'Bid Document - Single Tender Enquiry (STE)' })).toBe(false);
      expect(comp.isBidDocLteStep({ form_code: 'FORM_04_LTE', step_name: 'Limited Tender Enquiry (LTE)' })).toBe(false);

      expect(comp.isBidDocSteStep({ form_code: 'FORM_34_BID_DOC_STE', step_name: 'Bid Document - Single Tender Enquiry (STE)' })).toBe(true);
      expect(comp.isBidDocSteStep({ form_code: 'FORM_31_BID_DOC_LTE', step_name: 'Bid Document - Limited Tender Enquiry (LTE)' })).toBe(false);
      expect(comp.isBidDocSteStep({ form_code: 'FORM_33_STE', step_name: 'Single Tender Enquiry (STE)' })).toBe(false);
    });

    it('should fetch common PO values from Bid Document - Techno-Commercial, Bid Document - ICB, and Bid Document (FORM_15)', () => {
      const cases = [
        {
          code: 'FORM_29_BID_DOC_TECHNO_COMMERCIAL',
          name: 'Bid Document - Techno Commercial Tender',
          btnLabel: 'Fetch from Techno-Commercial Bid',
          data: {
            customer_name: 'BHEL',
            tender_title: 'Techno Commercial Turbine Supply',
            delivery_terms: 'DDP',
            payment_terms: 'Net 45',
            warranty_period: '18 Months',
            gst_pct: 18,
            items: [{ description: 'Steam Valve', hsn_sac: '8481', quantity: 4, unit_price: 25000, total_amount: 100000 }],
          },
        },
        {
          code: 'FORM_36_BID_DOC_ICB',
          name: 'Bid Document - International Competitive Bidding (ICB)',
          btnLabel: 'Fetch from Bid Doc ICB',
          data: {
            customer_name: 'PowerGrid Corp',
            tender_title: 'ICB GIS Switchgear Package',
            delivery_terms: 'CIF',
            payment_terms: 'LC 60 Days',
            warranty_period: '36 Months',
            gst_pct: 5,
            items: [{ description: 'GIS Bay', hsn_sac: '8537', quantity: 2, unit_price: 500000, total_amount: 1000000 }],
          },
        },
        {
          code: 'FORM_15_BID_DOCUMENT',
          name: 'Bid Document',
          btnLabel: 'Fetch from Bid Document',
          data: {
            customer_name: 'ONGC',
            tender_title: 'PAC Spares Procurement',
            delivery_terms: 'EXW',
            payment_terms: 'Net 30',
            warranty_period: '12 Months',
            gst_pct: 12,
            items: [{ description: 'OEM Seal', hsn_sac: '8484', quantity: 10, unit_price: 3000, total_amount: 30000 }],
          },
        },
      ];

      for (const c of cases) {
        const { comp, fg, tableArraySignal } = setupPoComp();
        const bidStep: ProjectStep = {
          id: 400,
          project_id: 10,
          step_number: 4,
          step_name: c.name,
          description: '',
          progress_percentage: 100,
          completed_at: null,
          form_code: c.code,
          status: 'completed',
          updated_at: '2026-04-15T10:00:00Z',
          data: c.data,
        };

        comp.existingSteps = () => [bidStep];
        const mockFormApi = {
          getLatestEntry: vi.fn().mockImplementation((def: FormDefinition) => {
            if (def.formCode === c.code) return of(bidStep);
            return of(null);
          }),
        };
        comp.formApiService = mockFormApi;

        expect(comp.getPoFetchButtonLabel()).toBe(c.btnLabel);
        expect(comp.getPoSourceStepName()).toBe(c.name);

        comp.loadForPurchaseOrder(true);

        expect(mockFormApi.getLatestEntry).toHaveBeenCalledTimes(1);
        expect(mockFormApi.getLatestEntry).toHaveBeenCalledWith(
          expect.objectContaining({ formCode: c.code }),
          10,
        );
        expect(fg.get('customer_name')?.value).toBe(c.data.customer_name);
        expect(fg.get('po_title')?.value).toBe(c.data.tender_title);
        expect(fg.get('delivery_terms')?.value).toBe(c.data.delivery_terms);
        expect(fg.get('payment_terms')?.value).toBe(c.data.payment_terms);
        expect(fg.get('warranty_period')?.value).toBe(c.data.warranty_period);
        expect(fg.get('gst_rate_pct')?.value).toBe(c.data.gst_pct);
        expect(tableArraySignal().length).toBe(1);
        expect(tableArraySignal().at(0).get('description')?.value).toBe(c.data.items[0].description);
        expect(tableArraySignal().at(0).get('unit_price')?.value).toBe(c.data.items[0].unit_price);
      }
    });

    it('should infer Bid Doc Techno-Commercial, ICB, or Bid Document from preceding tender steps when Bid Doc step is not in existingSteps yet', () => {
      const inferCases = [
        { tenderCode: 'FORM_30_TECHNO_COMMERCIAL_TENDER', tenderName: 'Techno Commercial Tender', expectedBidCode: 'FORM_29_BID_DOC_TECHNO_COMMERCIAL' },
        { tenderCode: 'FORM_35_ICB', tenderName: 'International Competitive Bidding (ICB)', expectedBidCode: 'FORM_36_BID_DOC_ICB' },
        { tenderCode: 'FORM_13_PAC_TENDER', tenderName: 'PAC Tender', expectedBidCode: 'FORM_15_BID_DOCUMENT' },
      ];

      for (const tc of inferCases) {
        const { comp } = setupPoComp();
        comp.existingSteps = () => [
          {
            id: 50,
            project_id: 10,
            step_number: 2,
            step_name: tc.tenderName,
            description: '',
            progress_percentage: 100,
            completed_at: null,
            form_code: tc.tenderCode,
            status: 'completed',
            data: { tender_title: tc.tenderName },
          },
        ];

        const mockFormApi = {
          getLatestEntry: vi.fn().mockReturnValue(of(null)),
        };
        comp.formApiService = mockFormApi;

        comp.loadForPurchaseOrder(false);

        expect(mockFormApi.getLatestEntry).toHaveBeenCalledTimes(1);
        expect(mockFormApi.getLatestEntry).toHaveBeenCalledWith(
          expect.objectContaining({ formCode: tc.expectedBidCode }),
          10,
        );
      }
    });

    it('should pick the highest step_order Bid Document (FORM_15_BID_DOCUMENT) even when its completed_at timestamp is earlier due to timezone skew', () => {
      const { comp, fg } = setupPoComp();
      comp.projectId = () => 26;

      const projectSteps: ProjectStep[] = [
        {
          id: 1073,
          project_id: 26,
          form_code: 'FORM_31_BID_DOC_LTE',
          step_name: 'Bid Document for LTE',
          description: '',
          step_number: 1,
          step_order: 1,
          status: 'completed',
          progress_percentage: 100,
          completed_at: '2026-11-18T11:50:34.274673+05:30',
          data: null,
        },
        {
          id: 1076,
          project_id: 26,
          form_code: 'FORM_29_BID_DOC_TECHNO_COMMERCIAL',
          step_name: 'Bid Document (Techno-Commercial)',
          description: '',
          step_number: 2,
          step_order: 2,
          status: 'completed',
          progress_percentage: 100,
          completed_at: '2026-11-18T11:52:27.955787+05:30',
          data: null,
        },
        {
          id: 1077,
          project_id: 26,
          form_code: 'FORM_36_BID_DOC_ICB',
          step_name: 'Bid Document for ICB',
          description: '',
          step_number: 3,
          step_order: 3,
          status: 'completed',
          progress_percentage: 100,
          completed_at: '2026-11-18T11:53:06.401463+05:30',
          data: null,
        },
        {
          id: 1078,
          project_id: 26,
          form_code: 'FORM_15_BID_DOCUMENT',
          step_name: 'Bid Submission',
          description: '',
          step_number: 4,
          step_order: 4,
          status: 'completed',
          progress_percentage: 100,
          completed_at: '2026-11-18T03:54:42.748943+05:30',
          data: null,
        },
      ];

      comp.existingSteps = () => projectSteps;

      const latestBidSubmission: ProjectStep = {
        ...projectSteps[3],
        data: {
          customer_name: 'Latest Bid Doc Customer',
          tender_title: 'Latest Bid Submission Title',
          delivery_terms: 'DDP',
          payment_terms: 'Net 30',
          warranty_period: '12 Months',
          gst_pct: 18,
          items: [{ description: 'Submitted Valve', quantity: 5, unit_price: 2000, total_amount: 10000 }],
        },
      };

      const mockFormApi = {
        getLatestEntry: vi.fn().mockImplementation((def: FormDefinition) => {
          if (def.formCode === 'FORM_15_BID_DOCUMENT') return of(latestBidSubmission);
          return of(null);
        }),
      };
      comp.formApiService = mockFormApi;

      expect(comp.getPoFetchButtonLabel()).toBe('Fetch from Bid Document');
      comp.loadForPurchaseOrder(true);

      expect(mockFormApi.getLatestEntry).toHaveBeenCalledTimes(1);
      expect(mockFormApi.getLatestEntry).toHaveBeenCalledWith(
        expect.objectContaining({
          formCode: 'FORM_15_BID_DOCUMENT',
          apiEndpoint: '/api/v1/bid-submissions',
        }),
        26,
      );
      expect(fg.get('delivery_terms')?.value).toBe('DDP');
      expect(fg.get('gst_rate_pct')?.value).toBe(18);
    });

    it('should dynamically update fetch message and button label to Bid Doc ICB even when a stale Bid Document was previously linked or backend returns generic step_name', () => {
      const { comp, poLinkedStepSignal } = setupPoComp();

      // Simulate stale FORM_15_BID_DOCUMENT previously linked
      poLinkedStepSignal.set({
        id: 1078,
        project_id: 26,
        form_code: 'FORM_15_BID_DOCUMENT',
        step_name: 'Bid Document',
        description: '',
        step_number: 4,
        step_order: 4,
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        data: null,
      });

      // Now latest available step in existingSteps is FORM_36_BID_DOC_ICB (even with generic step_name "Bid Document")
      const icbStepWithGenericName: ProjectStep = {
        id: 1077,
        project_id: 26,
        form_code: 'FORM_36_BID_DOC_ICB',
        step_name: 'Bid Document',
        description: '',
        step_number: 3,
        step_order: 3,
        status: 'completed',
        progress_percentage: 100,
        completed_at: '2026-11-18T11:53:06+05:30',
        data: {
          delivery_terms: 'CIF',
          gst_pct: 18,
          payment_terms: 'LC',
          warranty_period: '24 Months',
          items: [{ description: 'ICB Switchgear', quantity: 1, unit_price: 50000, total_amount: 50000 }],
        },
      };

      comp.existingSteps = () => [icbStepWithGenericName];

      expect(comp.getPoFetchButtonLabel()).toBe('Fetch from Bid Doc ICB');
      expect(comp.getPoSourceStepName()).toBe(
        'Bid Document - International Competitive Bidding (ICB)',
      );

      comp.formApiService = {
        getLatestEntry: vi.fn().mockReturnValue(of(icbStepWithGenericName)),
      };
      comp.loadForPurchaseOrder(true);

      expect(comp.messageService.add).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: 'success',
          summary: 'Purchase Order Details Patched',
          detail: expect.stringContaining('Bid Document - International Competitive Bidding (ICB)'),
        }),
      );
    });
  });

  describe('Form 30: Techno Commercial Tender Auto-Patching from Latest PQB (National PQB / PQB Bid Document)', () => {
    const technoDef = getFormDefinition('FORM_30_TECHNO_COMMERCIAL_TENDER')!;

    const setupTechnoComp = () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.createTableRowGroup = StepFormDialog.prototype['createTableRowGroup'];
      comp.convertPqbToProjectStep = StepFormDialog.prototype['convertPqbToProjectStep'];
      comp.isNationalPqbStep = StepFormDialog.prototype['isNationalPqbStep'];
      comp.isPqbBidDocStep = StepFormDialog.prototype['isPqbBidDocStep'];
      comp.isPqbOrPqbBidDocStep = StepFormDialog.prototype['isPqbOrPqbBidDocStep'];
      comp.isPqbBidDocAvailable = StepFormDialog.prototype['isPqbBidDocAvailable'];
      comp.isNationalPqbAvailable = StepFormDialog.prototype['isNationalPqbAvailable'];
      comp.unwrapStepRecord = StepFormDialog.prototype['unwrapStepRecord'];
      comp.extractPqbNoFromSource = StepFormDialog.prototype['extractPqbNoFromSource'];
      comp.extractPqbItemsFromSource = StepFormDialog.prototype['extractPqbItemsFromSource'];
      comp.hasPqbDataForTechnoCommercial = StepFormDialog.prototype['hasPqbDataForTechnoCommercial'];
      comp.pickLatestPqbCandidate = StepFormDialog.prototype['pickLatestPqbCandidate'];
      comp.resolveLatestPqbStepFromList = StepFormDialog.prototype['resolveLatestPqbStepFromList'];
      comp.getAvailablePqbStepForTechnoCommercial =
        StepFormDialog.prototype['getAvailablePqbStepForTechnoCommercial'];
      comp.lookupUnitFromInMemoryNationalPqb =
        StepFormDialog.prototype['lookupUnitFromInMemoryNationalPqb'];
      comp.populateTechnoCommercialRequirementsTable =
        StepFormDialog.prototype['populateTechnoCommercialRequirementsTable'];
      comp.loadForTechnoCommercialTender =
        StepFormDialog.prototype['loadForTechnoCommercialTender'];
      comp.fetchLatestPqbBidDocForTechnoCommercial =
        StepFormDialog.prototype['fetchLatestPqbBidDocForTechnoCommercial'];
      comp.fetchLatestNationalPqbForTechnoCommercial =
        StepFormDialog.prototype['fetchLatestNationalPqbForTechnoCommercial'];
      comp.fetchLatestPqbFallbackForTechnoCommercial =
        StepFormDialog.prototype['fetchLatestPqbFallbackForTechnoCommercial'];
      comp.applyPqbStepToTechnoCommercial =
        StepFormDialog.prototype['applyPqbStepToTechnoCommercial'];
      comp.resolveLinkedPqbStepForTechnoCommercial =
        StepFormDialog.prototype['resolveLinkedPqbStepForTechnoCommercial'];
      comp.getTechnoCommercialPqbSourceStepName =
        StepFormDialog.prototype['getTechnoCommercialPqbSourceStepName'];
      comp.getTechnoCommercialPqbFetchButtonLabel =
        StepFormDialog.prototype['getTechnoCommercialPqbFetchButtonLabel'];

      const fg = new FormGroup({
        pqb_no: new FormControl(''),
        tender_title: new FormControl('Original Techno Commercial Title'),
        tender_no: new FormControl('TCT-2026-001'),
      });

      const tableArray = signal<FormArray<FormGroup>>(new FormArray<FormGroup>([]));
      const linkedStepSignal = signal<ProjectStep | null>(null);
      const fetchingSignal = signal<boolean>(false);
      const resolvedDefSignal = signal<FormDefinition | undefined>(technoDef);

      comp.formGroup = () => fg;
      comp.tableFormArray = tableArray;
      comp.tableVersion = { update: vi.fn() };
      comp.formVersion = { update: vi.fn() };
      comp.cdr = { markForCheck: vi.fn() };
      comp.messageService = { add: vi.fn() };
      comp.projectId = () => 60;
      comp.existingSteps = () => [];
      comp.technoCommercialLinkedPqbStep = linkedStepSignal;
      comp.fetchingTechnoCommercialPqb = fetchingSignal;
      comp.resolvedDef = resolvedDefSignal;

      return { comp, fg, tableArray, linkedStepSignal, fetchingSignal };
    };

    const mockNationalPqbStep: ProjectStep = {
      id: 101,
      project_id: 60,
      step_number: 1,
      step_name: 'National Pre-Qualification Bid (PQB)',
      description: '',
      progress_percentage: 100,
      completed_at: null,
      form_code: 'FORM_01_PQB',
      status: 'completed',
      updated_at: '2026-03-01T10:00:00Z',
      data: {
        pqb_title: 'National PQB Title',
        pqb_no: 'PQB-NAT-2026-01',
        items: [
          { description: 'High Pressure Valve', unit: 'Nos', quantity: 10 },
          { description: 'Seamless Steel Pipe', unit: 'Mtr', quantity: 200 },
        ],
      },
    };

    const mockPqbBidDocStep: ProjectStep = {
      id: 202,
      project_id: 60,
      step_number: 2,
      step_name: 'Bid Document for PQB',
      description: '',
      progress_percentage: 100,
      completed_at: null,
      form_code: 'FORM_02_PQB_BID_DOCUMENT',
      status: 'completed',
      updated_at: '2026-03-10T15:00:00Z',
      data: {
        pqb_title: 'Bid Doc PQB Title',
        pqb_no: 'PQB-BIDDOC-2026-02',
        items: [
          { description: 'High Pressure Valve', hsn_sac: '8481', quantity: 15, unit_price: 5000, total_amount: 75000 },
          { description: 'Control Actuator', unit: 'Sets', hsn_sac: '8501', quantity: 4, unit_price: 12000, total_amount: 48000 },
        ],
      },
    };

    it('should fetch ONLY from National PQB when only FORM_01_PQB is available, patching pqb_no and Requirements without overwriting tender_title', () => {
      const { comp, fg, tableArray } = setupTechnoComp();
      comp.existingSteps = () => [mockNationalPqbStep];

      const mockPqbService = {
        getLatest: vi.fn().mockReturnValue(
          of({
            id: 101,
            project_id: 60,
            pqb_title: 'National PQB Title',
            pqb_no: 'PQB-NAT-2026-01',
            items: [
              { description: 'High Pressure Valve', unit: 'Nos', quantity: 10 },
              { description: 'Seamless Steel Pipe', unit: 'Mtr', quantity: 200 },
            ],
          }),
        ),
      };
      const mockFormApi = {
        getLatestEntry: vi.fn(),
      };
      comp.preQualificationBidService = mockPqbService;
      comp.formApiService = mockFormApi;

      comp.loadForTechnoCommercialTender(true);

      expect(mockPqbService.getLatest).toHaveBeenCalledTimes(1);
      expect(mockPqbService.getLatest).toHaveBeenCalledWith(60);
      expect(mockFormApi.getLatestEntry).not.toHaveBeenCalled();

      expect(fg.get('pqb_no')?.value).toBe('PQB-NAT-2026-01');
      expect(fg.get('tender_title')?.value).toBe('Original Techno Commercial Title');

      const rows = tableArray().controls;
      expect(rows.length).toBe(2);
      expect(rows[0].get('description')?.value).toBe('High Pressure Valve');
      expect(rows[0].get('unit')?.value).toBe('Nos');
      expect(rows[0].get('quantity')?.value).toBe(10);
      expect(rows[1].get('description')?.value).toBe('Seamless Steel Pipe');
      expect(rows[1].get('unit')?.value).toBe('Mtr');
      expect(rows[1].get('quantity')?.value).toBe(200);

      expect(comp.messageService.add).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: 'success',
          summary: 'Requirements Loaded from PQB',
        }),
      );
    });

    it('should fetch ONLY from PQB Bid Document when only FORM_02_PQB_BID_DOCUMENT is available', () => {
      const { comp, fg, tableArray } = setupTechnoComp();
      comp.existingSteps = () => [mockPqbBidDocStep];

      const mockPqbService = {
        getLatest: vi.fn(),
      };
      const mockFormApi = {
        getLatestEntry: vi.fn().mockImplementation((def: FormDefinition) => {
          if (def.formCode === 'FORM_02_PQB_BID_DOCUMENT') return of(mockPqbBidDocStep);
          return of(null);
        }),
      };
      comp.preQualificationBidService = mockPqbService;
      comp.formApiService = mockFormApi;

      comp.loadForTechnoCommercialTender(true);

      expect(mockFormApi.getLatestEntry).toHaveBeenCalledTimes(1);
      expect(mockFormApi.getLatestEntry).toHaveBeenCalledWith(
        expect.objectContaining({ formCode: 'FORM_02_PQB_BID_DOCUMENT' }),
        60,
      );
      expect(mockPqbService.getLatest).not.toHaveBeenCalled();

      expect(fg.get('pqb_no')?.value).toBe('PQB-BIDDOC-2026-02');
      expect(fg.get('tender_title')?.value).toBe('Original Techno Commercial Title');

      const rows = tableArray().controls;
      expect(rows.length).toBe(2);
      expect(rows[0].get('description')?.value).toBe('High Pressure Valve');
      expect(rows[0].get('quantity')?.value).toBe(15);
      expect(rows[1].get('description')?.value).toBe('Control Actuator');
      expect(rows[1].get('unit')?.value).toBe('Sets');
      expect(rows[1].get('quantity')?.value).toBe(4);
    });

    it('should pick the latest available PQB step when both National PQB and PQB Bid Document exist and enrich missing unit from in-memory National PQB', () => {
      const { comp, fg, tableArray } = setupTechnoComp();
      // Bid Document for PQB is newer (2026-03-10 > 2026-03-01)
      comp.existingSteps = () => [mockNationalPqbStep, mockPqbBidDocStep];

      const mockPqbService = {
        getLatest: vi.fn(),
      };
      const mockFormApi = {
        getLatestEntry: vi.fn().mockReturnValue(of(mockPqbBidDocStep)),
      };
      comp.preQualificationBidService = mockPqbService;
      comp.formApiService = mockFormApi;

      comp.loadForTechnoCommercialTender(false);

      // Should call ONLY FORM_02_PQB_BID_DOCUMENT
      expect(mockFormApi.getLatestEntry).toHaveBeenCalledTimes(1);
      expect(mockFormApi.getLatestEntry).toHaveBeenCalledWith(
        expect.objectContaining({ formCode: 'FORM_02_PQB_BID_DOCUMENT' }),
        60,
      );
      expect(mockPqbService.getLatest).not.toHaveBeenCalled();

      expect(fg.get('pqb_no')?.value).toBe('PQB-BIDDOC-2026-02');
      const rows = tableArray().controls;
      expect(rows.length).toBe(2);
      expect(rows[0].get('description')?.value).toBe('High Pressure Valve');
      // Unit missing on Bid Doc item is enriched from matching in-memory National PQB item
      expect(rows[0].get('unit')?.value).toBe('Nos');
      expect(rows[0].get('quantity')?.value).toBe(15);
      expect(rows[1].get('description')?.value).toBe('Control Actuator');
      expect(rows[1].get('unit')?.value).toBe('Sets');
      expect(rows[1].get('quantity')?.value).toBe(4);
    });

    it('should pick National PQB when it is newer than PQB Bid Document', () => {
      const { comp, fg, tableArray } = setupTechnoComp();
      const newerNationalPqb: ProjectStep = {
        ...mockNationalPqbStep,
        updated_at: '2026-03-20T12:00:00Z',
        data: {
          pqb_no: 'PQB-NAT-REVISED-03',
          items: [{ description: 'Revised Turbine Blade', unit: 'Nos', quantity: 8 }],
        },
      };
      comp.existingSteps = () => [mockPqbBidDocStep, newerNationalPqb];

      const mockPqbService = {
        getLatest: vi.fn().mockReturnValue(
          of({
            id: 101,
            project_id: 60,
            pqb_no: 'PQB-NAT-REVISED-03',
            items: [{ description: 'Revised Turbine Blade', unit: 'Nos', quantity: 8 }],
          }),
        ),
      };
      const mockFormApi = {
        getLatestEntry: vi.fn(),
      };
      comp.preQualificationBidService = mockPqbService;
      comp.formApiService = mockFormApi;

      comp.loadForTechnoCommercialTender(false);

      expect(mockPqbService.getLatest).toHaveBeenCalledTimes(1);
      expect(mockFormApi.getLatestEntry).not.toHaveBeenCalled();
      expect(fg.get('pqb_no')?.value).toBe('PQB-NAT-REVISED-03');
      expect(tableArray().controls.length).toBe(1);
      expect(tableArray().controls[0].get('description')?.value).toBe('Revised Turbine Blade');
    });

    it('should call ONLY ONE endpoint (National PQB) and never call both PQB endpoints when existingSteps is empty and projectStepService is absent', () => {
      const { comp, fg, tableArray } = setupTechnoComp();
      comp.existingSteps = () => [];

      const mockPqbService = {
        getLatest: vi.fn().mockReturnValue(
          of({
            id: 101,
            project_id: 60,
            pqb_no: 'PQB-NAT-2026-01',
            updated_at: '2026-03-01T10:00:00Z',
            items: [{ description: 'National PQB Item', unit: 'Nos', quantity: 5 }],
          }),
        ),
      };
      const mockFormApi = {
        getLatestEntry: vi.fn(),
      };
      comp.preQualificationBidService = mockPqbService;
      comp.formApiService = mockFormApi;

      comp.loadForTechnoCommercialTender(true);

      expect(mockPqbService.getLatest).toHaveBeenCalledTimes(1);
      expect(mockPqbService.getLatest).toHaveBeenCalledWith(60);
      expect(mockFormApi.getLatestEntry).not.toHaveBeenCalled();
      expect(fg.get('pqb_no')?.value).toBe('PQB-NAT-2026-01');
      expect(tableArray().controls.length).toBe(1);
    });

    it('should fall back to in-memory step if backend /latest call returns null', () => {
      const { comp, fg, tableArray } = setupTechnoComp();
      comp.existingSteps = () => [mockPqbBidDocStep];

      const mockFormApi = {
        getLatestEntry: vi.fn().mockReturnValue(of(null)),
      };
      comp.formApiService = mockFormApi;

      comp.loadForTechnoCommercialTender(false);

      expect(fg.get('pqb_no')?.value).toBe('PQB-BIDDOC-2026-02');
      expect(tableArray().controls.length).toBe(2);
    });

    it('should preserve existing pqb_no or items during auto-patch (showNotification=false) but refresh all on manual click (showNotification=true)', () => {
      const { comp, fg, tableArray } = setupTechnoComp();
      comp.existingSteps = () => [mockNationalPqbStep];

      fg.get('pqb_no')?.setValue('MANUAL-PQB-99');

      const mockPqbService = {
        getLatest: vi.fn().mockReturnValue(
          of({
            id: 101,
            project_id: 60,
            pqb_no: 'PQB-NAT-2026-01',
            items: [{ description: 'High Pressure Valve', unit: 'Nos', quantity: 10 }],
          }),
        ),
      };
      comp.preQualificationBidService = mockPqbService;

      // Auto-patch: keeps existing pqb_no, fills empty items
      comp.loadForTechnoCommercialTender(false);
      expect(fg.get('pqb_no')?.value).toBe('MANUAL-PQB-99');
      expect(tableArray().controls.length).toBe(1);

      // Manual refresh: overwrites pqb_no with latest PQB No.
      comp.loadForTechnoCommercialTender(true);
      expect(fg.get('pqb_no')?.value).toBe('PQB-NAT-2026-01');
      expect(tableArray().controls.length).toBe(1);
    });

    it('should auto-trigger loadForTechnoCommercialTender in ADD mode and EDIT mode when missing pqb_no or items', () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.activeTab = { set: vi.fn() };
      comp.newRemarkInput = { set: vi.fn() };
      comp.ensureProjectMetadata = vi.fn();
      comp.projectId = () => 60;
      comp.resolvedDef = { set: vi.fn() };
      comp.loading = { set: vi.fn() };
      comp.populateForm = vi.fn();
      comp.loadForTechnoCommercialTender = vi.fn();
      comp.resolveLinkedPqbStepForTechnoCommercial = vi.fn();

      // ADD mode
      comp.initializeModal(null, technoDef);
      expect(comp.loadForTechnoCommercialTender).toHaveBeenCalledWith(false);

      // EDIT mode missing pqb_no
      comp.loadForTechnoCommercialTender.mockClear();
      comp.initializeModal(
        {
          id: 500,
          project_id: 60,
          step_number: 5,
          step_name: 'Techno Commercial Tender',
          description: '',
          status: 'in_progress',
          progress_percentage: 50,
          completed_at: null,
          form_code: 'FORM_30_TECHNO_COMMERCIAL_TENDER',
          data: { tender_title: 'TCT', items: [{ description: 'Item 1', unit: 'Nos', quantity: 2 }] },
        },
        null,
      );
      expect(comp.loadForTechnoCommercialTender).toHaveBeenCalledWith(false);

      // EDIT mode with both pqb_no and items already populated
      comp.loadForTechnoCommercialTender.mockClear();
      comp.initializeModal(
        {
          id: 500,
          project_id: 60,
          step_number: 5,
          step_name: 'Techno Commercial Tender',
          description: '',
          status: 'completed',
          progress_percentage: 100,
          completed_at: null,
          form_code: 'FORM_30_TECHNO_COMMERCIAL_TENDER',
          data: {
            pqb_no: 'PQB-EXIST-1',
            tender_title: 'TCT',
            items: [{ description: 'Item 1', unit: 'Nos', quantity: 2 }],
          },
        },
        null,
      );
      expect(comp.loadForTechnoCommercialTender).not.toHaveBeenCalled();
      expect(comp.resolveLinkedPqbStepForTechnoCommercial).toHaveBeenCalled();
    });

    it('should classify PQB Bid Document canonical form code and compute source labels properly', () => {
      const { comp, linkedStepSignal } = setupTechnoComp();

      expect(comp.isPqbBidDocStep({ form_code: 'FORM_02_PQB_BID_DOCUMENT', step_name: 'Bid Document for PQB' })).toBe(true);
      expect(comp.isPqbBidDocStep({ form_code: 'FORM_02_PQB_BID_DOCUMENT', step_name: '' })).toBe(true);
      expect(comp.isPqbBidDocStep({ form_code: 'FORM_01_PQB', step_name: 'National Pre-Qualification Bid (PQB)' })).toBe(false);
      expect(comp.isPqbOrPqbBidDocStep({ form_code: 'FORM_01_PQB', step_name: 'National Pre-Qualification Bid (PQB)' })).toBe(true);
      expect(comp.isPqbOrPqbBidDocStep({ form_code: 'FORM_02_PQB_BID_DOCUMENT', step_name: 'Bid Document for PQB' })).toBe(true);

      expect(comp.getTechnoCommercialPqbSourceStepName()).toBe('latest National Pre-Qualification Bid (PQB)');
      expect(comp.getTechnoCommercialPqbFetchButtonLabel()).toBe('Fetch from National PQB');

      comp.existingSteps = () => [mockPqbBidDocStep];
      expect(comp.getTechnoCommercialPqbSourceStepName()).toBe('Bid Document for PQB');
      expect(comp.getTechnoCommercialPqbFetchButtonLabel()).toBe('Fetch from Bid Doc PQB');

      linkedStepSignal.set(mockNationalPqbStep);
      expect(comp.getTechnoCommercialPqbSourceStepName()).toBe('National Pre-Qualification Bid (PQB)');
      expect(comp.getTechnoCommercialPqbFetchButtonLabel()).toBe('Fetch from National PQB');
    });

    it('should query projectStepService.getSteps when existingSteps is empty and call ONLY National PQB (never Bid Document for PQB) when previous step is National PQB', () => {
      const { comp, fg, tableArray } = setupTechnoComp();
      comp.existingSteps = () => [];

      const summaryNationalPqb: ProjectStep = {
        id: 101,
        project_id: 60,
        step_number: 1,
        step_order: 1,
        step_name: 'National Pre-Qualification Bid (PQB)',
        description: '',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_01_PQB',
        status: 'completed',
        data: null,
      };

      const mockProjectStepService = {
        getSteps: vi.fn().mockReturnValue(of([summaryNationalPqb])),
      };
      const mockPqbService = {
        getLatest: vi.fn().mockReturnValue(
          of({
            id: 101,
            project_id: 60,
            pqb_no: 'PQB-NAT-ONLY-01',
            items: [{ description: 'Boiler Valve', unit: 'Nos', quantity: 4 }],
          }),
        ),
      };
      const mockFormApi = {
        getLatestEntry: vi.fn(),
      };
      comp.projectStepService = mockProjectStepService;
      comp.preQualificationBidService = mockPqbService;
      comp.formApiService = mockFormApi;

      comp.loadForTechnoCommercialTender(false);

      expect(mockProjectStepService.getSteps).toHaveBeenCalledWith(60);
      expect(mockPqbService.getLatest).toHaveBeenCalledTimes(1);
      expect(mockPqbService.getLatest).toHaveBeenCalledWith(60);
      expect(mockFormApi.getLatestEntry).not.toHaveBeenCalled();
      expect(fg.get('pqb_no')?.value).toBe('PQB-NAT-ONLY-01');
      expect(tableArray().controls.length).toBe(1);
      expect(tableArray().controls[0].get('description')?.value).toBe('Boiler Valve');
    });

    it('should pick National PQB over Bid Document for PQB when National PQB has higher step_order even if summary row has data: null', () => {
      const { comp, fg } = setupTechnoComp();
      const earlierBidDoc: ProjectStep = {
        ...mockPqbBidDocStep,
        step_number: 1,
        step_order: 1,
        updated_at: undefined,
        created_at: undefined,
      };
      const laterNationalPqbSummary: ProjectStep = {
        id: 109,
        project_id: 60,
        step_number: 2,
        step_order: 2,
        step_name: 'National Pre-Qualification Bid (PQB)',
        description: '',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_01_PQB',
        status: 'completed',
        data: null,
      };
      comp.existingSteps = () => [earlierBidDoc, laterNationalPqbSummary];

      const mockPqbService = {
        getLatest: vi.fn().mockReturnValue(
          of({
            id: 109,
            project_id: 60,
            pqb_no: 'PQB-STEP2-LATEST',
            items: [{ description: 'Latest Step 2 Item', unit: 'Nos', quantity: 7 }],
          }),
        ),
      };
      const mockFormApi = {
        getLatestEntry: vi.fn(),
      };
      comp.preQualificationBidService = mockPqbService;
      comp.formApiService = mockFormApi;

      comp.loadForTechnoCommercialTender(false);

      expect(mockPqbService.getLatest).toHaveBeenCalledTimes(1);
      expect(mockFormApi.getLatestEntry).not.toHaveBeenCalled();
      expect(fg.get('pqb_no')?.value).toBe('PQB-STEP2-LATEST');
    });
  });

  describe('Form 29: Bid Document - Techno Commercial Tender Auto-Patching (Techno-Commercial Tender + Latest of Bid Document for PQB / National PQB)', () => {
    const bidDocTechnoDef = getFormDefinition('FORM_29_BID_DOC_TECHNO_COMMERCIAL')!;

    const setupBidDocTechnoComp = () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.createTableRowGroup = StepFormDialog.prototype['createTableRowGroup'];
      comp.convertPqbToProjectStep = StepFormDialog.prototype['convertPqbToProjectStep'];
      comp.unwrapStepRecord = StepFormDialog.prototype['unwrapStepRecord'];
      comp.isNationalPqbStep = StepFormDialog.prototype['isNationalPqbStep'];
      comp.isPqbBidDocStep = StepFormDialog.prototype['isPqbBidDocStep'];
      comp.isPqbOrPqbBidDocStep = StepFormDialog.prototype['isPqbOrPqbBidDocStep'];
      comp.isPqbBidDocAvailable = StepFormDialog.prototype['isPqbBidDocAvailable'];
      comp.isNationalPqbAvailable = StepFormDialog.prototype['isNationalPqbAvailable'];
      comp.extractPqbNoFromSource = StepFormDialog.prototype['extractPqbNoFromSource'];
      comp.extractPqbItemsFromSource = StepFormDialog.prototype['extractPqbItemsFromSource'];
      comp.hasPqbDataForTechnoCommercial = StepFormDialog.prototype['hasPqbDataForTechnoCommercial'];
      comp.pickLatestPqbCandidate = StepFormDialog.prototype['pickLatestPqbCandidate'];
      comp.resolveLatestPqbStepFromList = StepFormDialog.prototype['resolveLatestPqbStepFromList'];
      comp.isTechnoCommercialTenderStep = StepFormDialog.prototype['isTechnoCommercialTenderStep'];
      comp.extractTechnoCommercialDetails = StepFormDialog.prototype['extractTechnoCommercialDetails'];
      comp.hasTechnoCommercialTenderDetails = StepFormDialog.prototype['hasTechnoCommercialTenderDetails'];
      comp.getAvailableTechnoCommercialTenderStep =
        StepFormDialog.prototype['getAvailableTechnoCommercialTenderStep'];
      comp.getAvailablePqbBidDocStep = StepFormDialog.prototype['getAvailablePqbBidDocStep'];
      comp.getAvailablePqbStepForBidDocTechnoCommercial =
        StepFormDialog.prototype['getAvailablePqbStepForBidDocTechnoCommercial'];
      comp.getBidDocTechnoPqbSourceStepName =
        StepFormDialog.prototype['getBidDocTechnoPqbSourceStepName'];
      comp.getBidDocTechnoPqbFetchButtonLabel =
        StepFormDialog.prototype['getBidDocTechnoPqbFetchButtonLabel'];
      comp.getPqbSourceDisplayName = StepFormDialog.prototype['getPqbSourceDisplayName'];
      comp.fetchLatestPqbBidDocCandidate$ =
        StepFormDialog.prototype['fetchLatestPqbBidDocCandidate$'];
      comp.fetchLatestNationalPqbCandidate$ =
        StepFormDialog.prototype['fetchLatestNationalPqbCandidate$'];
      comp.fetchLatestPqbSourceFromResolvedStep$ =
        StepFormDialog.prototype['fetchLatestPqbSourceFromResolvedStep$'];
      comp.fetchSingleDefaultPqbSourceForBidDocTechnoCommercial$ =
        StepFormDialog.prototype['fetchSingleDefaultPqbSourceForBidDocTechnoCommercial$'];
      comp.fetchLatestPqbSourceForBidDocTechnoCommercial$ =
        StepFormDialog.prototype['fetchLatestPqbSourceForBidDocTechnoCommercial$'];
      comp.populateBidDocTechnoCommercialItemsTable =
        StepFormDialog.prototype['populateBidDocTechnoCommercialItemsTable'];
      comp.loadForBidDocumentTechnoCommercial =
        StepFormDialog.prototype['loadForBidDocumentTechnoCommercial'];
      comp.loadPqbBidDocItemsForBidDocTechnoCommercial =
        StepFormDialog.prototype['loadPqbBidDocItemsForBidDocTechnoCommercial'];
      comp.applySourcesToBidDocTechnoCommercial =
        StepFormDialog.prototype['applySourcesToBidDocTechnoCommercial'];
      comp.resolveLinkedStepsForBidDocTechnoCommercial =
        StepFormDialog.prototype['resolveLinkedStepsForBidDocTechnoCommercial'];

      const fg = new FormGroup({
        customer_name: new FormControl('NTPC'),
        tender_title: new FormControl(''),
        tender_no: new FormControl(''),
        tender_issue_date: new FormControl<Date | null>(null),
      });

      const tableArray = signal<FormArray<FormGroup>>(new FormArray<FormGroup>([]));
      const linkedTenderSignal = signal<ProjectStep | null>(null);
      const linkedPqbBidDocSignal = signal<ProjectStep | null>(null);
      const fetchingSignal = signal<boolean>(false);
      const resolvedDefSignal = signal<FormDefinition | undefined>(bidDocTechnoDef);

      comp.formGroup = () => fg;
      comp.tableFormArray = tableArray;
      comp.tableVersion = { update: vi.fn() };
      comp.formVersion = { update: vi.fn() };
      comp.cdr = { markForCheck: vi.fn() };
      comp.messageService = { add: vi.fn() };
      comp.projectId = () => 75;
      comp.existingSteps = () => [];
      comp.bidDocTechnoLinkedTenderStep = linkedTenderSignal;
      comp.bidDocTechnoLinkedPqbBidDocStep = linkedPqbBidDocSignal;
      comp.fetchingBidDocTechnoCommercial = fetchingSignal;
      comp.resolvedDef = resolvedDefSignal;

      return { comp, fg, tableArray, linkedTenderSignal, linkedPqbBidDocSignal, fetchingSignal };
    };

    const mockTechnoTenderStep: ProjectStep = {
      id: 301,
      project_id: 75,
      step_number: 3,
      step_name: 'Techno Commercial Tender',
      description: '',
      progress_percentage: 100,
      completed_at: null,
      form_code: 'FORM_30_TECHNO_COMMERCIAL_TENDER',
      status: 'completed',
      updated_at: '2026-04-12T10:00:00Z',
      data: {
        pqb_no: 'PQB-2026-10',
        tender_title: 'Boiler Feed Pump Assembly Tender',
        tender_no: 'TCT-NTPC-2026-055',
        tender_issue_date: '2026-04-10',
        items: [
          { description: 'Should NOT be used when PQB Bid Doc has requirements', quantity: 999 },
        ],
      },
    };

    const mockNationalPqbStep: ProjectStep = {
      id: 105,
      project_id: 75,
      step_number: 1,
      step_name: 'National Pre-Qualification Bid (PQB)',
      description: '',
      progress_percentage: 100,
      completed_at: null,
      form_code: 'FORM_01_PQB',
      status: 'completed',
      updated_at: '2026-04-01T10:00:00Z',
      data: {
        pqb_title: 'National PQB Feed Pump',
        pqb_no: 'PQB-NAT-2026-01',
        items: [
          { sr_no: 1, description: 'National PQB Pump Unit', unit: 'Nos', quantity: 2 },
          { sr_no: 2, description: 'Base Skid Frame', unit: 'Sets', quantity: 1 },
        ],
      },
    };

    const mockPqbBidDocStep: ProjectStep = {
      id: 205,
      project_id: 75,
      step_number: 2,
      step_name: 'Bid Document for PQB',
      description: '',
      progress_percentage: 100,
      completed_at: null,
      form_code: 'FORM_02_PQB_BID_DOCUMENT',
      status: 'completed',
      updated_at: '2026-04-05T10:00:00Z',
      data: {
        pqb_title: 'PQB Feed Pump',
        pqb_no: 'PQB-2026-10',
        items: [
          { sr_no: 1, description: 'Boiler Feed Pump', quantity: 3 },
          { sr_no: 2, description: 'Mechanical Seal Kit', quantity: 6 },
        ],
      },
    };

    it('should fetch Tender Title, Tender No., and Tender Issue Date from Techno Commercial Tender and ONLY Bid Document for PQB when Bid Document for PQB is the latest step', () => {
      const { comp, fg, tableArray, linkedTenderSignal, linkedPqbBidDocSignal } = setupBidDocTechnoComp();
      comp.existingSteps = () => [mockNationalPqbStep, mockPqbBidDocStep, mockTechnoTenderStep];

      const mockPqbService = {
        getLatest: vi.fn(),
      };
      const mockFormApi = {
        getLatestEntry: vi.fn().mockImplementation((def: FormDefinition) => {
          if (def.formCode === 'FORM_30_TECHNO_COMMERCIAL_TENDER') return of(mockTechnoTenderStep);
          if (def.formCode === 'FORM_02_PQB_BID_DOCUMENT') return of(mockPqbBidDocStep);
          return of(null);
        }),
      };
      comp.preQualificationBidService = mockPqbService;
      comp.formApiService = mockFormApi;

      comp.loadForBidDocumentTechnoCommercial(true);

      expect(mockFormApi.getLatestEntry).toHaveBeenCalledWith(
        expect.objectContaining({ formCode: 'FORM_30_TECHNO_COMMERCIAL_TENDER' }),
        75,
      );
      expect(mockFormApi.getLatestEntry).toHaveBeenCalledWith(
        expect.objectContaining({ formCode: 'FORM_02_PQB_BID_DOCUMENT' }),
        75,
      );
      expect(mockPqbService.getLatest).not.toHaveBeenCalled();

      expect(fg.get('tender_title')?.value).toBe('Boiler Feed Pump Assembly Tender');
      expect(fg.get('tender_no')?.value).toBe('TCT-NTPC-2026-055');
      const issueDate = fg.get('tender_issue_date')?.value as Date;
      expect(issueDate).toBeInstanceOf(Date);
      expect(issueDate.getFullYear()).toBe(2026);
      expect(issueDate.getMonth()).toBe(3); // April (0-indexed)
      expect(issueDate.getDate()).toBe(10);

      const rows = tableArray().controls;
      expect(rows.length).toBe(2);
      expect(rows[0].get('description')?.value).toBe('Boiler Feed Pump');
      expect(rows[0].get('quantity')?.value).toBe(3);
      expect(rows[1].get('description')?.value).toBe('Mechanical Seal Kit');
      expect(rows[1].get('quantity')?.value).toBe(6);

      expect(linkedTenderSignal()).toEqual(mockTechnoTenderStep);
      expect(linkedPqbBidDocSignal()).toEqual(mockPqbBidDocStep);
      expect(comp.messageService.add).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: 'success',
          summary: 'Bid Document Details Patched',
        }),
      );
    });

    it('should fetch Requirements from National Pre-Qualification Bid (PQB) when National PQB is newer than Bid Document for PQB', () => {
      const { comp, fg, tableArray, linkedPqbBidDocSignal } = setupBidDocTechnoComp();
      const newerNationalPqb: ProjectStep = {
        ...mockNationalPqbStep,
        updated_at: '2026-04-20T12:00:00Z',
        data: {
          pqb_title: 'Revised National PQB',
          pqb_no: 'PQB-NAT-REV-02',
          items: [
            { sr_no: 1, description: 'Revised High Pressure Pump', unit: 'Nos', quantity: 5 },
          ],
        },
      };
      comp.existingSteps = () => [mockTechnoTenderStep, mockPqbBidDocStep, newerNationalPqb];

      const mockPqbService = {
        getLatest: vi.fn().mockReturnValue(
          of({
            id: 105,
            project_id: 75,
            pqb_title: 'Revised National PQB',
            pqb_no: 'PQB-NAT-REV-02',
            updated_at: '2026-04-20T12:00:00Z',
            items: [{ sr_no: 1, description: 'Revised High Pressure Pump', unit: 'Nos', quantity: 5 }],
          }),
        ),
      };
      const mockFormApi = {
        getLatestEntry: vi.fn().mockImplementation((def: FormDefinition) => {
          if (def.formCode === 'FORM_30_TECHNO_COMMERCIAL_TENDER') return of(mockTechnoTenderStep);
          return of(null);
        }),
      };
      comp.preQualificationBidService = mockPqbService;
      comp.formApiService = mockFormApi;

      comp.loadForBidDocumentTechnoCommercial(true);

      expect(mockPqbService.getLatest).toHaveBeenCalledTimes(1);
      expect(mockPqbService.getLatest).toHaveBeenCalledWith(75);
      // Should NOT call FORM_02_PQB_BID_DOCUMENT because National PQB is newer in existingSteps
      expect(mockFormApi.getLatestEntry).not.toHaveBeenCalledWith(
        expect.objectContaining({ formCode: 'FORM_02_PQB_BID_DOCUMENT' }),
        75,
      );

      expect(fg.get('tender_title')?.value).toBe('Boiler Feed Pump Assembly Tender');
      const rows = tableArray().controls;
      expect(rows.length).toBe(1);
      expect(rows[0].get('description')?.value).toBe('Revised High Pressure Pump');
      expect(rows[0].get('quantity')?.value).toBe(5);
      expect(linkedPqbBidDocSignal()?.form_code).toBe('FORM_01_PQB');
      expect(comp.messageService.add).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: 'success',
          summary: 'Bid Document Details Patched',
          detail: expect.stringContaining('National Pre-Qualification Bid (PQB)'),
        }),
      );
    });

    it('should fetch Requirements from National PQB when only FORM_01_PQB exists (no Bid Document for PQB)', () => {
      const { comp, tableArray, linkedPqbBidDocSignal } = setupBidDocTechnoComp();
      comp.existingSteps = () => [mockTechnoTenderStep, mockNationalPqbStep];

      const mockPqbService = {
        getLatest: vi.fn().mockReturnValue(
          of({
            id: 105,
            project_id: 75,
            pqb_title: 'National PQB Feed Pump',
            pqb_no: 'PQB-NAT-2026-01',
            updated_at: '2026-04-01T10:00:00Z',
            items: [
              { sr_no: 1, description: 'National PQB Pump Unit', unit: 'Nos', quantity: 2 },
              { sr_no: 2, description: 'Base Skid Frame', unit: 'Sets', quantity: 1 },
            ],
          }),
        ),
      };
      const mockFormApi = {
        getLatestEntry: vi.fn().mockImplementation((def: FormDefinition) => {
          if (def.formCode === 'FORM_30_TECHNO_COMMERCIAL_TENDER') return of(mockTechnoTenderStep);
          return of(null);
        }),
      };
      comp.preQualificationBidService = mockPqbService;
      comp.formApiService = mockFormApi;

      comp.loadForBidDocumentTechnoCommercial(false);

      expect(mockPqbService.getLatest).toHaveBeenCalledWith(75);
      expect(tableArray().controls.length).toBe(2);
      expect(tableArray().controls[0].get('description')?.value).toBe('National PQB Pump Unit');
      expect(tableArray().controls[0].get('quantity')?.value).toBe(2);
      expect(linkedPqbBidDocSignal()?.form_code).toBe('FORM_01_PQB');
    });

    it('should call ONLY ONE PQB endpoint (National PQB) when existingSteps is empty and projectStepService is absent, never calling both PQB endpoints', () => {
      const { comp, tableArray, linkedPqbBidDocSignal } = setupBidDocTechnoComp();
      comp.existingSteps = () => [];

      const mockPqbService = {
        getLatest: vi.fn().mockReturnValue(
          of({
            id: 109,
            project_id: 75,
            pqb_title: 'Newer National PQB',
            pqb_no: 'PQB-NAT-NEW',
            updated_at: '2026-04-18T15:00:00Z',
            items: [{ sr_no: 1, description: 'Latest National PQB Valve', unit: 'Nos', quantity: 12 }],
          }),
        ),
      };
      const mockFormApi = {
        getLatestEntry: vi.fn().mockImplementation((def: FormDefinition) => {
          if (def.formCode === 'FORM_30_TECHNO_COMMERCIAL_TENDER') return of(mockTechnoTenderStep);
          return of(null);
        }),
      };
      comp.preQualificationBidService = mockPqbService;
      comp.formApiService = mockFormApi;

      comp.loadForBidDocumentTechnoCommercial(true);

      expect(mockFormApi.getLatestEntry).not.toHaveBeenCalledWith(
        expect.objectContaining({ formCode: 'FORM_02_PQB_BID_DOCUMENT' }),
        75,
      );
      expect(mockPqbService.getLatest).toHaveBeenCalledTimes(1);
      expect(mockPqbService.getLatest).toHaveBeenCalledWith(75);
      expect(tableArray().controls.length).toBe(1);
      expect(tableArray().controls[0].get('description')?.value).toBe('Latest National PQB Valve');
      expect(tableArray().controls[0].get('quantity')?.value).toBe(12);
      expect(linkedPqbBidDocSignal()?.form_code).toBe('FORM_01_PQB');
    });

    it('should fall back to in-memory existingSteps when backend /latest returns null', () => {
      const { comp, fg, tableArray } = setupBidDocTechnoComp();
      comp.existingSteps = () => [mockTechnoTenderStep, mockPqbBidDocStep];

      const mockFormApi = {
        getLatestEntry: vi.fn().mockReturnValue(of(null)),
      };
      comp.formApiService = mockFormApi;

      comp.loadForBidDocumentTechnoCommercial(false);

      expect(fg.get('tender_title')?.value).toBe('Boiler Feed Pump Assembly Tender');
      expect(fg.get('tender_no')?.value).toBe('TCT-NTPC-2026-055');
      expect(fg.get('tender_issue_date')?.value).toBeInstanceOf(Date);
      expect(tableArray().controls.length).toBe(2);
      expect(tableArray().controls[0].get('description')?.value).toBe('Boiler Feed Pump');
    });

    it('should fetch ONLY latest PQB source (without Techno Commercial Tender) when loadPqbBidDocItemsForBidDocTechnoCommercial is triggered from table tab', () => {
      const { comp, fg, tableArray } = setupBidDocTechnoComp();
      fg.get('tender_title')?.setValue('Custom User Title');
      comp.existingSteps = () => [mockNationalPqbStep, mockPqbBidDocStep];

      const mockFormApi = {
        getLatestEntry: vi.fn().mockImplementation((def: FormDefinition) => {
          if (def.formCode === 'FORM_02_PQB_BID_DOCUMENT') return of(mockPqbBidDocStep);
          return of(null);
        }),
      };
      const mockPqbService = {
        getLatest: vi.fn(),
      };
      comp.formApiService = mockFormApi;
      comp.preQualificationBidService = mockPqbService;

      comp.loadPqbBidDocItemsForBidDocTechnoCommercial(true);

      expect(mockFormApi.getLatestEntry).toHaveBeenCalledTimes(1);
      expect(mockFormApi.getLatestEntry).toHaveBeenCalledWith(
        expect.objectContaining({ formCode: 'FORM_02_PQB_BID_DOCUMENT' }),
        75,
      );
      expect(mockPqbService.getLatest).not.toHaveBeenCalled();
      expect(fg.get('tender_title')?.value).toBe('Custom User Title');
      expect(tableArray().controls.length).toBe(2);
      expect(tableArray().controls[0].get('description')?.value).toBe('Boiler Feed Pump');
      expect(comp.messageService.add).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: 'success',
          summary: 'Requirements Loaded from Bid Document for PQB',
        }),
      );
    });

    it('should fetch from National PQB on table-tab refresh when National PQB is latest, without modifying Form Inputs', () => {
      const { comp, fg, tableArray } = setupBidDocTechnoComp();
      fg.get('tender_title')?.setValue('Custom User Title');
      const newerNationalPqb: ProjectStep = {
        ...mockNationalPqbStep,
        updated_at: '2026-04-22T09:00:00Z',
      };
      comp.existingSteps = () => [mockPqbBidDocStep, newerNationalPqb];

      const mockPqbService = {
        getLatest: vi.fn().mockReturnValue(
          of({
            id: 105,
            project_id: 75,
            pqb_title: 'National PQB Feed Pump',
            pqb_no: 'PQB-NAT-2026-01',
            updated_at: '2026-04-22T09:00:00Z',
            items: [{ sr_no: 1, description: 'National PQB Pump Unit', unit: 'Nos', quantity: 2 }],
          }),
        ),
      };
      const mockFormApi = {
        getLatestEntry: vi.fn(),
      };
      comp.preQualificationBidService = mockPqbService;
      comp.formApiService = mockFormApi;

      comp.loadPqbBidDocItemsForBidDocTechnoCommercial(true);

      expect(mockPqbService.getLatest).toHaveBeenCalledTimes(1);
      expect(mockFormApi.getLatestEntry).not.toHaveBeenCalled();
      expect(fg.get('tender_title')?.value).toBe('Custom User Title');
      expect(tableArray().controls.length).toBe(1);
      expect(tableArray().controls[0].get('description')?.value).toBe('National PQB Pump Unit');
      expect(comp.messageService.add).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: 'success',
          summary: 'Requirements Loaded from National Pre-Qualification Bid (PQB)',
        }),
      );
    });

    it('should compute dynamic source step name and fetch button label based on latest PQB source', () => {
      const { comp, linkedPqbBidDocSignal } = setupBidDocTechnoComp();

      expect(comp.getBidDocTechnoPqbSourceStepName()).toBe(
        'latest Bid Document for PQB / National Pre-Qualification Bid (PQB)',
      );
      expect(comp.getBidDocTechnoPqbFetchButtonLabel()).toBe('Fetch from Bid Doc PQB / PQB');

      comp.existingSteps = () => [mockNationalPqbStep];
      expect(comp.getBidDocTechnoPqbSourceStepName()).toBe('National Pre-Qualification Bid (PQB)');
      expect(comp.getBidDocTechnoPqbFetchButtonLabel()).toBe('Fetch from National PQB');

      comp.existingSteps = () => [mockNationalPqbStep, mockPqbBidDocStep];
      expect(comp.getBidDocTechnoPqbSourceStepName()).toBe('Bid Document for PQB');
      expect(comp.getBidDocTechnoPqbFetchButtonLabel()).toBe('Fetch from Bid Doc PQB');

      linkedPqbBidDocSignal.set(mockNationalPqbStep);
      expect(comp.getBidDocTechnoPqbSourceStepName()).toBe('National Pre-Qualification Bid (PQB)');
      expect(comp.getBidDocTechnoPqbFetchButtonLabel()).toBe('Fetch from National PQB');
    });

    it('should query projectStepService.getSteps when existingSteps is empty and call ONLY National PQB (never Bid Document for PQB) when pipeline has only National PQB', () => {
      const { comp, tableArray, linkedPqbBidDocSignal } = setupBidDocTechnoComp();
      comp.existingSteps = () => [];

      const summaryNationalPqb: ProjectStep = {
        id: 105,
        project_id: 75,
        step_number: 1,
        step_order: 1,
        step_name: 'National Pre-Qualification Bid (PQB)',
        description: '',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_01_PQB',
        status: 'completed',
        data: null,
      };
      const mockProjectStepService = {
        getSteps: vi.fn().mockReturnValue(of([summaryNationalPqb, mockTechnoTenderStep])),
      };
      const mockPqbService = {
        getLatest: vi.fn().mockReturnValue(
          of({
            id: 105,
            project_id: 75,
            pqb_title: 'National PQB Feed Pump',
            pqb_no: 'PQB-NAT-2026-01',
            items: [{ sr_no: 1, description: 'National PQB Only Item', unit: 'Nos', quantity: 9 }],
          }),
        ),
      };
      const mockFormApi = {
        getLatestEntry: vi.fn().mockImplementation((def: FormDefinition) => {
          if (def.formCode === 'FORM_30_TECHNO_COMMERCIAL_TENDER') return of(mockTechnoTenderStep);
          return of(null);
        }),
      };
      comp.projectStepService = mockProjectStepService;
      comp.preQualificationBidService = mockPqbService;
      comp.formApiService = mockFormApi;

      comp.loadForBidDocumentTechnoCommercial(false);

      expect(mockProjectStepService.getSteps).toHaveBeenCalledWith(75);
      expect(mockPqbService.getLatest).toHaveBeenCalledTimes(1);
      expect(mockFormApi.getLatestEntry).not.toHaveBeenCalledWith(
        expect.objectContaining({ formCode: 'FORM_02_PQB_BID_DOCUMENT' }),
        75,
      );
      expect(tableArray().controls.length).toBe(1);
      expect(tableArray().controls[0].get('description')?.value).toBe('National PQB Only Item');
      expect(linkedPqbBidDocSignal()?.form_code).toBe('FORM_01_PQB');
    });

    it('should preserve existing values during auto-patch (showNotification=false) and overwrite on manual refresh (showNotification=true)', () => {
      const { comp, fg, tableArray } = setupBidDocTechnoComp();
      comp.existingSteps = () => [mockTechnoTenderStep, mockPqbBidDocStep];
      fg.get('tender_title')?.setValue('Saved Custom Tender Title');

      const mockFormApi = {
        getLatestEntry: vi.fn().mockImplementation((def: FormDefinition) => {
          if (def.formCode === 'FORM_30_TECHNO_COMMERCIAL_TENDER') return of(mockTechnoTenderStep);
          if (def.formCode === 'FORM_02_PQB_BID_DOCUMENT') return of(mockPqbBidDocStep);
          return of(null);
        }),
      };
      comp.formApiService = mockFormApi;

      // Auto-patch: keeps saved tender_title, fills missing tender_no, tender_issue_date, and items
      comp.loadForBidDocumentTechnoCommercial(false);
      expect(fg.get('tender_title')?.value).toBe('Saved Custom Tender Title');
      expect(fg.get('tender_no')?.value).toBe('TCT-NTPC-2026-055');
      expect(fg.get('tender_issue_date')?.value).toBeInstanceOf(Date);
      expect(tableArray().controls.length).toBe(2);

      // Manual refresh: overwrites tender_title too
      comp.loadForBidDocumentTechnoCommercial(true);
      expect(fg.get('tender_title')?.value).toBe('Boiler Feed Pump Assembly Tender');
    });

    it('should auto-trigger loadForBidDocumentTechnoCommercial in ADD mode and EDIT mode when required linked data is missing', () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.activeTab = { set: vi.fn() };
      comp.newRemarkInput = { set: vi.fn() };
      comp.ensureProjectMetadata = vi.fn();
      comp.projectId = () => 75;
      comp.resolvedDef = { set: vi.fn() };
      comp.loading = { set: vi.fn() };
      comp.populateForm = vi.fn();
      comp.loadForBidDocumentTechnoCommercial = vi.fn();
      comp.resolveLinkedStepsForBidDocTechnoCommercial = vi.fn();

      // ADD mode
      comp.initializeModal(null, bidDocTechnoDef);
      expect(comp.loadForBidDocumentTechnoCommercial).toHaveBeenCalledWith(false);

      // EDIT mode missing tender_issue_date
      comp.loadForBidDocumentTechnoCommercial.mockClear();
      comp.initializeModal(
        {
          id: 901,
          project_id: 75,
          step_number: 4,
          step_name: 'Bid Document - Techno Commercial Tender',
          description: '',
          status: 'in_progress',
          progress_percentage: 50,
          completed_at: null,
          form_code: 'FORM_29_BID_DOC_TECHNO_COMMERCIAL',
          data: {
            tender_title: 'Existing',
            tender_no: 'TCT-1',
            items: [{ description: 'Pump', quantity: 2 }],
          },
        },
        null,
      );
      expect(comp.loadForBidDocumentTechnoCommercial).toHaveBeenCalledWith(false);

      // EDIT mode with all fields & items already populated
      comp.loadForBidDocumentTechnoCommercial.mockClear();
      comp.initializeModal(
        {
          id: 901,
          project_id: 75,
          step_number: 4,
          step_name: 'Bid Document - Techno Commercial Tender',
          description: '',
          status: 'completed',
          progress_percentage: 100,
          completed_at: null,
          form_code: 'FORM_29_BID_DOC_TECHNO_COMMERCIAL',
          data: {
            tender_title: 'Existing',
            tender_no: 'TCT-1',
            tender_issue_date: '2026-04-10',
            items: [{ description: 'Pump', quantity: 2 }],
          },
        },
        null,
      );
      expect(comp.loadForBidDocumentTechnoCommercial).not.toHaveBeenCalled();
      expect(comp.resolveLinkedStepsForBidDocTechnoCommercial).toHaveBeenCalled();
    });

    it('should classify Techno Commercial Tender steps and exclude Bid Document Techno Commercial', () => {
      const { comp } = setupBidDocTechnoComp();

      expect(comp.isTechnoCommercialTenderStep({ form_code: 'FORM_30_TECHNO_COMMERCIAL_TENDER', step_name: 'Techno Commercial Tender' })).toBe(true);
      expect(comp.isTechnoCommercialTenderStep({ form_code: 'FORM_29_BID_DOC_TECHNO_COMMERCIAL', step_name: 'Bid Document - Techno Commercial Tender' })).toBe(false);
      expect(comp.isTechnoCommercialTenderStep({ form_code: 'FORM_02_PQB_BID_DOCUMENT', step_name: 'Bid Document for PQB' })).toBe(false);
    });

    it('should call ONLY Bid Document for PQB latest (never National PQB) when Bid Document for PQB is latest even if it returns null/empty', () => {
      const { comp, tableArray, linkedPqbBidDocSignal } = setupBidDocTechnoComp();
      const emptyPqbBidDoc: ProjectStep = {
        ...mockPqbBidDocStep,
        data: { pqb_title: 'PQB Empty', pqb_no: 'PQB-2026-10', items: [] },
      };
      comp.existingSteps = () => [mockNationalPqbStep, emptyPqbBidDoc, mockTechnoTenderStep];

      const mockPqbService = {
        getLatest: vi.fn(),
      };
      const mockFormApi = {
        getLatestEntry: vi.fn().mockImplementation((def: FormDefinition) => {
          if (def.formCode === 'FORM_30_TECHNO_COMMERCIAL_TENDER') return of(mockTechnoTenderStep);
          if (def.formCode === 'FORM_02_PQB_BID_DOCUMENT') return of(null);
          return of(null);
        }),
      };
      comp.preQualificationBidService = mockPqbService;
      comp.formApiService = mockFormApi;

      comp.loadForBidDocumentTechnoCommercial(false);

      expect(mockFormApi.getLatestEntry).toHaveBeenCalledWith(
        expect.objectContaining({ formCode: 'FORM_02_PQB_BID_DOCUMENT' }),
        75,
      );
      expect(mockPqbService.getLatest).not.toHaveBeenCalled();
      expect(tableArray().controls.length).toBe(0);
      expect(linkedPqbBidDocSignal()).toBeNull();
    });

    it('should call ONLY National PQB latest (never Bid Document for PQB) when National PQB is latest even if it returns NOT_FOUND', () => {
      const { comp, tableArray, linkedPqbBidDocSignal } = setupBidDocTechnoComp();
      const emptyNewerNationalPqb: ProjectStep = {
        ...mockNationalPqbStep,
        step_order: 3,
        updated_at: '2026-04-20T12:00:00Z',
        data: { pqb_no: 'PQB-EMPTY', items: [] },
      };
      comp.existingSteps = () => [mockPqbBidDocStep, emptyNewerNationalPqb, mockTechnoTenderStep];

      const mockPqbService = {
        getLatest: vi.fn().mockReturnValue(
          of({
            error: { code: 'NOT_FOUND', message: 'Pre-qualification bid not found.' },
            success: false,
          }),
        ),
      };
      const mockFormApi = {
        getLatestEntry: vi.fn().mockImplementation((def: FormDefinition) => {
          if (def.formCode === 'FORM_30_TECHNO_COMMERCIAL_TENDER') return of(mockTechnoTenderStep);
          return of(null);
        }),
      };
      comp.preQualificationBidService = mockPqbService;
      comp.formApiService = mockFormApi;

      comp.loadForBidDocumentTechnoCommercial(false);

      expect(mockPqbService.getLatest).toHaveBeenCalledWith(75);
      expect(mockFormApi.getLatestEntry).not.toHaveBeenCalledWith(
        expect.objectContaining({ formCode: 'FORM_02_PQB_BID_DOCUMENT' }),
        75,
      );
      expect(tableArray().controls.length).toBe(0);
      expect(linkedPqbBidDocSignal()).toBeNull();
    });

    it('should call neither PQB latest API when pipeline steps have no PQB step, and resolve linked steps in edit mode via getSteps', () => {
      const { comp, linkedTenderSignal, linkedPqbBidDocSignal } = setupBidDocTechnoComp();
      comp.existingSteps = () => [];

      const mockProjectStepService = {
        getSteps: vi.fn().mockReturnValue(of([mockTechnoTenderStep])),
      };
      const mockPqbService = {
        getLatest: vi.fn(),
      };
      const mockFormApi = {
        getLatestEntry: vi.fn().mockImplementation((def: FormDefinition) => {
          if (def.formCode === 'FORM_30_TECHNO_COMMERCIAL_TENDER') return of(mockTechnoTenderStep);
          return of(null);
        }),
      };
      comp.projectStepService = mockProjectStepService;
      comp.preQualificationBidService = mockPqbService;
      comp.formApiService = mockFormApi;

      comp.loadForBidDocumentTechnoCommercial(false);

      expect(mockFormApi.getLatestEntry).not.toHaveBeenCalledWith(
        expect.objectContaining({ formCode: 'FORM_02_PQB_BID_DOCUMENT' }),
        75,
      );
      expect(mockPqbService.getLatest).not.toHaveBeenCalled();
      expect(linkedTenderSignal()).toEqual(mockTechnoTenderStep);
      expect(linkedPqbBidDocSignal()).toBeNull();

      // Edit mode resolveLinkedStepsForBidDocTechnoCommercial via getSteps when existingSteps is empty
      linkedTenderSignal.set(null);
      linkedPqbBidDocSignal.set(null);
      mockProjectStepService.getSteps.mockReturnValue(of([mockPqbBidDocStep, mockTechnoTenderStep]));
      comp.resolveLinkedStepsForBidDocTechnoCommercial();
      expect(linkedTenderSignal()).toEqual(mockTechnoTenderStep);
      expect(linkedPqbBidDocSignal()).toEqual(mockPqbBidDocStep);
    });
  });

  describe('Form 5: NAC Auto-Patching from Previous Bid Documents & GST Calculation', () => {
    const nacDef = getFormDefinition('FORM_05_NAC')!;

    const setupNacComp = () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.createTableRowGroup = StepFormDialog.prototype['createTableRowGroup'];
      comp.unwrapStepRecord = StepFormDialog.prototype['unwrapStepRecord'];
      comp.isNationalPqbStep = StepFormDialog.prototype['isNationalPqbStep'];
      comp.isPqbBidDocStep = StepFormDialog.prototype['isPqbBidDocStep'];
      comp.extractPqbNoFromSource = StepFormDialog.prototype['extractPqbNoFromSource'];
      comp.extractPqbItemsFromSource = StepFormDialog.prototype['extractPqbItemsFromSource'];
      comp.isBidDocSteStep = StepFormDialog.prototype['isBidDocSteStep'];
      comp.isBidDocLteStep = StepFormDialog.prototype['isBidDocLteStep'];
      comp.isBidDocTechnoCommercialStep = StepFormDialog.prototype['isBidDocTechnoCommercialStep'];
      comp.isBidDocIcbStep = StepFormDialog.prototype['isBidDocIcbStep'];
      comp.isGenericBidDocumentStep = StepFormDialog.prototype['isGenericBidDocumentStep'];
      comp.isNacSourceBidDocStep = StepFormDialog.prototype['isNacSourceBidDocStep'];
      comp.resolveNacSourceFormCode = StepFormDialog.prototype['resolveNacSourceFormCode'];
      comp.hasNacSourceData = StepFormDialog.prototype['hasNacSourceData'];
      comp.pickLatestNacBidDocCandidate = StepFormDialog.prototype['pickLatestNacBidDocCandidate'];
      comp.getAvailableBidDocStepForNac = StepFormDialog.prototype['getAvailableBidDocStepForNac'];
      comp.getNacSourceStepName = StepFormDialog.prototype['getNacSourceStepName'];
      comp.getNacFetchButtonLabel = StepFormDialog.prototype['getNacFetchButtonLabel'];
      comp.populateNacAwardedMaterialsTable = StepFormDialog.prototype['populateNacAwardedMaterialsTable'];
      comp.loadForNac = StepFormDialog.prototype['loadForNac'];
      comp.fetchSingleBidDocForNac = StepFormDialog.prototype['fetchSingleBidDocForNac'];
      comp.fetchLatestBidDocFallbackForNac = StepFormDialog.prototype['fetchLatestBidDocFallbackForNac'];
      comp.applyBidDocStepToNac = StepFormDialog.prototype['applyBidDocStepToNac'];
      comp.resolveLinkedStepForNac = StepFormDialog.prototype['resolveLinkedStepForNac'];

      const fg = new FormGroup({
        nac_no: new FormControl('NAC-2026-01'),
        nac_date: new FormControl<Date | null>(null),
        nac_title: new FormControl('Award Notice'),
        gst_pct: new FormControl<number | null>(null),
      });

      const tableArray = signal<FormArray<FormGroup>>(new FormArray<FormGroup>([]));
      const linkedStepSignal = signal<ProjectStep | null>(null);
      const fetchingSignal = signal<boolean>(false);
      const resolvedDefSignal = signal<FormDefinition | undefined>(nacDef);

      comp.formGroup = () => fg;
      comp.tableFormArray = tableArray;
      comp.tableVersion = signal<number>(0);
      comp.formVersion = signal<number>(0);
      comp.cdr = { markForCheck: vi.fn() };
      comp.messageService = { add: vi.fn() };
      comp.projectId = () => 90;
      comp.existingSteps = () => [];
      comp.nacLinkedStep = linkedStepSignal;
      comp.fetchingNacData = fetchingSignal;
      comp.resolvedDef = resolvedDefSignal;

      return { comp, fg, tableArray, linkedStepSignal, fetchingSignal };
    };

    const makeBidDocStep = (
      id: number,
      formCode: string,
      stepName: string,
      updatedAt: string,
      gstPct: number,
      items: Array<Record<string, unknown>>,
    ): ProjectStep => ({
      id,
      project_id: 90,
      step_number: id,
      step_name: stepName,
      description: '',
      progress_percentage: 100,
      completed_at: null,
      form_code: formCode,
      status: 'completed',
      updated_at: updatedAt,
      data: {
        gst_pct: gstPct,
        items,
      },
    });

    it('should fetch Awarded Materials (mapping unit_price -> per_unit_price) and GST (%) from each of the 5 supported Bid Document forms', () => {
      const cases = [
        {
          code: 'FORM_34_BID_DOC_STE',
          name: 'Bid Document - Single Tender Enquiry (STE)',
          btnLabel: 'Fetch from Bid Doc STE',
          gst: 18,
          items: [{ description: 'STE Rotor', quantity: 2, unit_price: 10000, total_amount: 20000 }],
        },
        {
          code: 'FORM_31_BID_DOC_LTE',
          name: 'Bid Document - Limited Tender Enquiry (LTE)',
          btnLabel: 'Fetch from Bid Doc LTE',
          gst: 12,
          items: [{ description: 'LTE Valve', quantity: 5, unit_price: 4000, total_amount: 20000 }],
        },
        {
          code: 'FORM_29_BID_DOC_TECHNO_COMMERCIAL',
          name: 'Bid Document - Techno Commercial Tender',
          btnLabel: 'Fetch from Techno-Commercial Bid',
          gst: 18,
          items: [{ description: 'Techno Pump', quantity: 3, unit_price: 15000, total_amount: 45000 }],
        },
        {
          code: 'FORM_36_BID_DOC_ICB',
          name: 'Bid Document - International Competitive Bidding (ICB)',
          btnLabel: 'Fetch from Bid Doc ICB',
          gst: 5,
          items: [{ description: 'ICB Transformer', quantity: 1, unit_price: 100000, total_amount: 100000 }],
        },
        {
          code: 'FORM_15_BID_DOCUMENT',
          name: 'Bid Document',
          btnLabel: 'Fetch from Bid Document',
          gst: 18,
          items: [{ description: 'Standard Spares', quantity: 10, unit_price: 500, total_amount: 5000 }],
        },
      ];

      for (const c of cases) {
        const { comp, fg, tableArray } = setupNacComp();
        const bidStep = makeBidDocStep(10, c.code, c.name, '2026-04-10T10:00:00Z', c.gst, c.items);
        comp.existingSteps = () => [bidStep];

        const mockFormApi = {
          getLatestEntry: vi.fn().mockImplementation((def: FormDefinition) => {
            if (def.formCode === c.code) return of(bidStep);
            return of(null);
          }),
        };
        comp.formApiService = mockFormApi;

        expect(comp.getNacFetchButtonLabel()).toBe(c.btnLabel);
        comp.loadForNac(true);

        expect(mockFormApi.getLatestEntry).toHaveBeenCalledTimes(1);
        expect(mockFormApi.getLatestEntry).toHaveBeenCalledWith(
          expect.objectContaining({ formCode: c.code }),
          90,
        );

        expect(fg.get('gst_pct')?.value).toBe(c.gst);
        const rows = tableArray().controls;
        expect(rows.length).toBe(1);
        expect(rows[0].get('description')?.value).toBe(c.items[0]['description']);
        expect(rows[0].get('quantity')?.value).toBe(c.items[0]['quantity']);
        expect(rows[0].get('per_unit_price')?.value).toBe(c.items[0]['unit_price']);
        expect(rows[0].get('total_amount')?.value).toBe(c.items[0]['total_amount']);
      }
    });

    it('should exclude FORM_02_PQB_BID_DOCUMENT and select the latest eligible Bid Document step', () => {
      const { comp, fg, tableArray } = setupNacComp();
      const pqbBidDoc = makeBidDocStep(
        1,
        'FORM_02_PQB_BID_DOCUMENT',
        'Bid Document for PQB',
        '2026-05-01T10:00:00Z',
        18,
        [{ description: 'PQB Item', quantity: 99, unit_price: 10 }],
      );
      const olderLte = makeBidDocStep(
        2,
        'FORM_31_BID_DOC_LTE',
        'Bid Document - Limited Tender Enquiry (LTE)',
        '2026-04-01T10:00:00Z',
        12,
        [{ description: 'Older LTE Item', quantity: 2, unit_price: 500 }],
      );
      const newerTechno = makeBidDocStep(
        3,
        'FORM_29_BID_DOC_TECHNO_COMMERCIAL',
        'Bid Document - Techno Commercial Tender',
        '2026-04-15T10:00:00Z',
        18,
        [{ description: 'Newer Techno Item', quantity: 4, unit_price: 2500, total_amount: 10000 }],
      );

      comp.existingSteps = () => [pqbBidDoc, olderLte, newerTechno];

      const mockFormApi = {
        getLatestEntry: vi.fn().mockReturnValue(of(newerTechno)),
      };
      comp.formApiService = mockFormApi;

      expect(comp.isNacSourceBidDocStep(pqbBidDoc)).toBe(false);
      comp.loadForNac(false);

      expect(mockFormApi.getLatestEntry).toHaveBeenCalledTimes(1);
      expect(mockFormApi.getLatestEntry).toHaveBeenCalledWith(
        expect.objectContaining({ formCode: 'FORM_29_BID_DOC_TECHNO_COMMERCIAL' }),
        90,
      );
      expect(fg.get('gst_pct')?.value).toBe(18);
      expect(tableArray().controls[0].get('description')?.value).toBe('Newer Techno Item');
      expect(tableArray().controls[0].get('per_unit_price')?.value).toBe(2500);
      expect(tableArray().controls[0].get('total_amount')?.value).toBe(10000);
    });

    it('should probe all 7 Bid Document endpoints when existingSteps is empty and pick the latest with data', () => {
      const { comp, fg, tableArray } = setupNacComp();
      comp.existingSteps = () => [];

      const icbBidDoc = makeBidDocStep(
        36,
        'FORM_36_BID_DOC_ICB',
        'Bid Document - International Competitive Bidding (ICB)',
        '2026-04-20T12:00:00Z',
        18,
        [{ description: 'ICB Generator', quantity: 2, unit_price: 50000, total_amount: 100000 }],
      );

      const mockFormApi = {
        getLatestEntry: vi.fn().mockImplementation((def: FormDefinition) => {
          if (def.formCode === 'FORM_36_BID_DOC_ICB') return of(icbBidDoc);
          return of(null);
        }),
      };
      comp.formApiService = mockFormApi;

      comp.loadForNac(true);

      expect(mockFormApi.getLatestEntry).toHaveBeenCalledTimes(7);
      expect(fg.get('gst_pct')?.value).toBe(18);
      expect(tableArray().controls.length).toBe(1);
      expect(tableArray().controls[0].get('description')?.value).toBe('ICB Generator');
      expect(tableArray().controls[0].get('per_unit_price')?.value).toBe(50000);
    });

    it('should auto-trigger loadForNac in ADD mode and EDIT mode when items or gst_pct are missing', () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.activeTab = { set: vi.fn() };
      comp.newRemarkInput = { set: vi.fn() };
      comp.ensureProjectMetadata = vi.fn();
      comp.projectId = () => 90;
      comp.resolvedDef = { set: vi.fn() };
      comp.loading = { set: vi.fn() };
      comp.populateForm = vi.fn();
      comp.loadForNac = vi.fn();
      comp.resolveLinkedStepForNac = vi.fn();

      // ADD mode
      comp.initializeModal(null, nacDef);
      expect(comp.loadForNac).toHaveBeenCalledWith(false);

      // EDIT mode missing gst_pct
      comp.loadForNac.mockClear();
      comp.initializeModal(
        {
          id: 505,
          project_id: 90,
          step_number: 5,
          step_name: 'Notification of Award of Contract (NAC)',
          description: '',
          status: 'in_progress',
          progress_percentage: 50,
          completed_at: null,
          form_code: 'FORM_05_NAC',
          data: {
            nac_no: 'NAC-1',
            nac_title: 'Test',
            items: [{ description: 'Item', quantity: 2, per_unit_price: 100, total_amount: 200 }],
          },
        },
        null,
      );
      expect(comp.loadForNac).toHaveBeenCalledWith(false);

      // EDIT mode with both items and gst_pct present
      comp.loadForNac.mockClear();
      comp.initializeModal(
        {
          id: 505,
          project_id: 90,
          step_number: 5,
          step_name: 'Notification of Award of Contract (NAC)',
          description: '',
          status: 'completed',
          progress_percentage: 100,
          completed_at: null,
          form_code: 'FORM_05_NAC',
          data: {
            nac_no: 'NAC-1',
            nac_title: 'Test',
            gst_pct: 18,
            items: [{ description: 'Item', quantity: 2, per_unit_price: 100, total_amount: 200 }],
          },
        },
        null,
      );
      expect(comp.loadForNac).not.toHaveBeenCalled();
      expect(comp.resolveLinkedStepForNac).toHaveBeenCalled();
    });
  });

  describe('Auto-Patch Banner Visibility on Latest API Error or Null Data', () => {
    it('should keep pqbAutoPatched false and avoid dirtying form when PQB latest API returns NOT_FOUND error envelope or null', () => {
      const pqbBidDocDef = getFormDefinition('FORM_02_PQB_BID_DOCUMENT')!;
      const comp = Object.create(StepFormDialog.prototype);
      comp.projectId = signal(101);
      comp.resolvedDef = signal(pqbBidDocDef);
      comp.existingSteps = signal([]);
      comp.fetchingNationalPqb = signal(false);
      comp.pqbAutoPatched = signal(false);
      comp.formVersion = signal(0);
      comp.tableVersion = signal(0);
      comp.tableFormArray = signal(new FormArray<FormGroup>([]));
      comp.formGroup = signal(
        new FormGroup({
          pqb_title: new FormControl(''),
          pqb_no: new FormControl(''),
          total_no_corrigendum_issued: new FormControl(null),
        }),
      );
      comp.cdr = { markForCheck: vi.fn() };
      comp.messageService = { add: vi.fn() };

      // Case 1: Backend returns NOT_FOUND error envelope with success: false
      comp.preQualificationBidService = {
        getLatest: vi.fn().mockReturnValue(
          of({
            error: {
              code: 'NOT_FOUND',
              message: 'Pre-qualification bid not found.',
            },
            success: false,
          }),
        ),
      };

      comp.loadFromNationalPreQualificationBid(false);
      expect(comp.pqbAutoPatched()).toBe(false);
      expect(comp.formGroup().dirty).toBe(false);
      expect(comp.formGroup().get('total_no_corrigendum_issued')?.value).toBeNull();
      expect(comp.messageService.add).not.toHaveBeenCalled();

      // Case 2: Backend returns { data: null }
      comp.preQualificationBidService.getLatest.mockReturnValue(of({ data: null }));
      comp.loadFromNationalPreQualificationBid(false);
      expect(comp.pqbAutoPatched()).toBe(false);

      // Case 3: Backend throws HTTP error
      comp.preQualificationBidService.getLatest.mockReturnValue(throwError(() => new Error('404')));
      comp.loadFromNationalPreQualificationBid(false);
      expect(comp.pqbAutoPatched()).toBe(false);

      // Case 4: Backend returns valid PQB data -> pqbAutoPatched becomes true
      comp.preQualificationBidService.getLatest.mockReturnValue(
        of({
          id: 55,
          pqb_title: 'Substation Expansion',
          pqb_no: 'PQB-2026-55',
          items: [],
        }),
      );
      comp.loadFromNationalPreQualificationBid(false);
      expect(comp.pqbAutoPatched()).toBe(true);
      expect(comp.formGroup().get('pqb_title')?.value).toBe('Substation Expansion');
      expect(comp.formGroup().get('pqb_no')?.value).toBe('PQB-2026-55');
    });

    it('should keep linked step signals null when latest API returns error envelope or null for Techno Commercial, NAC, Bid Doc LTE, and PO', () => {
      const errorEnvelope = {
        error: { code: 'NOT_FOUND', message: 'Pre-qualification bid not found.' },
        success: false,
      };

      // Techno Commercial Tender
      const technoComp = Object.create(StepFormDialog.prototype);
      technoComp.projectId = signal(101);
      technoComp.resolvedDef = signal(getFormDefinition('FORM_30_TECHNO_COMMERCIAL_TENDER')!);
      technoComp.existingSteps = signal([]);
      technoComp.fetchingTechnoCommercialPqb = signal(false);
      technoComp.technoCommercialLinkedPqbStep = signal<ProjectStep | null>(null);
      technoComp.formGroup = signal(new FormGroup({ pqb_no: new FormControl('') }));
      technoComp.tableFormArray = signal(new FormArray<FormGroup>([]));
      technoComp.cdr = { markForCheck: vi.fn() };
      technoComp.messageService = { add: vi.fn() };
      technoComp.preQualificationBidService = { getLatest: vi.fn().mockReturnValue(of(errorEnvelope)) };

      technoComp.loadForTechnoCommercialTender(false);
      expect(technoComp.technoCommercialLinkedPqbStep()).toBeNull();

      // Bid Document LTE
      const bidDocLteComp = Object.create(StepFormDialog.prototype);
      bidDocLteComp.projectId = signal(101);
      bidDocLteComp.resolvedDef = signal(getFormDefinition('FORM_31_BID_DOC_LTE')!);
      bidDocLteComp.existingSteps = signal([]);
      bidDocLteComp.fetchingBidDocLte = signal(false);
      bidDocLteComp.bidDocLteLinkedStep = signal<ProjectStep | null>(null);
      bidDocLteComp.formGroup = signal(new FormGroup({ tender_title: new FormControl('') }));
      bidDocLteComp.cdr = { markForCheck: vi.fn() };
      bidDocLteComp.messageService = { add: vi.fn() };
      bidDocLteComp.formApiService = { getLatestEntry: vi.fn().mockReturnValue(of(null)) };

      bidDocLteComp.loadForBidDocumentLte(false);
      expect(bidDocLteComp.bidDocLteLinkedStep()).toBeNull();

      // Purchase Order
      const poComp = Object.create(StepFormDialog.prototype);
      poComp.projectId = signal(101);
      poComp.resolvedDef = signal(getFormDefinition('FORM_14_PURCHASE_ORDER')!);
      poComp.existingSteps = signal([]);
      poComp.fetchingPoData = signal(false);
      poComp.poLinkedStep = signal<ProjectStep | null>(null);
      poComp.formGroup = signal(new FormGroup({ delivery_terms: new FormControl('') }));
      poComp.tableFormArray = signal(new FormArray<FormGroup>([]));
      poComp.cdr = { markForCheck: vi.fn() };
      poComp.messageService = { add: vi.fn() };
      poComp.formApiService = { getLatestEntry: vi.fn().mockReturnValue(throwError(() => new Error('404'))) };

      poComp.loadForPurchaseOrder(false);
      expect(poComp.poLinkedStep()).toBeNull();
    });
  });

  describe('Currency Selection in Bid Document, NAC, Purchase Order, and Order Confirmation', () => {
    const targetCodes = [
      'FORM_15_BID_DOCUMENT',
      'FORM_29_BID_DOC_TECHNO_COMMERCIAL',
      'FORM_31_BID_DOC_LTE',
      'FORM_34_BID_DOC_STE',
      'FORM_36_BID_DOC_ICB',
      'FORM_05_NAC',
      'FORM_14_PURCHASE_ORDER',
      'FORM_16_ORDER_CONFIRMATION',
    ] as const;

    it('should allow selecting EUR currency, update column labels and tableCurrencySymbol, and save currency', () => {
      for (const code of targetCodes) {
        const def = getFormDefinition(code)!;
        const comp = Object.create(StepFormDialog.prototype);
        const mockFormApiService = {
          createEntry: vi.fn().mockImplementation((_d, _pId, payload) =>
            of({
              id: 201,
              project_id: 10,
              step_number: 1,
              step_name: def.name,
              data: payload,
            }),
          ),
        };

        comp.formApiService = mockFormApiService;
        comp.projectStepService = { registerStepInsertion: vi.fn() };
        comp.messageService = { add: vi.fn() };
        comp.cdr = { markForCheck: vi.fn() };
        comp.projectId = signal(10);
        comp.step = signal(null);
        comp.resolvedDef = signal(def);
        comp.existingSteps = signal([]);
        comp.selectedCurrency = signal('INR');
        comp.selectedCurrencySymbol = computed(() => (comp.selectedCurrency() === 'EUR' ? '€' : comp.selectedCurrency() === 'USD' ? '$' : '₹'));
        comp.tableCurrencySymbol = computed(() =>
          comp.hasCurrencySelection(comp.resolvedDef()) ? comp.selectedCurrencySymbol() : '₹',
        );
        comp.formGroup = signal(new FormGroup({}));
        comp.tableFormArray = signal(new FormArray<FormGroup>([]));
        comp.uploadedFiles = signal([]);
        comp.stepRemarks = signal([]);
        comp.saving = signal(false);
        comp.deleting = signal(false);
        comp.loading = signal(false);
        comp.formVersion = signal(0);
        comp.tableVersion = signal(0);
        comp.stepSaved = { emit: vi.fn() };
        comp.close = vi.fn();

        // Populate form with minimal required fields and switch to EUR
        (comp as any).populateForm(def, {
          customer_name: 'Acme Energy',
          supplier_name: 'Siemens AG',
          tender_title: 'Turbine Supply',
          tender_no: 'TND-001',
          nac_no: 'NAC-001',
          nac_title: 'Award Notice',
          po_title: 'PO-001',
          po_no: 'PO-2026-01',
          order_confirmation_no: 'OC-2026-01',
        }, []);

        expect(comp.hasCurrencySelection(def)).toBe(true);
        expect(comp.tableCurrencySymbol()).toBe('₹');

        comp.onCurrencyChange('EUR');
        expect(comp.selectedCurrency()).toBe('EUR');
        expect(comp.tableCurrencySymbol()).toBe('€');
        expect(comp.formGroup().get('currency')?.value).toBe('EUR');

        const currencyCols = def.tableConfig!.columns.filter((c) => c.type === 'currency');
        for (const col of currencyCols) {
          expect(comp.getColumnLabel(col)).toBe(`${col.label} (€)`);
        }

        comp.saveStep();
        const savedPayload = mockFormApiService.createEntry.mock.calls[0][2];
        expect(savedPayload.currency).toBe('EUR');
      }
    });

    it('should restore saved EUR currency in edit mode for NAC and Purchase Order', () => {
      const poDef = getFormDefinition('FORM_14_PURCHASE_ORDER')!;
      const comp = Object.create(StepFormDialog.prototype);
      comp.cdr = { markForCheck: vi.fn() };
      comp.resolvedDef = signal(poDef);
      comp.selectedCurrency = signal('INR');
      comp.selectedCurrencySymbol = computed(() => (comp.selectedCurrency() === 'EUR' ? '€' : '₹'));
      comp.tableCurrencySymbol = computed(() =>
        comp.hasCurrencySelection(comp.resolvedDef()) ? comp.selectedCurrencySymbol() : '₹',
      );
      comp.formGroup = signal(new FormGroup({}));
      comp.tableFormArray = signal(new FormArray<FormGroup>([]));
      comp.uploadedFiles = signal([]);
      comp.stepRemarks = signal([]);
      comp.formVersion = signal(0);
      comp.tableVersion = signal(0);

      (comp as any).populateForm(poDef, {
        customer_name: 'Acme',
        po_title: 'Import Spares',
        po_no: 'PO-99',
        currency: 'EUR',
        items: [{ sr_no: 1, description: 'Rotor', quantity: 2, unit_price: 500, total_price: 1000 }],
      }, []);

      expect(comp.selectedCurrency()).toBe('EUR');
      expect(comp.tableCurrencySymbol()).toBe('€');
      expect(comp.getColumnLabel({ key: 'unit_price', label: 'Unit Price', type: 'currency' })).toBe('Unit Price (€)');
    });

    it('should inherit EUR currency when patching NAC or Purchase Order from a EUR Bid Document', () => {
      const eurBidDoc: ProjectStep = {
        id: 50,
        project_id: 10,
        step_number: 5,
        form_code: 'FORM_36_BID_DOC_ICB',
        step_name: 'Bid Document - International Competitive Bidding (ICB)',
        description: 'ICB Bid',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        data: {
          customer_name: 'Global Power',
          tender_title: 'Gas Turbine Spares',
          currency: 'EUR',
          gst_pct: 18,
          items: [{ sr_no: 1, description: 'Nozzle', quantity: 2, unit_price: 1500, total_amount: 3000 }],
        },
      };

      const nacDef = getFormDefinition('FORM_05_NAC')!;
      const nacComp = Object.create(StepFormDialog.prototype);
      nacComp.cdr = { markForCheck: vi.fn() };
      nacComp.messageService = { add: vi.fn() };
      nacComp.step = signal(null);
      nacComp.resolvedDef = signal(nacDef);
      nacComp.nacLinkedStep = signal(null);
      nacComp.selectedCurrency = signal('INR');
      nacComp.formGroup = signal(
        new FormGroup({
          gst_pct: new FormControl(null),
          currency: new FormControl('INR'),
        }),
      );
      nacComp.tableFormArray = signal(new FormArray<FormGroup>([]));
      nacComp.formVersion = signal(0);
      nacComp.tableVersion = signal(0);

      (nacComp as any).applyBidDocStepToNac(eurBidDoc, false);
      expect(nacComp.selectedCurrency()).toBe('EUR');
      expect(nacComp.formGroup().get('currency')?.value).toBe('EUR');

      const poDef = getFormDefinition('FORM_14_PURCHASE_ORDER')!;
      const poComp = Object.create(StepFormDialog.prototype);
      poComp.cdr = { markForCheck: vi.fn() };
      poComp.messageService = { add: vi.fn() };
      poComp.step = signal(null);
      poComp.resolvedDef = signal(poDef);
      poComp.poLinkedStep = signal(null);
      poComp.selectedCurrency = signal('INR');
      poComp.formGroup = signal(
        new FormGroup({
          delivery_terms: new FormControl(''),
          gst_rate_pct: new FormControl(null),
          payment_terms: new FormControl(''),
          warranty_period: new FormControl(''),
          customer_name: new FormControl(''),
          po_title: new FormControl(''),
          currency: new FormControl('INR'),
        }),
      );
      poComp.tableFormArray = signal(new FormArray<FormGroup>([]));
      poComp.formVersion = signal(0);
      poComp.tableVersion = signal(0);

      (poComp as any).applyBidDocStepToPurchaseOrder(eurBidDoc, false);
      expect(poComp.selectedCurrency()).toBe('EUR');
      expect(poComp.formGroup().get('currency')?.value).toBe('EUR');
    });

    it('should include description column and dynamically update Confirmed Materials & Pricing table for Order Confirmation on currency and cell changes', () => {
      const ocDef = getFormDefinition('FORM_16_ORDER_CONFIRMATION')!;
      const comp = Object.create(StepFormDialog.prototype);
      comp.cdr = { markForCheck: vi.fn() };
      comp.resolvedDef = signal(ocDef);
      comp.selectedCurrency = signal('INR');
      comp.selectedCurrencySymbol = computed(() =>
        comp.selectedCurrency() === 'USD' ? '$' : comp.selectedCurrency() === 'EUR' ? '€' : '₹',
      );
      comp.tableCurrencySymbol = computed(() =>
        comp.hasCurrencySelection(comp.resolvedDef()) ? comp.selectedCurrencySymbol() : '₹',
      );
      comp.formGroup = signal(new FormGroup({}));
      comp.tableFormArray = signal(new FormArray<FormGroup>([]));
      comp.uploadedFiles = signal([]);
      comp.stepRemarks = signal([]);
      comp.formVersion = signal(0);
      comp.tableVersion = signal(0);
      comp.tableTotalSum = computed(() => {
        comp.tableVersion();
        const arr = (comp.tableFormArray()?.value || []) as Array<Record<string, unknown>>;
        return arr.reduce((sum, r) => sum + (Number(r['total_amount']) || 0), 0);
      });
      comp.tableNetAmount = computed(() => comp.tableTotalSum());
      comp.hasTableGst = computed(() => false);

      (comp as any).populateForm(
        ocDef,
        {
          supplier_name: 'Siemens AG',
          order_confirmation_no: 'OC-2026-09',
          items: [
            {
              sr_no: 1,
              description: 'High Pressure Valve',
              hsn_sac: '8481',
              quantity: 2,
              unit_price: 500,
              total_amount: 1000,
            },
          ],
        },
        [],
      );

      expect(comp.tableFormArray().length).toBe(1);
      expect(comp.tableFormArray().at(0).get('description')?.value).toBe('High Pressure Valve');
      expect(comp.tableCurrencySymbol()).toBe('₹');
      expect(comp.getColumnLabel({ key: 'unit_price', label: 'Unit Price', type: 'currency' })).toBe('Unit Price (₹)');

      comp.onCurrencyChange('USD');
      expect(comp.tableCurrencySymbol()).toBe('$');
      expect(comp.getColumnLabel({ key: 'unit_price', label: 'Unit Price', type: 'currency' })).toBe('Unit Price ($)');
      expect(comp.getColumnLabel({ key: 'total_amount', label: 'Total Amount', type: 'currency' })).toBe('Total Amount ($)');

      comp.tableFormArray().at(0).patchValue({ quantity: 4, unit_price: 750 });
      comp.onTableCellChange(0);
      expect(comp.tableFormArray().at(0).get('total_amount')?.value).toBe(3000);
      expect(comp.tableTotalSum()).toBe(3000);
    });

    it('should support currency selector and dynamic rate label / prefixes in Payment to Supplier (FORM_20_PAYMENT_TO_SUPPLIER)', () => {
      const paymentDef = getFormDefinition('FORM_20_PAYMENT_TO_SUPPLIER')!;
      const comp = Object.create(StepFormDialog.prototype);
      const mockFormApiService = {
        createEntry: vi.fn().mockImplementation((_d, _pId, payload) =>
          of({
            id: 401,
            project_id: 10,
            step_number: 15,
            step_name: paymentDef.name,
            data: payload,
          }),
        ),
      };

      comp.formApiService = mockFormApiService;
      comp.projectStepService = { registerStepInsertion: vi.fn() };
      comp.messageService = { add: vi.fn() };
      comp.cdr = { markForCheck: vi.fn() };
      comp.projectId = signal(10);
      comp.step = signal(null);
      comp.resolvedDef = signal(paymentDef);
      comp.existingSteps = signal([]);
      comp.selectedCurrency = signal('INR');
      comp.selectedCurrencySymbol = computed(() =>
        comp.selectedCurrency() === 'USD' ? '$' : comp.selectedCurrency() === 'EUR' ? '€' : '₹',
      );
      comp.formGroup = signal(new FormGroup({}));
      comp.tableFormArray = signal(new FormArray<FormGroup>([]));
      comp.uploadedFiles = signal([]);
      comp.stepRemarks = signal([]);
      comp.saving = signal(false);
      comp.deleting = signal(false);
      comp.loading = signal(false);
      comp.formVersion = signal(0);
      comp.tableVersion = signal(0);
      comp.stepSaved = { emit: vi.fn() };
      comp.close = vi.fn();

      (comp as any).populateForm(
        paymentDef,
        {
          total_contract_value: 100000,
          payment_amount: 25000,
          pending_amount: 75000,
          payment_amount_inr: 2100000,
        },
        [],
      );

      const contractField = paymentDef.fields.find((f) => f.key === 'total_contract_value')!;
      const paymentField = paymentDef.fields.find((f) => f.key === 'payment_amount')!;
      const pendingField = paymentDef.fields.find((f) => f.key === 'pending_amount')!;
      const inrField = paymentDef.fields.find((f) => f.key === 'payment_amount_inr')!;
      const rateField = paymentDef.fields.find((f) => f.key === 'eur_to_inr_rate')!;

      expect(comp.hasCurrencySelection(paymentDef)).toBe(true);
      expect(comp.isCurrencyWithSelect(contractField)).toBe(true);
      expect(comp.getCurrencyFieldPrefix(paymentField)).toBe('₹');
      expect(comp.getCurrencyFieldPrefix(pendingField)).toBe('₹');
      expect(comp.getFieldLabel(rateField)).toBe('INR to INR Rate on Payment Date');

      comp.onCurrencyChange('USD');
      expect(comp.selectedCurrencySymbol()).toBe('$');
      expect(comp.getCurrencyFieldPrefix(paymentField)).toBe('$');
      expect(comp.getCurrencyFieldPrefix(pendingField)).toBe('$');
      expect(comp.getCurrencyFieldPrefix(inrField)).toBe('₹');
      expect(comp.getFieldLabel(rateField)).toBe('USD to INR Rate on Payment Date');

      comp.onCurrencyChange('EUR');
      expect(comp.selectedCurrencySymbol()).toBe('€');
      expect(comp.getCurrencyFieldPrefix(paymentField)).toBe('€');
      expect(comp.getFieldLabel(rateField)).toBe('EUR to INR Rate on Payment Date');

      comp.saveStep();
      const savedPayload = mockFormApiService.createEntry.mock.calls[0][2];
      expect(savedPayload.currency).toBe('EUR');
    });
  });

  describe("Supplier's Packing List - Auto-Calculated Total Weight (kg)", () => {
    it("should calculate total_weight = quantity x unit_weight and aggregate tableTotalSum without saving monetary totals", () => {
      const packingDef = getFormDefinition('FORM_19_SUPPLIER_PACKING_LIST')!;
      const comp = Object.create(StepFormDialog.prototype);
      const mockFormApiService = {
        createEntry: vi.fn().mockImplementation((_d, _pId, payload) =>
          of({
            id: 301,
            project_id: 10,
            step_number: 1,
            step_name: packingDef.name,
            data: payload,
          }),
        ),
      };

      comp.formApiService = mockFormApiService;
      comp.projectStepService = { registerStepInsertion: vi.fn() };
      comp.messageService = { add: vi.fn() };
      comp.cdr = { markForCheck: vi.fn() };
      comp.projectId = signal(10);
      comp.step = signal(null);
      comp.resolvedDef = signal(packingDef);
      comp.existingSteps = signal([]);
      comp.selectedCurrency = signal('INR');
      comp.formGroup = signal(new FormGroup({}));
      comp.tableFormArray = signal(new FormArray<FormGroup>([]));
      comp.uploadedFiles = signal([]);
      comp.stepRemarks = signal([]);
      comp.saving = signal(false);
      comp.deleting = signal(false);
      comp.loading = signal(false);
      comp.formVersion = signal(0);
      comp.tableVersion = signal(0);
      comp.hasTableGst = () => false;
      comp.stepSaved = { emit: vi.fn() };
      comp.close = vi.fn();

      (comp as any).populateForm(packingDef, {
        packing_list_no: 'PL-001',
        items: [{ sr_no: 1, description: 'Steel Flange', hsn_sac: '7307', quantity: 4, unit_weight: 12.5 }],
      }, []);

      const row = comp.tableFormArray().at(0) as FormGroup;
      expect(row.get('total_weight')?.value).toBe(50);

      // Update quantity and verify recalculation
      row.get('quantity')?.setValue(6);
      comp.onTableCellChange(0);
      expect(row.get('total_weight')?.value).toBe(75);

      comp.saveStep();
      const savedPayload = mockFormApiService.createEntry.mock.calls[0][2];
      expect(savedPayload.items[0].total_weight).toBe(75);
      expect(savedPayload.total_net_amount).toBeUndefined();
      expect(savedPayload.total_gross_amount).toBeUndefined();
    });
  });

  describe('Multi-user Remarks Ownership Preservation on Save', () => {
    it('should preserve existing user_id on admin remarks when a new user edits the form and adds a remark', () => {
      const pqbDef = getFormDefinition('FORM_01_PQB')!;
      const comp = Object.create(StepFormDialog.prototype);
      const mockFormApiService = {
        updateEntry: vi.fn().mockImplementation((_d, _pId, _sId, payload) =>
          of({
            id: 55,
            project_id: 10,
            step_number: 1,
            step_name: pqbDef.name,
            remarks: payload.remarks,
            data: payload,
          }),
        ),
      };

      const existingStep: ProjectStep = {
        id: 55,
        project_id: 10,
        step_number: 1,
        step_name: pqbDef.name,
        description: pqbDef.description,
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_01_PQB',
        remarks: [
          {
            id: 101,
            project_id: 10,
            remark: 'Admin initial remark',
            user: 'Admin User',
            user_id: 1,
            created_at: '2026-09-25T10:00:00.000Z',
          },
        ],
        data: {
          pqb_title: 'Turbine Bid',
          pqb_no: 'PQB-001',
          remarks: [
            {
              id: 101,
              project_id: 10,
              remark: 'Admin initial remark',
              user: 'Admin User',
              user_id: 1,
              created_at: '2026-09-25T10:00:00.000Z',
            },
          ],
        },
      };

      // Simulate logged-in new user (after admin logout)
      localStorage.setItem(
        'material-management.auth-session',
        JSON.stringify({ user: { id: 2, name: 'New Operator' } }),
      );

      comp.formApiService = mockFormApiService;
      comp.projectStepService = { registerStepInsertion: vi.fn() };
      comp.messageService = { add: vi.fn() };
      comp.cdr = { markForCheck: vi.fn() };
      comp.projectId = signal(10);
      comp.step = signal(existingStep);
      comp.resolvedDef = signal(pqbDef);
      comp.existingSteps = signal([existingStep]);
      comp.selectedCurrency = signal('INR');
      comp.formGroup = signal(new FormGroup({}));
      comp.tableFormArray = signal(new FormArray<FormGroup>([]));
      comp.uploadedFiles = signal([]);
      comp.stepRemarks = signal([]);
      comp.newRemarkInput = signal('');
      comp.saving = signal(false);
      comp.deleting = signal(false);
      comp.loading = signal(false);
      comp.formVersion = signal(0);
      comp.tableVersion = signal(0);
      comp.hasTableGst = () => false;
      comp.stepSaved = { emit: vi.fn() };
      comp.close = vi.fn();

      try {
        (comp as any).populateForm(pqbDef, existingStep.data!, existingStep.remarks!);
        expect(comp.stepRemarks().length).toBe(1);
        expect(comp.stepRemarks()[0].user_id).toBe(1);

        comp.newRemarkInput.set('Follow-up remark by new operator');
        comp.addRemark();

        expect(comp.stepRemarks().length).toBe(2);
        expect(comp.stepRemarks()[1].user).toBe('New Operator');
        expect(comp.stepRemarks()[1].user_id).toBe(2);
        expect(comp.stepRemarks()[1].id).toBeUndefined();

        comp.saveStep();

        expect(mockFormApiService.updateEntry).toHaveBeenCalledTimes(1);
        const savedPayload = mockFormApiService.updateEntry.mock.calls[0][3];
        expect(savedPayload.remarks).toHaveLength(2);
        expect(savedPayload.remarks[0]).toEqual({
          id: 101,
          remark: 'Admin initial remark',
          user: 'Admin User',
          user_id: 1,
          created_at: '2026-09-25T10:00:00.000Z',
        });
        expect(savedPayload.remarks[1]).toEqual(
          expect.objectContaining({
            remark: 'Follow-up remark by new operator',
            user: 'New Operator',
            user_id: 2,
          }),
        );
        expect(savedPayload.remarks[1].id).toBeUndefined();
      } finally {
        localStorage.removeItem('material-management.auth-session');
      }
    });
  });

  describe('Form 37 (GTE) & Form 38 (Bid Document - GTE) Support', () => {
    it('should enable currency selection for EMD in FORM_37_GTE and populate currency control', () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.step = () => null;
      comp.resolvedDef = signal(null);
      comp.formGroup = signal(new FormGroup({}));
      comp.tableFormArray = signal(new FormArray<FormGroup>([]));
      comp.uploadedFiles = signal([]);
      comp.stepRemarks = signal([]);
      comp.selectedCurrency = signal('INR');
      comp.tableVersion = signal(0);
      comp.formVersion = signal(0);
      comp.isFormInvalid = signal(false);
      comp.cdr = { markForCheck: vi.fn() };
      comp.effectiveProjectTitle = () => '';
      comp.effectiveCustomerName = () => '';
      comp.effectiveSupplierName = () => '';

      const gteDef = getFormDefinition('FORM_37_GTE')!;
      const emdField = gteDef.fields.find((f) => f.key === 'emd')!;
      expect(comp.hasCurrencySelection(gteDef)).toBe(true);
      expect(comp.isCurrencyWithSelect(emdField)).toBe(true);

      comp.populateForm(gteDef, { emd: 2500, currency: 'USD' }, []);
      expect(comp.selectedCurrency()).toBe('USD');
      expect(comp.formGroup().get('currency')?.value).toBe('USD');
      expect(comp.formGroup().get('emd')?.value).toBe(2500);
    });

    it('should recognize FORM_38_BID_DOC_GTE for NAC and Purchase Order auto-patching', () => {
      const comp = Object.create(StepFormDialog.prototype);
      const gteBidStep: ProjectStep = {
        id: 380,
        project_id: 1,
        step_number: 2,
        step_name: 'Bid Document - Global Tender Enquiry (GTE)',
        description: '',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_38_BID_DOC_GTE',
        data: { gst_pct: 18, items: [{ sr_no: 1, description: 'Valve', quantity: 2, unit_price: 100 }] },
      };
      comp.existingSteps = () => [gteBidStep];
      comp.nacLinkedStep = () => gteBidStep;
      comp.poLinkedStep = () => gteBidStep;

      expect(comp.isNacSourceBidDocStep(gteBidStep)).toBe(true);
      expect(comp.isBidDocGteStep(gteBidStep)).toBe(true);
      expect(comp.isBidDocGteAvailable()).toBe(true);
      expect(comp.getNacFetchButtonLabel()).toBe('Fetch from Bid Doc GTE');
      expect(comp.getPoFetchButtonLabel()).toBe('Fetch from Bid Doc GTE');
    });
  });

  describe('Form 39 (Bid Document - EOI) Support', () => {
    it('should enable table currency selection for FORM_39_BID_DOC_EOI and populate form controls', () => {
      const comp = Object.create(StepFormDialog.prototype);
      comp.step = () => null;
      comp.resolvedDef = signal(null);
      comp.formGroup = signal(new FormGroup({}));
      comp.tableFormArray = signal(new FormArray<FormGroup>([]));
      comp.uploadedFiles = signal([]);
      comp.stepRemarks = signal([]);
      comp.selectedCurrency = signal('INR');
      comp.tableVersion = signal(0);
      comp.formVersion = signal(0);
      comp.isFormInvalid = signal(false);
      comp.cdr = { markForCheck: vi.fn() };
      comp.effectiveProjectTitle = () => '';
      comp.effectiveCustomerName = () => '';
      comp.effectiveSupplierName = () => '';

      const eoiBidDef = getFormDefinition('FORM_39_BID_DOC_EOI')!;
      expect(comp.hasCurrencySelection(eoiBidDef)).toBe(true);

      comp.populateForm(
        eoiBidDef,
        {
          eoi_title: 'Solar Plant EOI',
          eoi_no: 'EOI-2026-09',
          eoi_date: '2026-12-01',
          total_no_corrigendum_issued: 2,
          bid_submission_date: '2026-12-10',
          currency: 'USD',
        },
        [],
      );
      expect(comp.selectedCurrency()).toBe('USD');
      expect(comp.formGroup().get('eoi_title')?.value).toBe('Solar Plant EOI');
      expect(comp.formGroup().get('eoi_no')?.value).toBe('EOI-2026-09');
      expect(comp.formGroup().get('total_no_corrigendum_issued')?.value).toBe(2);
    });

    it('should recognize FORM_39_BID_DOC_EOI for NAC and Purchase Order auto-patching', () => {
      const comp = Object.create(StepFormDialog.prototype);
      const eoiBidStep: ProjectStep = {
        id: 390,
        project_id: 1,
        step_number: 2,
        step_name: 'Bid Document - EOI',
        description: '',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_39_BID_DOC_EOI',
        data: {
          eoi_title: 'Solar Plant EOI',
          items: [{ sr_no: 1, description: 'Inverter', hsn_sac: '8504', quantity: 2, unit_price: 500 }],
        },
      };
      comp.existingSteps = () => [eoiBidStep];
      comp.nacLinkedStep = () => eoiBidStep;
      comp.poLinkedStep = () => eoiBidStep;

      expect(comp.isNacSourceBidDocStep(eoiBidStep)).toBe(true);
      expect(comp.isBidDocEoiStep(eoiBidStep)).toBe(true);
      expect(comp.isBidDocEoiAvailable()).toBe(true);
      expect(comp.hasBidDocData(eoiBidStep)).toBe(true);
      expect(comp.getNacFetchButtonLabel()).toBe('Fetch from Bid Doc EOI');
      expect(comp.getPoFetchButtonLabel()).toBe('Fetch from Bid Doc EOI');
    });
  });

  describe('FORM_41_BID_DOC_E_TENDER auto-fetch from E-Tender and Corrigendum', () => {
    const createBidDocETenderComp = (existingSteps: ProjectStep[] = []) => {
      const comp = Object.create(StepFormDialog.prototype);
      const fg = new FormGroup({
        tender_title: new FormControl(''),
        tender_no: new FormControl(''),
        tender_issue_date: new FormControl<Date | null>(null),
        closing_date_time: new FormControl<Date | null>(null),
        opening_date_time: new FormControl<Date | null>(null),
        bid_submission_date: new FormControl<Date | null>(null),
        corrigendum_issued: new FormControl<number | null>(null),
        tender_fee: new FormControl<number | null>(null),
        emd: new FormControl<number | null>(null),
        currency: new FormControl('INR'),
      });
      comp.formGroup = signal(fg);
      comp.formVersion = signal(0);
      comp.fetchingBidDocETender = signal(false);
      comp.bidDocETenderLinkedTenderStep = signal(null);
      comp.bidDocETenderLinkedCorrigendum = signal(null);
      comp.existingSteps = signal(existingSteps);
      comp.projectId = signal(42);
      comp.resolvedDef = signal(getFormDefinition('FORM_41_BID_DOC_E_TENDER'));
      comp.messageService = { add: vi.fn() };
      comp.cdr = { markForCheck: vi.fn() };
      return { comp, fg };
    };

    it('should fetch all 8 fields from latest E-Tender when no Corrigendum exists', () => {
      const eTenderStep: ProjectStep = {
        id: 401,
        project_id: 42,
        step_number: 1,
        step_name: 'E-Tender',
        description: '',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_40_E_TENDER',
        data: {
          tender_title: 'Substation Automation E-Tender',
          tender_no: 'ET-2026-001',
          tender_issue_date: '2026-12-01',
          closing_date_time: '2026-12-20T17:00',
          opening_date_time: '2026-12-21T11:00',
          tender_fee: 5000,
          emd: 150000,
        },
      };

      const { comp, fg } = createBidDocETenderComp([eTenderStep]);
      comp.formApiService = {
        getLatestEntry: vi.fn().mockReturnValue(of(eTenderStep)),
        getLatestCorrigendum: vi.fn().mockReturnValue(of(null)),
      };

      comp.loadForBidDocumentETender(true);

      expect(fg.get('tender_title')?.value).toBe('Substation Automation E-Tender');
      expect(fg.get('tender_no')?.value).toBe('ET-2026-001');
      expect(fg.get('tender_issue_date')?.value).toBeInstanceOf(Date);
      expect(fg.get('closing_date_time')?.value).toBeInstanceOf(Date);
      expect(fg.get('opening_date_time')?.value).toBeInstanceOf(Date);
      expect(fg.get('corrigendum_issued')?.value).toBe(0);
      expect(fg.get('tender_fee')?.value).toBe(5000);
      expect(fg.get('emd')?.value).toBe(150000);
      expect(comp.bidDocETenderLinkedTenderStep()).toEqual(eTenderStep);
      expect(comp.bidDocETenderLinkedCorrigendum()).toBeNull();
      expect(comp.messageService.add).toHaveBeenCalledWith(
        expect.objectContaining({ severity: 'success' }),
      );
    });

    it('should override dates, Tender Fee, and EMD from Corrigendum and count corrigendums while preserving Tender Issue Date from E-Tender', () => {
      const eTenderStep: ProjectStep = {
        id: 401,
        project_id: 42,
        step_number: 1,
        step_name: 'E-Tender',
        description: '',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_40_E_TENDER',
        data: {
          tender_title: 'Substation Automation E-Tender',
          tender_no: 'ET-2026-001',
          tender_issue_date: '2026-12-01',
          closing_date_time: '2026-12-20T17:00',
          opening_date_time: '2026-12-21T11:00',
          tender_fee: 5000,
          emd: 150000,
        },
      };
      const corrStep1: ProjectStep = {
        id: 501,
        project_id: 42,
        step_number: 2,
        step_name: 'Corrigendum',
        description: '',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_03_CORRIGENDUM',
        data: { corrigendum_no: '1' },
      };
      const corrStep2: ProjectStep = {
        id: 502,
        project_id: 42,
        step_number: 3,
        step_name: 'Corrigendum',
        description: '',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_03_CORRIGENDUM',
        data: { corrigendum_no: '2' },
      };
      const latestCorrigendum = {
        corrigendum_no: '2',
        against_ref_no: 'ET-2026-001',
        ref_title: 'Substation Automation E-Tender (Rev)',
        issue_date: '2026-12-10',
        items: [
          {
            sr_no: 1,
            as_per_tender_doc: 'CLOSING DATE & TIME: 2026-12-20T17:00',
            as_per_corrigendum: 'CLOSING DATE & TIME: 2026-12-28T16:30',
          },
          {
            sr_no: 2,
            as_per_tender_doc: 'OPENING DATE & TIME: 2026-12-21T11:00',
            as_per_corrigendum: 'OPENING DATE & TIME: 2026-12-29T10:30',
          },
          {
            sr_no: 5,
            as_per_tender_doc: 'EMD: ₹ 1,50,000',
            as_per_corrigendum: 'EMD: ₹ 1,75,000',
          },
          {
            sr_no: 7,
            as_per_tender_doc: 'TENDER FEE: ₹ 5,000',
            as_per_corrigendum: 'TENDER FEE: ₹ 7,500',
          },
        ],
      };

      const { comp, fg } = createBidDocETenderComp([eTenderStep, corrStep1, corrStep2]);
      comp.formApiService = {
        getLatestEntry: vi.fn().mockReturnValue(of(eTenderStep)),
        getLatestCorrigendum: vi.fn().mockReturnValue(of(latestCorrigendum)),
      };

      comp.loadForBidDocumentETender(false);

      expect(fg.get('tender_title')?.value).toBe('Substation Automation E-Tender (Rev)');
      expect(fg.get('tender_no')?.value).toBe('ET-2026-001');
      expect((fg.get('tender_issue_date')?.value as Date).getDate()).toBe(1);
      expect((fg.get('closing_date_time')?.value as Date).getDate()).toBe(28);
      expect((fg.get('opening_date_time')?.value as Date).getDate()).toBe(29);
      expect(fg.get('corrigendum_issued')?.value).toBe(2);
      expect(fg.get('tender_fee')?.value).toBe(7500);
      expect(fg.get('emd')?.value).toBe(175000);
      expect(comp.bidDocETenderLinkedTenderStep()).toEqual(eTenderStep);
      expect(comp.bidDocETenderLinkedCorrigendum()).toEqual(latestCorrigendum);
    });

    it('should fall back to in-memory E-Tender step when API returns null', () => {
      const eTenderStep: ProjectStep = {
        id: 401,
        project_id: 42,
        step_number: 1,
        step_name: 'E-Tender',
        description: '',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_40_E_TENDER',
        data: {
          tender_title: 'In-Memory E-Tender',
          tender_no: 'ET-MEM-01',
          tender_issue_date: '2026-12-05',
          closing_date_time: '2026-12-22T15:00',
          opening_date_time: '2026-12-23T12:00',
          tender_fee: 2500,
          emd: 50000,
        },
      };

      const { comp, fg } = createBidDocETenderComp([eTenderStep]);
      comp.formApiService = {
        getLatestEntry: vi.fn().mockReturnValue(of(null)),
        getLatestCorrigendum: vi.fn().mockReturnValue(of(null)),
      };

      comp.loadForBidDocumentETender(false);

      expect(fg.get('tender_title')?.value).toBe('In-Memory E-Tender');
      expect(fg.get('tender_no')?.value).toBe('ET-MEM-01');
      expect(fg.get('corrigendum_issued')?.value).toBe(0);
      expect(fg.get('tender_fee')?.value).toBe(2500);
      expect(fg.get('emd')?.value).toBe(50000);
    });

    it('should warn when neither E-Tender nor Corrigendum exists', () => {
      const { comp, fg } = createBidDocETenderComp([]);
      comp.formApiService = {
        getLatestEntry: vi.fn().mockReturnValue(of(null)),
        getLatestCorrigendum: vi.fn().mockReturnValue(of(null)),
      };

      comp.loadForBidDocumentETender(true);

      expect(fg.get('tender_title')?.value).toBe('');
      expect(comp.messageService.add).toHaveBeenCalledWith(
        expect.objectContaining({ severity: 'warn', summary: 'Source Not Found' }),
      );
    });
  });

  describe('FORM_39_BID_DOC_EOI auto-fetch from EOI and Corrigendum', () => {
    const createBidDocEoiComp = (existingSteps: ProjectStep[] = []) => {
      const comp = Object.create(StepFormDialog.prototype);
      const fg = new FormGroup({
        eoi_title: new FormControl(''),
        eoi_no: new FormControl(''),
        eoi_date: new FormControl<Date | null>(null),
        total_no_corrigendum_issued: new FormControl<number | null>(null),
        eoi_closing_date_time: new FormControl<Date | null>(null),
        eoi_opening_date_time: new FormControl<Date | null>(null),
        bid_submission_date: new FormControl<Date | null>(null),
      });
      comp.formGroup = signal(fg);
      comp.formVersion = signal(0);
      comp.tableFormArray = signal(new FormArray<FormGroup>([]));
      comp.tableVersion = signal(0);
      comp.fetchingBidDocEoi = signal(false);
      comp.bidDocEoiLinkedTenderStep = signal(null);
      comp.bidDocEoiLinkedCorrigendum = signal(null);
      comp.existingSteps = signal(existingSteps);
      comp.projectId = signal(42);
      comp.resolvedDef = signal(getFormDefinition('FORM_39_BID_DOC_EOI'));
      comp.messageService = { add: vi.fn() };
      comp.cdr = { markForCheck: vi.fn() };
      return { comp, fg };
    };

    it('should fetch all 6 fields from latest EOI when no Corrigendum exists', () => {
      const eoiStep: ProjectStep = {
        id: 701,
        project_id: 42,
        step_number: 1,
        step_name: 'Expression of Interest (EOI)',
        description: '',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_07_EOI',
        data: {
          eoi_title: 'Solar Microgrid EOI',
          eoi_no: 'EOI-2026-001',
          eoi_date: '2026-12-01',
          eoi_closing_date_time: '2026-12-20T17:00',
          eoi_opening_date_time: '2026-12-21T11:00',
          items: [
            { sr_no: 1, description: 'Solar Inverter 50kW', unit: 'Nos', quantity: 4 },
            { sr_no: 2, description: 'Battery Bank 100kWh', unit: 'Sets', quantity: 2 },
          ],
        },
      };

      const { comp, fg } = createBidDocEoiComp([eoiStep]);
      comp.formApiService = {
        getLatestEntry: vi.fn().mockReturnValue(of(eoiStep)),
        getLatestCorrigendum: vi.fn().mockReturnValue(of(null)),
      };

      comp.loadForBidDocumentEoi(true);

      expect(comp.formApiService.getLatestEntry).toHaveBeenCalledTimes(1);
      expect(comp.formApiService.getLatestCorrigendum).not.toHaveBeenCalled();
      expect(fg.get('eoi_title')?.value).toBe('Solar Microgrid EOI');
      expect(fg.get('eoi_no')?.value).toBe('EOI-2026-001');
      expect(fg.get('eoi_date')?.value).toBeInstanceOf(Date);
      expect(fg.get('eoi_closing_date_time')?.value).toBeInstanceOf(Date);
      expect(fg.get('eoi_opening_date_time')?.value).toBeInstanceOf(Date);
      expect(fg.get('total_no_corrigendum_issued')?.value).toBe(0);
      expect(comp.tableFormArray().length).toBe(2);
      expect(comp.tableFormArray().at(0).get('description')?.value).toBe('Solar Inverter 50kW');
      expect(comp.tableFormArray().at(0).get('quantity')?.value).toBe(4);
      expect(comp.tableFormArray().at(1).get('description')?.value).toBe('Battery Bank 100kWh');
      expect(comp.tableFormArray().at(1).get('quantity')?.value).toBe(2);
      expect(comp.bidDocEoiLinkedTenderStep()).toEqual(eoiStep);
      expect(comp.bidDocEoiLinkedCorrigendum()).toBeNull();
      expect(comp.messageService.add).toHaveBeenCalledWith(
        expect.objectContaining({ severity: 'success' }),
      );
    });

    it('should fetch updated fields from Corrigendum and remaining fields (eoi_date, items) from EOI when both exist', () => {
      const eoiStep: ProjectStep = {
        id: 701,
        project_id: 42,
        step_number: 1,
        step_name: 'Expression of Interest (EOI)',
        description: '',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_07_EOI',
        data: {
          eoi_title: 'Solar Microgrid EOI',
          eoi_no: 'EOI-2026-001',
          eoi_date: '2026-12-01',
          eoi_closing_date_time: '2026-12-20T17:00',
          eoi_opening_date_time: '2026-12-21T11:00',
          items: [
            { sr_no: 1, description: 'Solar Inverter 50kW', unit: 'Nos', quantity: 4 },
          ],
        },
      };
      const corrStep1: ProjectStep = {
        id: 801,
        project_id: 42,
        step_number: 2,
        step_name: 'Corrigendum',
        description: '',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_03_CORRIGENDUM',
        data: { corrigendum_no: '1' },
      };
      const corrStep2: ProjectStep = {
        id: 802,
        project_id: 42,
        step_number: 3,
        step_name: 'Corrigendum',
        description: '',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_03_CORRIGENDUM',
        data: { corrigendum_no: '2' },
      };
      const latestCorrigendum = {
        corrigendum_no: '2',
        against_ref_no: 'EOI-2026-001-REV',
        ref_title: 'Solar Microgrid EOI (Rev)',
        issue_date: '2026-12-10',
        items: [
          {
            sr_no: 1,
            as_per_tender_doc: 'CLOSING DATE & TIME: 2026-12-20T17:00',
            as_per_corrigendum: 'CLOSING DATE & TIME: 2026-12-28T16:30',
          },
          {
            sr_no: 2,
            as_per_tender_doc: 'OPENING DATE & TIME: 2026-12-21T11:00',
            as_per_corrigendum: 'OPENING DATE & TIME: 2026-12-29T10:30',
          },
        ],
      };

      const { comp, fg } = createBidDocEoiComp([eoiStep, corrStep1, corrStep2]);
      comp.formApiService = {
        getLatestEntry: vi.fn().mockReturnValue(of(eoiStep)),
        getLatestCorrigendum: vi.fn().mockReturnValue(of(latestCorrigendum)),
      };

      comp.loadForBidDocumentEoi(false);

      expect(comp.formApiService.getLatestCorrigendum).toHaveBeenCalledTimes(1);
      expect(comp.formApiService.getLatestEntry).toHaveBeenCalledTimes(1);
      expect(fg.get('eoi_title')?.value).toBe('Solar Microgrid EOI (Rev)');
      expect(fg.get('eoi_no')?.value).toBe('EOI-2026-001-REV');
      expect((fg.get('eoi_date')?.value as Date).getDate()).toBe(1);
      expect((fg.get('eoi_closing_date_time')?.value as Date).getDate()).toBe(28);
      expect((fg.get('eoi_opening_date_time')?.value as Date).getDate()).toBe(29);
      expect(fg.get('total_no_corrigendum_issued')?.value).toBe(2);
      expect(comp.tableFormArray().length).toBe(1);
      expect(comp.tableFormArray().at(0).get('description')?.value).toBe('Solar Inverter 50kW');
      expect(comp.bidDocEoiLinkedTenderStep()).toEqual(eoiStep);
      expect(comp.bidDocEoiLinkedCorrigendum()).toEqual(latestCorrigendum);
    });

    it('should call only getLatestCorrigendum when existingSteps contains only Corrigendum', () => {
      const corrStep: ProjectStep = {
        id: 801,
        project_id: 42,
        step_number: 1,
        step_name: 'Corrigendum',
        description: '',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_03_CORRIGENDUM',
        data: {
          corrigendum_no: '1',
          against_ref_no: 'EOI-CORR-ONLY',
          ref_title: 'Corrigendum Only EOI',
        },
      };

      const { comp, fg } = createBidDocEoiComp([corrStep]);
      comp.formApiService = {
        getLatestEntry: vi.fn().mockReturnValue(of(null)),
        getLatestCorrigendum: vi.fn().mockReturnValue(of(corrStep.data)),
      };

      comp.loadForBidDocumentEoi(true);

      expect(comp.formApiService.getLatestCorrigendum).toHaveBeenCalledTimes(1);
      expect(comp.formApiService.getLatestEntry).not.toHaveBeenCalled();
      expect(fg.get('eoi_title')?.value).toBe('Corrigendum Only EOI');
      expect(fg.get('eoi_no')?.value).toBe('EOI-CORR-ONLY');
      expect(fg.get('total_no_corrigendum_issued')?.value).toBe(1);
      expect(comp.bidDocEoiLinkedTenderStep()).toBeNull();
      expect(comp.bidDocEoiLinkedCorrigendum()).toEqual(corrStep.data);
      expect(comp.messageService.add).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: 'success',
          detail: 'EOI details fetched from latest Corrigendum.',
        }),
      );
    });

    it('should fall back to in-memory EOI step when API returns null', () => {
      const eoiStep: ProjectStep = {
        id: 701,
        project_id: 42,
        step_number: 1,
        step_name: 'Expression of Interest (EOI)',
        description: '',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_07_EOI',
        data: {
          eoi_title: 'In-Memory EOI',
          eoi_no: 'EOI-MEM-01',
          eoi_date: '2026-12-05',
          eoi_closing_date_time: '2026-12-22T15:00',
          eoi_opening_date_time: '2026-12-23T12:00',
        },
      };

      const { comp, fg } = createBidDocEoiComp([eoiStep]);
      comp.formApiService = {
        getLatestEntry: vi.fn().mockReturnValue(of(null)),
        getLatestCorrigendum: vi.fn().mockReturnValue(of(null)),
      };

      comp.loadForBidDocumentEoi(false);

      expect(fg.get('eoi_title')?.value).toBe('In-Memory EOI');
      expect(fg.get('eoi_no')?.value).toBe('EOI-MEM-01');
      expect(fg.get('total_no_corrigendum_issued')?.value).toBe(0);
    });

    it('should warn when neither EOI nor Corrigendum exists', () => {
      const { comp, fg } = createBidDocEoiComp([]);
      comp.formApiService = {
        getLatestEntry: vi.fn().mockReturnValue(of(null)),
        getLatestCorrigendum: vi.fn().mockReturnValue(of(null)),
      };

      comp.loadForBidDocumentEoi(true);

      expect(fg.get('eoi_title')?.value).toBe('');
      expect(comp.messageService.add).toHaveBeenCalledWith(
        expect.objectContaining({ severity: 'warn', summary: 'Source Not Found' }),
      );
    });

    it('should override Offered Materials/Services & Pricing items from Corrigendum quantity_items when available', () => {
      const eoiStep: ProjectStep = {
        id: 701,
        project_id: 42,
        step_number: 1,
        step_name: 'Expression of Interest (EOI)',
        description: '',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_07_EOI',
        data: {
          eoi_title: 'Solar Microgrid EOI',
          eoi_no: 'EOI-2026-001',
          eoi_date: '2026-12-01',
          items: [
            { sr_no: 1, description: 'Solar Inverter 50kW', unit: 'Nos', quantity: 4 },
          ],
        },
      };
      const latestCorrigendum = {
        corrigendum_no: '1',
        against_ref_no: 'EOI-2026-001',
        ref_title: 'Solar Microgrid EOI',
        quantity_items: [
          { sr_no: 1, description: 'Solar Inverter 50kW', unit: 'Nos', quantity: 6, hsn_sac: '8504' },
          { sr_no: 2, description: 'Solar Mounting Structure', unit: 'Sets', quantity: 10 },
        ],
      };

      const corrStep: ProjectStep = {
        id: 801,
        project_id: 42,
        step_number: 2,
        step_name: 'Corrigendum',
        description: '',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_03_CORRIGENDUM',
        data: latestCorrigendum,
      };
      const { comp } = createBidDocEoiComp([eoiStep, corrStep]);
      comp.formApiService = {
        getLatestEntry: vi.fn().mockReturnValue(of(eoiStep)),
        getLatestCorrigendum: vi.fn().mockReturnValue(of(latestCorrigendum)),
      };

      comp.loadForBidDocumentEoi(false);

      expect(comp.formApiService.getLatestCorrigendum).toHaveBeenCalledTimes(1);
      expect(comp.formApiService.getLatestEntry).toHaveBeenCalledTimes(1);
      expect(comp.tableFormArray().length).toBe(2);
      expect(comp.tableFormArray().at(0).get('description')?.value).toBe('Solar Inverter 50kW');
      expect(comp.tableFormArray().at(0).get('quantity')?.value).toBe(6);
      expect(comp.tableFormArray().at(0).get('hsn_sac')?.value).toBe('8504');
      expect(comp.tableFormArray().at(1).get('description')?.value).toBe('Solar Mounting Structure');
      expect(comp.tableFormArray().at(1).get('quantity')?.value).toBe(10);
      expect(comp.bidDocEoiLinkedTenderStep()).toEqual(eoiStep);
      expect(comp.bidDocEoiLinkedCorrigendum()).toEqual(latestCorrigendum);
    });
  });

  describe('Quotation from Supplier (FORM_11_SUPPLIER_QUOTATION) - RFQ & Customer Query Auto-Fetch', () => {
    const supplierQuotationDef = getFormDefinition('FORM_11_SUPPLIER_QUOTATION')!;

    function createSupplierQuotationComp(existingSteps: ProjectStep[] = []) {
      const comp = Object.create(StepFormDialog.prototype);
      const tableArraySig = signal<FormArray<FormGroup>>(new FormArray<FormGroup>([]));
      const linkedSig = signal<ProjectStep | null>(null);
      const fetchingSig = signal<boolean>(false);
      const versionSig = signal<number>(0);

      comp.resolvedDef = signal<FormDefinition | null>(supplierQuotationDef);
      comp.projectId = signal<number>(42);
      comp.existingSteps = signal<ProjectStep[]>(existingSteps);
      comp.tableFormArray = tableArraySig;
      comp.tableVersion = versionSig;
      comp.supplierQuotationLinkedStep = linkedSig;
      comp.fetchingSupplierQuotationSource = fetchingSig;
      comp.messageService = { add: vi.fn() };
      comp.cdr = { markForCheck: vi.fn() };
      comp.formGroup = signal<FormGroup>(new FormGroup({}));
      comp.quotationRequestService = { getByProject: vi.fn().mockReturnValue(of([])) };
      comp.customerQueryService = { getLatest: vi.fn().mockReturnValue(of(null)) };
      return comp;
    }

    it('should fetch Sr. No., Description, and Quantity from RFQ when RFQ is filled (overriding Customer Query)', () => {
      const queryStep: ProjectStep = {
        id: 101,
        project_id: 42,
        step_number: 1,
        step_name: 'Query from Customer',
        description: '',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_08_CUSTOMER_QUERY',
        data: {
          items: [
            { sr_no: 1, description: 'Query Item A', quantity: 5 },
          ],
        },
      };
      const rfqStep: ProjectStep = {
        id: 102,
        project_id: 42,
        step_number: 2,
        step_name: 'Request for Quotation (RFQ)',
        description: '',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_09_RFQ',
        data: {
          items: [
            { sr_no: 1, description: 'RFQ Pump Assembly', quantity: 12 },
            { sr_no: 2, description: 'RFQ Valve Kit', quantity: 4 },
          ],
        },
      };

      const comp = createSupplierQuotationComp([queryStep, rfqStep]);
      comp.loadForSupplierQuotation(true);

      const rows = comp.tableFormArray();
      expect(rows.length).toBe(2);
      expect(rows.at(0).get('sr_no')?.value).toBe(1);
      expect(rows.at(0).get('description')?.value).toBe('RFQ Pump Assembly');
      expect(rows.at(0).get('quantity')?.value).toBe(12);
      expect(rows.at(0).get('hsn_sac')?.value).toBe('');
      expect(rows.at(0).get('unit_price')?.value).toBe('');
      expect(rows.at(0).get('total_amount')?.value).toBe('');
      expect(rows.at(1).get('sr_no')?.value).toBe(2);
      expect(rows.at(1).get('description')?.value).toBe('RFQ Valve Kit');
      expect(rows.at(1).get('quantity')?.value).toBe(4);
      expect(comp.supplierQuotationLinkedStep()).toEqual(rfqStep);
      expect(comp.getSupplierQuotationSourceStepName()).toBe('Request for Quotation (RFQ)');
      expect(comp.quotationRequestService.getByProject).not.toHaveBeenCalled();
    });

    it('should fall back to Query from Customer when RFQ is not filled', () => {
      const emptyRfqStep: ProjectStep = {
        id: 102,
        project_id: 42,
        step_number: 2,
        step_name: 'Request for Quotation (RFQ)',
        description: '',
        status: 'pending',
        progress_percentage: 0,
        completed_at: null,
        form_code: 'FORM_09_RFQ',
        data: {
          items: [{ sr_no: 1, description: '   ', quantity: null }],
        },
      };
      const queryStep: ProjectStep = {
        id: 101,
        project_id: 42,
        step_number: 1,
        step_name: 'Query from Customer',
        description: '',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_08_CUSTOMER_QUERY',
        data: {
          items: [
            { sr_no: 1, description: 'Customer Query Steel Pipe', quantity: 25 },
          ],
        },
      };

      const comp = createSupplierQuotationComp([queryStep, emptyRfqStep]);
      comp.loadForSupplierQuotation(true);

      const rows = comp.tableFormArray();
      expect(rows.length).toBe(1);
      expect(rows.at(0).get('sr_no')?.value).toBe(1);
      expect(rows.at(0).get('description')?.value).toBe('Customer Query Steel Pipe');
      expect(rows.at(0).get('quantity')?.value).toBe(25);
      expect(comp.supplierQuotationLinkedStep()).toEqual(queryStep);
      expect(comp.getSupplierQuotationSourceStepName()).toBe('Query from Customer');
    });

    it('should fetch from RFQ API when RFQ is not in existingSteps', () => {
      const comp = createSupplierQuotationComp([]);
      comp.quotationRequestService.getByProject.mockReturnValue(
        of([
          {
            id: 201,
            project_id: 42,
            supplier_id: 1,
            request_date: '2026-01-10',
            supplier_contacted: true,
            items: [{ sr_no: 1, description: 'API RFQ Motor', quantity: 3 }],
          },
        ]),
      );

      comp.loadForSupplierQuotation(false);

      expect(comp.quotationRequestService.getByProject).toHaveBeenCalledWith(42);
      expect(comp.customerQueryService.getLatest).not.toHaveBeenCalled();
      const rows = comp.tableFormArray();
      expect(rows.length).toBe(1);
      expect(rows.at(0).get('description')?.value).toBe('API RFQ Motor');
      expect(rows.at(0).get('quantity')?.value).toBe(3);
      expect(comp.getSupplierQuotationSourceStepName()).toBe('Request for Quotation (RFQ)');
    });

    it('should fetch from Customer Query API when RFQ API returns empty items', () => {
      const comp = createSupplierQuotationComp([]);
      comp.quotationRequestService.getByProject.mockReturnValue(of([]));
      comp.customerQueryService.getLatest.mockReturnValue(
        of({
          id: 301,
          project_id: 42,
          customer_id: 5,
          query_date: '2026-01-05',
          items: [{ sr_no: 1, description: 'API Query Cable', quantity: 100 }],
        }),
      );

      comp.loadForSupplierQuotation(false);

      expect(comp.quotationRequestService.getByProject).toHaveBeenCalledWith(42);
      expect(comp.customerQueryService.getLatest).toHaveBeenCalledWith(42);
      const rows = comp.tableFormArray();
      expect(rows.length).toBe(1);
      expect(rows.at(0).get('description')?.value).toBe('API Query Cable');
      expect(rows.at(0).get('quantity')?.value).toBe(100);
      expect(comp.getSupplierQuotationSourceStepName()).toBe('Query from Customer');
    });

    it('should auto-fetch on initializeModal in ADD mode and in EDIT mode when saved items are empty', () => {
      const comp = createSupplierQuotationComp([]);
      comp.activeTab = { set: vi.fn() };
      comp.newRemarkInput = { set: vi.fn() };
      comp.loading = { set: vi.fn() };
      comp.ensureProjectMetadata = vi.fn();
      comp.populateForm = vi.fn();
      comp.loadForSupplierQuotation = vi.fn();
      comp.resolveLinkedStepForSupplierQuotation = vi.fn();

      // ADD mode
      (comp as any).initializeModal(null, supplierQuotationDef);
      expect(comp.loadForSupplierQuotation).toHaveBeenCalledTimes(1);
      expect(comp.loadForSupplierQuotation).toHaveBeenCalledWith(false);

      // EDIT mode with empty items
      comp.loadForSupplierQuotation.mockClear();
      (comp as any).initializeModal(
        {
          id: 50,
          project_id: 42,
          step_number: 3,
          step_name: 'Quotation from Supplier',
          description: '',
          status: 'in_progress',
          progress_percentage: 50,
          completed_at: null,
          form_code: 'FORM_11_SUPPLIER_QUOTATION',
          data: { supplier_name: 'Vendor X', items: [] },
        },
        null,
      );
      expect(comp.loadForSupplierQuotation).toHaveBeenCalledTimes(1);

      // EDIT mode with existing items
      comp.loadForSupplierQuotation.mockClear();
      (comp as any).initializeModal(
        {
          id: 50,
          project_id: 42,
          step_number: 3,
          step_name: 'Quotation from Supplier',
          description: '',
          status: 'completed',
          progress_percentage: 100,
          completed_at: null,
          form_code: 'FORM_11_SUPPLIER_QUOTATION',
          data: {
            supplier_name: 'Vendor X',
            items: [{ sr_no: 1, description: 'Saved Item', quantity: 2, unit_price: 500 }],
          },
        },
        null,
      );
      expect(comp.loadForSupplierQuotation).not.toHaveBeenCalled();
      expect(comp.resolveLinkedStepForSupplierQuotation).toHaveBeenCalledTimes(1);
    });
  });

  describe('RFQ Form (FORM_09_RFQ) - Customer Query Auto-Fetch', () => {
    const rfqDef = getFormDefinition('FORM_09_RFQ')!;

    function createRfqComp(existingSteps: ProjectStep[] = []) {
      const comp = Object.create(StepFormDialog.prototype);
      const tableArraySig = signal<FormArray<FormGroup>>(new FormArray<FormGroup>([]));
      const fetchingSig = signal<boolean>(false);
      const versionSig = signal<number>(0);

      comp.resolvedDef = signal<FormDefinition | null>(rfqDef);
      comp.projectId = signal<number>(42);
      comp.existingSteps = signal<ProjectStep[]>(existingSteps);
      comp.tableFormArray = tableArraySig;
      comp.tableVersion = versionSig;
      comp.fetchingRfqSource = fetchingSig;
      comp.messageService = { add: vi.fn() };
      comp.cdr = { markForCheck: vi.fn() };
      comp.formGroup = signal<FormGroup>(new FormGroup({}));
      comp.customerQueryService = { getLatest: vi.fn().mockReturnValue(of(null)) };
      return comp;
    }

    it('should fetch Sr. No., Description, and Quantity directly from Query from Customer in existingSteps', () => {
      const queryStep: ProjectStep = {
        id: 101,
        project_id: 42,
        step_number: 1,
        step_name: 'Query from Customer',
        description: '',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        form_code: 'FORM_08_CUSTOMER_QUERY',
        data: {
          items: [
            { sr_no: 1, description: 'Pressure Gauge', quantity: 10 },
            { sr_no: 2, description: 'Control Valve', quantity: 3 },
          ],
        },
      };

      const comp = createRfqComp([queryStep]);
      comp.loadForRfq(true);

      const rows = comp.tableFormArray();
      expect(rows.length).toBe(2);
      expect(rows.at(0).get('sr_no')?.value).toBe(1);
      expect(rows.at(0).get('description')?.value).toBe('Pressure Gauge');
      expect(rows.at(0).get('quantity')?.value).toBe(10);
      expect(rows.at(1).get('sr_no')?.value).toBe(2);
      expect(rows.at(1).get('description')?.value).toBe('Control Valve');
      expect(rows.at(1).get('quantity')?.value).toBe(3);
      expect(comp.customerQueryService.getLatest).not.toHaveBeenCalled();
    });

    it('should fetch from Customer Query API when not present in existingSteps', () => {
      const comp = createRfqComp([]);
      comp.customerQueryService.getLatest.mockReturnValue(
        of({
          id: 301,
          project_id: 42,
          customer_id: 5,
          query_date: '2026-01-05',
          items: [{ sr_no: 1, description: 'Hydraulic Hose', quantity: 20 }],
        }),
      );

      comp.loadForRfq(false);

      expect(comp.customerQueryService.getLatest).toHaveBeenCalledWith(42);
      const rows = comp.tableFormArray();
      expect(rows.length).toBe(1);
      expect(rows.at(0).get('sr_no')?.value).toBe(1);
      expect(rows.at(0).get('description')?.value).toBe('Hydraulic Hose');
      expect(rows.at(0).get('quantity')?.value).toBe(20);
    });

    it('should auto-fetch on initializeModal in ADD mode and in EDIT mode when saved items are empty', () => {
      const comp = createRfqComp([]);
      comp.activeTab = { set: vi.fn() };
      comp.newRemarkInput = { set: vi.fn() };
      comp.loading = { set: vi.fn() };
      comp.ensureProjectMetadata = vi.fn();
      comp.populateForm = vi.fn();
      comp.loadForRfq = vi.fn();

      // ADD mode
      (comp as any).initializeModal(null, rfqDef);
      expect(comp.loadForRfq).toHaveBeenCalledTimes(1);
      expect(comp.loadForRfq).toHaveBeenCalledWith(false);

      // EDIT mode with empty items
      comp.loadForRfq.mockClear();
      (comp as any).initializeModal(
        {
          id: 60,
          project_id: 42,
          step_number: 2,
          step_name: 'Request for Quotation (RFQ)',
          description: '',
          status: 'in_progress',
          progress_percentage: 50,
          completed_at: null,
          form_code: 'FORM_09_RFQ',
          data: { supplier_name: 'Vendor A', items: [] },
        },
        null,
      );
      expect(comp.loadForRfq).toHaveBeenCalledTimes(1);

      // EDIT mode with existing items
      comp.loadForRfq.mockClear();
      (comp as any).initializeModal(
        {
          id: 60,
          project_id: 42,
          step_number: 2,
          step_name: 'Request for Quotation (RFQ)',
          description: '',
          status: 'completed',
          progress_percentage: 100,
          completed_at: null,
          form_code: 'FORM_09_RFQ',
          data: {
            supplier_name: 'Vendor A',
            items: [{ sr_no: 1, description: 'Existing RFQ Item', quantity: 7 }],
          },
        },
        null,
      );
      expect(comp.loadForRfq).not.toHaveBeenCalled();
    });
  });
});


