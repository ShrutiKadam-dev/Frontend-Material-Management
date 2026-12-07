import '@angular/compiler';
import { describe, expect, it } from 'vitest';
import { ProjectTimeline } from './project-timeline';
import { ProjectStep } from '../../../../core/models/project-step.model';
import { FORM_CATALOG, FORM_POPUP_CATEGORIES } from '../../../../core/constants/form-catalog';

describe('ProjectTimeline getStepDate', () => {
  // Test helper using component prototype
  const component = Object.create(ProjectTimeline.prototype);

  it('should extract date from completed_at ISO string using step date label', () => {
    const step: ProjectStep = {
      id: 1,
      project_id: 4,
      step_number: 1,
      step_name: 'Customer Requirement',
      description: 'Desc',
      status: 'completed',
      progress_percentage: 100,
      completed_at: '2026-09-22T03:46:19.783392',
      data: null,
    };
    const res = (component as any).getStepDate(step);
    expect(res).toEqual({ label: 'Query Date', date: '22-09-2026' });
  });

  it('should extract date from DD-MM-YYYY completed_at string using step date label', () => {
    const step: ProjectStep = {
      id: 1,
      project_id: 4,
      step_number: 3,
      step_name: "Supplier's Quotation",
      description: 'Desc',
      status: 'completed',
      progress_percentage: 100,
      completed_at: '16-05-2025',
      data: null,
    };
    const res = (component as any).getStepDate(step);
    expect(res).toEqual({ label: 'Quotation Date', date: '16-05-2025' });
  });

  it('should extract date from step.data when completed_at is null for in_progress step', () => {
    const step: ProjectStep = {
      id: 14,
      project_id: 10,
      step_number: 14,
      step_name: 'Customer Payment Realization',
      description: 'Desc',
      status: 'in_progress',
      progress_percentage: 50,
      completed_at: null,
      data: {
        payment_date: '10-09-2026',
        invoice_no: 'INV-001',
      },
    };
    const res = (component as any).getStepDate(step);
    expect(res).toEqual({ label: 'Payment Date', date: '10-09-2026' });
  });

  it('should extract date from step.data quotation_date when formatted as YYYY-MM-DD', () => {
    const step: ProjectStep = {
      id: 3,
      project_id: 4,
      step_number: 3,
      step_name: "Supplier's Quotation",
      description: 'Desc',
      status: 'in_progress',
      progress_percentage: 50,
      completed_at: null,
      data: {
        quotation_date: '2025-05-16',
      },
    };
    const res = (component as any).getStepDate(step);
    expect(res).toEqual({ label: 'Quotation Date', date: '16-05-2025' });
  });

  it('should return null when step has no date', () => {
    const step: ProjectStep = {
      id: 2,
      project_id: 4,
      step_number: 2,
      step_name: 'Request Quotation',
      description: 'Desc',
      status: 'pending',
      progress_percentage: 0,
      completed_at: null,
      data: null,
    };
    const res = (component as any).getStepDate(step);
    expect(res).toBeNull();
  });

  it('should extract remarks from step.remarks array and step.data.remarks', () => {
    const step: ProjectStep = {
      id: 30,
      project_id: 10,
      step_number: 2,
      step_name: 'Request Supplier Quotation',
      description: 'Send RFQ to supplier',
      status: 'completed',
      progress_percentage: 100,
      completed_at: '2026-09-24T23:06:01.142561',
      data: {
        request_date: '2026-09-23',
        remarks: ['data-remark-1'],
        supplier_contacted: true,
      },
      remarks: [
        {
          id: 39,
          project_id: 10,
          step_number: 2,
          remark: 'dsdf',
          user: 'string string',
          created_at: 'Fri, 25 Sep 2026 06:05:37 GMT',
        },
        {
          id: 40,
          project_id: 10,
          step_number: 2,
          remark: 'dfdsf',
          user: 'string string',
          created_at: 'Fri, 25 Sep 2026 06:05:37 GMT',
        },
      ],
    };

    const remarks = (component as any).getStepRemarks(step);
    expect(remarks).toHaveLength(3);
    expect(remarks[0].remark).toBe('dsdf');
    expect(remarks[0].user).toBe('string string');
    expect(remarks[2].remark).toBe('data-remark-1');

    const count = (component as any).getRemarksCount(step);
    expect(count).toBe(3);
  });

  it('should extract step data badges correctly', () => {
    const step: ProjectStep = {
      id: 30,
      project_id: 10,
      step_number: 2,
      step_name: 'Request Supplier Quotation',
      description: 'Send RFQ to supplier',
      status: 'completed',
      progress_percentage: 100,
      completed_at: '2026-09-24T23:06:01.142561',
      data: {
        request_date: '2026-09-23',
        supplier_contacted: true,
        quotation_no: 'QT-2026-001',
      },
    };

    const badges = (component as any).getStepDataBadges(step);
    expect(badges).toHaveLength(2);
    expect(badges[0]).toEqual({ icon: 'pi pi-check-circle', label: 'Supplier Contacted', type: 'rfq' });
    expect(badges[1]).toEqual({ icon: 'pi pi-tag', label: 'Quote #QT-2026-001', type: 'rfq' });

    // Date is handled by getStepDate rather than duplicated as an RFQ date badge
    const dateRes = (component as any).getStepDate(step);
    expect(dateRes).toEqual({ label: 'RFQ Date', date: '23-09-2026' });
  });

  it('should NOT treat National Pre-Qualification Bid (PQB) as a customer query step', () => {
    const step: ProjectStep = {
      id: 1,
      project_id: 4,
      step_number: 1,
      form_code: 'FORM_01_PQB',
      step_name: 'National Pre-Qualification Bid (PQB)',
      description: 'PQB description',
      status: 'completed',
      progress_percentage: 100,
      completed_at: '2026-10-28T00:00:00',
      data: {
        pqb_no: 'PQB-2026-88',
        items: [{ sr_no: 1, description: 'High Voltage Cables', quantity: 100 }],
      },
    };

    const isQuery = (component as any).isCustomerQueryStep(step);
    expect(isQuery).toBe(false);

    const badges = (component as any).getStepDataBadges(step);
    expect(badges.some((b: any) => b.label.includes('Query'))).toBe(false);
    expect(badges[0]).toEqual({
      icon: 'pi pi-file-check',
      label: 'PQB #PQB-2026-88',
      type: 'tender',
      tooltip: 'Pre-Qualification Bid No: PQB-2026-88',
    });
    expect(badges[1]).toEqual({
      icon: 'pi pi-box',
      label: 'High Voltage Cables',
      type: 'items',
      tooltip: 'High Voltage Cables',
    });
  });

  it('should extract customer query badge in standard Indigo format', () => {
    const step: ProjectStep = {
      id: 182,
      project_id: 16,
      step_number: 8,
      form_code: 'FORM_08_CUSTOMER_QUERY',
      step_name: 'Customer Query',
      description: 'Query received from customer (to ST)',
      status: 'completed',
      progress_percentage: 100,
      completed_at: '2026-10-28T17:43:21.900753+05:30',
      data: {
        query_no: 'CQ-2026-001',
        customer_name: 'Indian Oil',
      },
    };

    const badges = (component as any).getStepDataBadges(step);
    expect(badges).toHaveLength(2);
    expect(badges[0]).toEqual({
      icon: 'pi pi-hashtag',
      label: 'Query #CQ-2026-001',
      type: 'query',
      tooltip: 'Customer Query Reference: CQ-2026-001',
    });
    expect(badges[1]).toEqual({
      icon: 'pi pi-user',
      label: 'Indian Oil',
      type: 'query',
      tooltip: 'Customer: Indian Oil',
    });
  });

  it('should extract query date without duplicate Customer Query badge when flattened properties exist on step', () => {
    const step: ProjectStep = {
      id: 182,
      project_id: 16,
      step_number: 8,
      form_code: 'FORM_08_CUSTOMER_QUERY',
      step_name: 'Customer Query',
      description: 'Query received from customer (to ST)',
      status: 'completed',
      progress_percentage: 100,
      completed_at: '2026-10-28T17:43:21.900753+05:30',
      query_date: '2026-10-28',
      data: null,
    };

    const dateRes = (component as any).getStepDate(step);
    expect(dateRes).toEqual({ label: 'Query Date', date: '28-10-2026' });

    // Should not show redundant "Customer Query" badge when no specific requirements or query metadata exist
    const badges = (component as any).getStepDataBadges(step);
    expect(badges).toHaveLength(0);
  });

  it('should extract customer query date from step data query_date if not completed', () => {
    const step: ProjectStep = {
      id: 1,
      project_id: 22,
      step_number: 1,
      form_code: 'FORM_08_CUSTOMER_QUERY',
      step_name: 'Customer Query',
      description: 'Customer inquiry',
      status: 'in_progress',
      progress_percentage: 50,
      completed_at: null,
      data: {
        query_date: '2026-10-31',
      },
    };

    const res = (component as any).getStepDate(step);
    expect(res).toEqual({ label: 'Query Date', date: '31-10-2026' });
  });

  it('should show the date label instead of Completed for completed steps', () => {
    const step: ProjectStep = {
      id: 4,
      project_id: 22,
      step_number: 4,
      form_code: 'FORM_10_COST_SHEET',
      step_name: 'Cost Sheet',
      description: 'Cost estimation',
      status: 'completed',
      progress_percentage: 100,
      completed_at: '2026-10-31T00:00:00',
      data: {
        cost_sheet_date: '2026-10-31',
      },
    };

    const res = (component as any).getStepDate(step);
    expect(res).toEqual({ label: 'Cost Sheet Date', date: '31-10-2026' });
  });

  describe('navigateToStep isolation', () => {
    it('should navigate to FORM_14_PURCHASE_ORDER even when step_number is 6', () => {
      const navigatedRoutes: unknown[][] = [];
      const mockRouter = {
        navigate: (commands: unknown[]) => {
          navigatedRoutes.push(commands);
        },
      };
      const compInstance = Object.create(ProjectTimeline.prototype);
      compInstance.router = mockRouter;
      compInstance.projectIdNumber = () => 16;
      compInstance.steps = () => [];

      const poStep: ProjectStep = {
        id: 60,
        project_id: 16,
        step_number: 6,
        step_name: 'Purchase Order (PO)',
        description: 'Customer purchase order',
        status: 'in_progress',
        progress_percentage: 50,
        completed_at: null,
        data: null,
      };

      compInstance.navigateToStep(poStep);
      expect(navigatedRoutes).toEqual([['/projects', 16, 'forms', 'FORM_14_PURCHASE_ORDER']]);
    });

    it('should navigate to FORM_13_PAC_TENDER for PAC Tender step', () => {
      const navigatedRoutes: unknown[][] = [];
      const mockRouter = {
        navigate: (commands: unknown[]) => {
          navigatedRoutes.push(commands);
        },
      };
      const compInstance = Object.create(ProjectTimeline.prototype);
      compInstance.router = mockRouter;
      compInstance.projectIdNumber = () => 16;
      compInstance.steps = () => [];

      const pacStep: ProjectStep = {
        id: 130,
        project_id: 16,
        step_number: 6,
        step_name: 'PAC Tender',
        description: 'PAC Tender document',
        status: 'in_progress',
        progress_percentage: 50,
        completed_at: null,
        data: null,
      };

      compInstance.navigateToStep(pacStep);
      expect(navigatedRoutes).toEqual([['/projects', 16, 'forms', 'FORM_13_PAC_TENDER']]);
    });

    it('should navigate to FORM_19_SUPPLIER_PACKING_LIST for Supplier Packing List even when step_number is 6', () => {
      const navigatedRoutes: unknown[][] = [];
      const mockRouter = {
        navigate: (commands: unknown[]) => {
          navigatedRoutes.push(commands);
        },
      };
      const compInstance = Object.create(ProjectTimeline.prototype);
      compInstance.router = mockRouter;
      compInstance.projectIdNumber = () => 25;
      compInstance.steps = () => [];

      const packingListStep: ProjectStep = {
        id: 1105,
        project_id: 25,
        step_number: 6,
        step_order: 6,
        form_code: 'FORM_19_SUPPLIER_PACKING_LIST',
        step_name: "Supplier's Packing List",
        description: 'Inventory package list with tare/gross weights provided by the supplier',
        status: 'completed',
        progress_percentage: 100,
        completed_at: '2026-11-25T14:25:39.314780+05:30',
        data: { packing_list_date: '2026-11-02' },
      };

      compInstance.navigateToStep(packingListStep);
      expect(navigatedRoutes).toEqual([['/projects', 25, 'forms', 'FORM_19_SUPPLIER_PACKING_LIST']]);
      expect((compInstance as any).resolveStepDateLabel(packingListStep)).toBe('Packing List Date');
    });

    it('should resolve Transportation Details date label to Dispatch Date rather than PO Date', () => {
      const compInstance = Object.create(ProjectTimeline.prototype);
      const transportStep: ProjectStep = {
        id: 201,
        project_id: 25,
        step_number: 12,
        step_name: 'Transportation Details',
        description: 'Logistics transport details',
        status: 'in_progress',
        progress_percentage: 50,
        completed_at: null,
        data: null,
      };

      expect((compInstance as any).resolveStepDateLabel(transportStep)).toBe('Dispatch Date');
    });

    it('should map legacy step 8 to FORM_14_PURCHASE_ORDER when no form_code is present', () => {
      const navigatedRoutes: unknown[][] = [];
      const mockRouter = {
        navigate: (commands: unknown[]) => {
          navigatedRoutes.push(commands);
        },
      };
      const compInstance = Object.create(ProjectTimeline.prototype);
      compInstance.router = mockRouter;
      compInstance.projectIdNumber = () => 16;
      compInstance.steps = () => [];

      compInstance.navigateToStep(8);
      expect(navigatedRoutes).toEqual([['/projects', 16, 'forms', 'FORM_14_PURCHASE_ORDER']]);
    });
  });

  describe('Attach Form Popup Categorisation', () => {
    it('should have 39 catalog forms categorized under the 6 popup categories', () => {
      expect(FORM_CATALOG.length).toBe(39);
      expect(FORM_POPUP_CATEGORIES).toHaveLength(6);
    });
  });

  describe('In-Between Step Placement and Ordering', () => {
    it('should generate placement options including between Step 1 and Step 2', () => {
      const comp = Object.create(ProjectTimeline.prototype);
      const step1: ProjectStep = {
        id: 101,
        project_id: 1,
        step_number: 1,
        step_order: 1,
        step_name: 'Customer Query',
        description: '',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        data: null,
      };
      const step2: ProjectStep = {
        id: 102,
        project_id: 1,
        step_number: 2,
        step_order: 2,
        step_name: 'Purchase Order',
        description: '',
        status: 'in_progress',
        progress_percentage: 50,
        completed_at: null,
        data: null,
      };

      comp.orderedSteps = () => [step1, step2];
      const options = (comp as any).getPlacementOptions([step1, step2]);

      expect(options).toHaveLength(3);
      expect(options[0]).toEqual({
        label: 'At the end of pipeline (Step 03)',
        value: null,
      });
      expect(options[1]).toEqual({
        label: 'At the beginning (Insert as Step 01 - before Customer Query)',
        value: 1,
      });
      expect(options[2]).toEqual({
        label: 'Between Step 01 (Customer Query) and Step 02 (Purchase Order)',
        value: 2,
      });
    });

    it('should insert step in-between at position 2 and shift subsequent steps to position 3', () => {
      const comp = Object.create(ProjectTimeline.prototype);
      const step1: ProjectStep = {
        id: 101,
        project_id: 1,
        step_number: 1,
        step_order: 1,
        step_name: 'Customer Query',
        form_code: 'FORM_08_CUSTOMER_QUERY',
        description: '',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        data: null,
      };
      const step2: ProjectStep = {
        id: 102,
        project_id: 1,
        step_number: 2,
        step_order: 2,
        step_name: 'Purchase Order',
        form_code: 'FORM_14_PURCHASE_ORDER',
        description: '',
        status: 'in_progress',
        progress_percentage: 50,
        completed_at: null,
        data: null,
      };

      let currentSteps = [step1, step2];
      comp.steps = {
        update: (fn: (cur: ProjectStep[]) => ProjectStep[]) => {
          currentSteps = fn(currentSteps);
        },
      };

      const newStepInBetween: ProjectStep = {
        id: 103,
        project_id: 1,
        step_number: 2,
        step_order: 2,
        step_name: 'Quotation from Supplier',
        form_code: 'FORM_11_SUPPLIER_QUOTATION',
        description: '',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        data: null,
      };

      (comp as any).applyLocalStepUpdate(newStepInBetween, 2);

      expect(currentSteps).toHaveLength(3);
      expect(currentSteps[0].step_name).toBe('Customer Query');
      expect(currentSteps[0].step_order).toBe(1);
      expect(currentSteps[0].step_number).toBe(1);

      expect(currentSteps[1].step_name).toBe('Quotation from Supplier');
      expect(currentSteps[1].step_order).toBe(2);
      expect(currentSteps[1].step_number).toBe(2);

      expect(currentSteps[2].step_name).toBe('Purchase Order');
      expect(currentSteps[2].step_order).toBe(3);
      expect(currentSteps[2].step_number).toBe(3);
    });

    it('should insert step at the beginning (position 1) and shift all existing steps by 1', () => {
      const comp = Object.create(ProjectTimeline.prototype);
      const step1: ProjectStep = {
        id: 101,
        project_id: 1,
        step_number: 1,
        step_order: 1,
        step_name: 'Customer Query',
        form_code: 'FORM_08_CUSTOMER_QUERY',
        description: '',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        data: null,
      };

      let currentSteps = [step1];
      comp.steps = {
        update: (fn: (cur: ProjectStep[]) => ProjectStep[]) => {
          currentSteps = fn(currentSteps);
        },
      };

      const newStepAtStart: ProjectStep = {
        id: 100,
        project_id: 1,
        step_number: 1,
        step_order: 1,
        step_name: 'EOI',
        form_code: 'FORM_07_EOI',
        description: '',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        data: null,
      };

      (comp as any).applyLocalStepUpdate(newStepAtStart, 1);

      expect(currentSteps).toHaveLength(2);
      expect(currentSteps[0].step_name).toBe('EOI');
      expect(currentSteps[0].step_order).toBe(1);
      expect(currentSteps[0].step_number).toBe(1);

      expect(currentSteps[1].step_name).toBe('Customer Query');
      expect(currentSteps[1].step_order).toBe(2);
      expect(currentSteps[1].step_number).toBe(2);
    });

    it('should sort orderedSteps prioritizing step_order over backend raw step_number', () => {
      const comp = Object.create(ProjectTimeline.prototype);
      const stepA: ProjectStep = {
        id: 10,
        project_id: 1,
        step_number: 1,
        step_order: 1,
        step_name: 'Step 1',
        description: '',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        data: null,
      };
      const stepB: ProjectStep = {
        id: 11,
        project_id: 1,
        step_number: 2,
        step_order: 3, // shifted to 3
        step_name: 'Step 3',
        description: '',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        data: null,
      };
      const stepC: ProjectStep = {
        id: 12,
        project_id: 1,
        step_number: 3, // newly added step assigned number 3 by backend
        step_order: 2, // but ordered as 2 (in between)
        step_name: 'Step 2 (Inserted)',
        description: '',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        data: null,
      };

      comp.steps = () => [stepA, stepB, stepC];
      const ordered = (comp as any).getOrderedSteps([stepA, stepB, stepC]);

      expect(ordered.map((s: ProjectStep) => s.step_name)).toEqual([
        'Step 1',
        'Step 2 (Inserted)',
        'Step 3',
      ]);
    });

    it('should not remove steps without ids that share step_number when deleting a step with an id', () => {
      const comp = Object.create(ProjectTimeline.prototype);
      const stepWithId: ProjectStep = {
        id: 10,
        project_id: 1,
        step_number: 2,
        form_code: 'FORM_09_RFQ',
        step_name: 'RFQ 1',
        description: '',
        status: 'completed',
        progress_percentage: 100,
        completed_at: null,
        data: null,
      };
      const stepWithoutId: ProjectStep = {
        id: null,
        project_id: 1,
        step_number: 2,
        form_code: 'FORM_11_SUPPLIER_QUOTATION',
        step_name: 'Quotation',
        description: '',
        status: 'pending',
        progress_percentage: 0,
        completed_at: null,
        data: null,
      };

      let currentSteps = [stepWithId, stepWithoutId];
      comp.steps = {
        update: (fn: (cur: ProjectStep[]) => ProjectStep[]) => {
          currentSteps = fn(currentSteps);
        },
        set: (next: ProjectStep[]) => {
          currentSteps = next;
        },
      };
      comp.selectedStepForForm = () => stepWithId;
      comp.selectedStepForForm.set = () => {};
      comp.projectIdNumber = () => 0;

      (comp as any).onStepDeleted(10);

      expect(currentSteps).toEqual([stepWithoutId]);
    });
  });
});
