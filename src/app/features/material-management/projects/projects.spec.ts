import '@angular/compiler';
import { describe, expect, it, vi } from 'vitest';
import { FormBuilder } from '@angular/forms';
import { of, throwError } from 'rxjs';
import { Projects } from './projects';
import { Project, ProjectCreateInput, ProjectUpdateInput } from '../../../core/models/project.model';
import { signal } from '@angular/core';

describe('Projects', () => {
  const fb = new FormBuilder();

  const mockProjectService = {
    getProjects: () => of([]),
    getProjectById: (id: number) =>
      of({
        id,
        project_title: 'Demo Project',
        project_code: 'PRJ-DEMO',
        nickname: 'DEMO-NICK',
        total_margin: 15000,
        customer_id: 1,
        supplier_id: 2,
        created_at: '2026-08-27T11:00:00Z',
        updated_at: '2026-08-27T11:00:00Z',
      }),
    createProject: (p: ProjectCreateInput) => of({ id: 1, ...p } as Project),
    updateProject: (id: number, p: ProjectUpdateInput) => of({ id, ...p } as Project),
    deleteProject: (id: number) => of(undefined),
  };

  const mockCustomerService = {
    getCustomers: () => of([]),
  };

  const mockSupplierService = {
    getSuppliers: () => of([]),
  };

  const createComponent = () => {
    const comp = Object.create(Projects.prototype);
    comp.fb = fb;
    comp.projectService = mockProjectService;
    comp.customerService = mockCustomerService;
    comp.supplierService = mockSupplierService;
    comp.messageService = { add: vi.fn() };
    comp.router = { navigate: vi.fn() };
    comp.viewMode = signal('table');
    comp.dialogVisible = signal(false);
    comp.selectedProject = signal(null);
    comp.isEditMode = signal(false);
    comp.submitting = signal(false);
    comp.projects = signal([]);
    comp.masterProjects = signal([]);
    comp.searchQuery = signal('');
    comp.selectedHealthFilter = signal('all');
    comp.loading = signal(false);
    comp.error = signal(null);
    comp.updatingStatusIds = signal(new Set());

    comp.projectForm = fb.group({
      project_title: [''],
      project_code: [''],
      nickname: [''],
      customer_id: [null],
      supplier_id: [null],
      status: ['in_process'],
      total_margin: [null],
      currency: ['INR'],
      payment_terms: [''],
      lead_time_days: [null],
      notes: [''],
    });

    return comp;
  };

  it('should initialize form with project_code, nickname and total_margin', () => {
    const comp = createComponent();
    expect(comp.projectForm.get('project_code')).toBeDefined();
    expect(comp.projectForm.get('nickname')).toBeDefined();
    expect(comp.projectForm.get('total_margin')).toBeDefined();
    expect(comp.projectForm.get('nickname')?.value).toBe('');
    expect(comp.projectForm.get('total_margin')?.value).toBeNull();
  });

  it('should default viewMode to table', () => {
    const comp = createComponent();
    expect(comp.viewMode()).toBe('table');
  });

  it('should patch nickname and total_margin when opening edit dialog', () => {
    const comp = createComponent();
    comp.openEditDialog({ id: 1, project_title: 'Test', total_margin: 15000 } as unknown as Project);
    expect(comp.projectForm.get('nickname')?.value).toBe('DEMO-NICK');
    expect(comp.projectForm.get('total_margin')?.value).toBe(15000);
  });

  it('should include nickname and total_margin in create payload on submit', () => {
    const comp = createComponent();
    let capturedPayload: (ProjectCreateInput & Record<string, unknown>) | null = null;
    vi.spyOn(mockProjectService, 'createProject').mockImplementation((payload: ProjectCreateInput) => {
      capturedPayload = payload as ProjectCreateInput & Record<string, unknown>;
      return of({ id: 99, ...payload } as Project);
    });

    comp.openAddDialog();
    comp.projectForm.patchValue({
      project_title: 'New Cooling System',
      project_code: 'PRJ-COOL',
      nickname: 'COOL-SYS',
      customer_id: 1,
      supplier_id: 2,
      total_margin: 25000,
    });

    comp.onSubmit();
    expect(capturedPayload).toBeTruthy();
    expect(capturedPayload!.nickname).toBe('COOL-SYS');
    expect(capturedPayload!.total_margin).toBe(25000);
    expect(capturedPayload!['status']).toBeUndefined();
  });

  describe('Forms & Progress helpers', () => {
    it('should return appropriate icon based on form code or step name', () => {
      const comp = createComponent();
      expect((comp as any).getStepIcon({ current_step_label: 'Corrigendum' } as Project)).toBe('pi pi-file-edit');
      expect((comp as any).getStepIcon({ current_step_label: 'Cost Sheet' } as Project)).toBe('pi pi-calculator');
      expect((comp as any).getStepIcon({ current_step_label: 'Purchase Order (PO)' } as Project)).toBe('pi pi-shopping-bag');
      expect((comp as any).getStepIcon({ current_step_label: 'Bid Submission' } as Project)).toBe('pi pi-send');
      expect((comp as any).getStepIcon({ current_step_label: 'Freight Forwarder / CHA Details' } as Project)).toBe('pi pi-truck');
      expect((comp as any).getStepIcon({ current_step_label: 'Customer Query' } as Project)).toBe('pi pi-question-circle');
      expect((comp as any).getStepIcon({ current_form_code: 'FORM_01_PQB' } as Project)).toBe('pi pi-file-edit');
    });
  });

  describe('Manual project status management', () => {
    it('should default status to in_process and ignore step completion counts', () => {
      const comp = createComponent();
      const allDoneProject: Project = {
        id: 10,
        project_title: 'Dynamic Steps Project',
        customer_id: 1,
        supplier_id: 2,
        total_steps: 4,
        completed_steps_count: 4,
        progress_percentage: 100,
        status: 'in_process',
        created_at: '2026-01-01',
        updated_at: '2026-01-01',
      };
      const noStepsProject: Project = {
        id: 11,
        project_title: 'New Project',
        customer_id: 1,
        supplier_id: 2,
        total_steps: 0,
        created_at: '2026-01-01',
        updated_at: '2026-01-01',
      };

      expect((comp as any).getProjectStatus(allDoneProject)).toBe('in_process');
      expect((comp as any).getProjectStatus(noStepsProject)).toBe('in_process');
      expect((comp as any).getProjectStatus({ ...noStepsProject, status: 'completed' })).toBe('completed');
      expect((comp as any).getProjectStatus({ ...noStepsProject, status: 'closed_by_client' })).toBe('closed_by_client');
    });

    it('should return correct labels and badge classes for manual statuses', () => {
      const comp = createComponent();
      expect((comp as any).getStatusLabel('in_process')).toBe('In Process');
      expect((comp as any).getStatusLabel('completed')).toBe('Completed');
      expect((comp as any).getStatusLabel('closed_by_client')).toBe('Closed by Client');

      expect((comp as any).getStatusBadgeClass('in_process')).toBe('status-badge--in-process');
      expect((comp as any).getStatusBadgeClass('completed')).toBe('status-badge--completed');
      expect((comp as any).getStatusBadgeClass('closed_by_client')).toBe('status-badge--closed-by-client');
    });

    it('should update project status manually via onStatusChange', () => {
      const comp = createComponent();
      const proj: Project = {
        id: 5,
        project_title: 'Manual Status Project',
        customer_id: 1,
        supplier_id: 2,
        status: 'in_process',
        created_at: '2026-01-01',
        updated_at: '2026-01-01',
      };
      comp.projects.set([proj]);
      comp.masterProjects.set([proj]);

      const spy = vi.spyOn(mockProjectService, 'updateProject').mockReturnValue(
        of({ ...proj, status: 'closed_by_client' }),
      );

      comp.onStatusChange(proj, 'closed_by_client');

      expect(spy).toHaveBeenCalledWith(
        5,
        expect.objectContaining({ status: 'closed_by_client' }),
      );
      expect(comp.projects()[0].status).toBe('closed_by_client');
      expect(comp.masterProjects()[0].status).toBe('closed_by_client');
    });

    it('should revert status if updateProject fails', () => {
      const comp = createComponent();
      const proj: Project = {
        id: 6,
        project_title: 'Failing Update Project',
        customer_id: 1,
        supplier_id: 2,
        status: 'in_process',
        created_at: '2026-01-01',
        updated_at: '2026-01-01',
      };
      comp.projects.set([proj]);
      comp.masterProjects.set([proj]);

      vi.spyOn(mockProjectService, 'updateProject').mockReturnValue(
        throwError(() => new Error('Network error')),
      );

      comp.onStatusChange(proj, 'completed');

      expect(comp.projects()[0].status).toBe('in_process');
      expect(comp.masterProjects()[0].status).toBe('in_process');
    });
  });
});
