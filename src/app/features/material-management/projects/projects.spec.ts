import '@angular/compiler';
import { describe, expect, it, vi } from 'vitest';
import { HttpHeaders, HttpResponse } from '@angular/common/http';
import { FormBuilder } from '@angular/forms';
import { of, throwError } from 'rxjs';
import { Projects } from './projects';
import { Project, ProjectCreateInput, ProjectUpdateInput } from '../../../core/models/project.model';
import { computed, signal } from '@angular/core';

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
    exportProjects: () =>
      of(
        new HttpResponse({
          body: new Blob(['id,title\n1,Demo'], { type: 'text/csv' }),
          headers: new HttpHeaders({ 'Content-Disposition': 'attachment; filename="projects.csv"' }),
        }),
      ),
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
    comp.deleteDialogVisible = signal(false);
    comp.projectToDelete = signal(null);
    comp.deletingProject = signal(false);
    comp.projects = signal([]);
    comp.masterProjects = signal([]);
    comp.searchQuery = signal('');
    comp.selectedHealthFilter = signal('all');
    comp.loading = signal(false);
    comp.exporting = signal(false);
    comp.error = signal(null);
    comp.updatingStatusIds = signal(new Set());
    comp.expandedProjectItems = signal(new Set());
    comp.activeActionProject = signal(null);
    comp.openActionMenuProjectId = signal(null);
    comp.actionMenuItems = computed(() => {
      const project = comp.activeActionProject();
      if (!project) return [];
      return [
        {
          label: 'Open Pipeline Steps',
          icon: 'pi pi-arrow-right',
          command: () => comp.openDetailsDialog(project),
        },
        {
          label: 'Edit Project',
          icon: 'pi pi-pencil',
          command: () => comp.openEditDialog(project),
        },
        { separator: true },
        {
          label: 'Remove Project',
          icon: 'pi pi-trash',
          styleClass: 'project-action-delete',
          command: () => comp.deleteProject(project),
        },
      ];
    });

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

  describe('Progress helpers', () => {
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

  describe('Export projects', () => {
    it('should call projectService.exportProjects, download the file, and show success toast', () => {
      const comp = createComponent();
      const blob = new Blob(['col1,col2\n1,2'], { type: 'text/csv' });
      const response = new HttpResponse({
        body: blob,
        headers: new HttpHeaders({ 'Content-Disposition': 'attachment; filename="projects_2026.csv"' }),
      });

      const exportSpy = vi.spyOn(mockProjectService, 'exportProjects').mockReturnValue(of(response));
      const createUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-url');
      const revokeUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
      const clickSpy = vi.fn();
      const fakeAnchor = { href: '', download: '', click: clickSpy } as unknown as HTMLAnchorElement;
      const createElementSpy = vi.spyOn(document, 'createElement').mockReturnValue(fakeAnchor);
      const appendSpy = vi.spyOn(document.body, 'appendChild').mockImplementation(() => fakeAnchor);
      const removeSpy = vi.spyOn(document.body, 'removeChild').mockImplementation(() => fakeAnchor);

      try {
        comp.exportProjects();

        expect(exportSpy).toHaveBeenCalledTimes(1);
        expect(comp.exporting()).toBe(false);
        expect(createUrlSpy).toHaveBeenCalledWith(blob);
        expect(fakeAnchor.download).toBe('projects_2026.csv');
        expect(clickSpy).toHaveBeenCalledTimes(1);
        expect(revokeUrlSpy).toHaveBeenCalledWith('blob:mock-url');
        expect(comp.messageService.add).toHaveBeenCalledWith(
          expect.objectContaining({
            severity: 'success',
            summary: 'Export Complete',
          }),
        );
      } finally {
        createUrlSpy.mockRestore();
        revokeUrlSpy.mockRestore();
        createElementSpy.mockRestore();
        appendSpy.mockRestore();
        removeSpy.mockRestore();
      }
    });

    it('should fallback to mime-type extension when Content-Disposition is absent', () => {
      const comp = createComponent();
      const blob = new Blob(['xlsx-bytes'], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const response = new HttpResponse({ body: blob });

      vi.spyOn(mockProjectService, 'exportProjects').mockReturnValue(of(response));
      const createUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-xlsx');
      const revokeUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
      const fakeAnchor = { href: '', download: '', click: vi.fn() } as unknown as HTMLAnchorElement;
      const createElementSpy = vi.spyOn(document, 'createElement').mockReturnValue(fakeAnchor);
      const appendSpy = vi.spyOn(document.body, 'appendChild').mockImplementation(() => fakeAnchor);
      const removeSpy = vi.spyOn(document.body, 'removeChild').mockImplementation(() => fakeAnchor);

      try {
        comp.exportProjects();
        expect(fakeAnchor.download).toMatch(/^projects_export_\d{4}-\d{2}-\d{2}\.xlsx$/);
      } finally {
        createUrlSpy.mockRestore();
        revokeUrlSpy.mockRestore();
        createElementSpy.mockRestore();
        appendSpy.mockRestore();
        removeSpy.mockRestore();
      }
    });

    it('should show error toast and reset exporting state when export fails', () => {
      const comp = createComponent();
      vi.spyOn(mockProjectService, 'exportProjects').mockReturnValue(
        throwError(() => new Error('Export failed')),
      );

      comp.exportProjects();

      expect(comp.exporting()).toBe(false);
      expect(comp.messageService.add).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: 'error',
          summary: 'Export Failed',
        }),
      );
    });
  });

  describe('Row action menu and matched items expand', () => {
    it('should open row actions menu for selected project and populate action items', () => {
      const comp = createComponent();
      const proj: Project = {
        id: 12,
        project_title: 'Action Menu Project',
        customer_id: 1,
        supplier_id: 2,
        created_at: '2026-01-01',
        updated_at: '2026-01-01',
      };
      const fakeMenu = {
        visible: false,
        toggle: vi.fn(),
        show: vi.fn(),
        hide: vi.fn(),
      };
      const event = {
        stopPropagation: vi.fn(),
        currentTarget: document.createElement('button'),
      } as unknown as Event;

      comp.openRowActionsMenu(event, proj, fakeMenu);

      expect(event.stopPropagation).toHaveBeenCalled();
      expect(comp.activeActionProject()).toEqual(proj);
      expect(comp.openActionMenuProjectId()).toBe(12);
      expect(fakeMenu.toggle).toHaveBeenCalledWith(event);
      expect(comp.actionMenuItems().map((item: { label?: string }) => item.label).filter(Boolean)).toEqual([
        'Open Pipeline Steps',
        'Edit Project',
        'Remove Project',
      ]);
    });

    it('should close row actions menu when clicked again on the same open project', () => {
      const comp = createComponent();
      const proj: Project = {
        id: 14,
        project_title: 'Toggle Close Project',
        customer_id: 1,
        supplier_id: 2,
        created_at: '2026-01-01',
        updated_at: '2026-01-01',
      };
      comp.activeActionProject.set(proj);
      comp.openActionMenuProjectId.set(14);
      const fakeMenu = {
        visible: true,
        toggle: vi.fn(),
        show: vi.fn(),
        hide: vi.fn(),
      };
      const event = {
        stopPropagation: vi.fn(),
        currentTarget: document.createElement('button'),
      } as unknown as Event;

      comp.openRowActionsMenu(event, proj, fakeMenu);

      expect(fakeMenu.hide).toHaveBeenCalled();
      expect(comp.openActionMenuProjectId()).toBeNull();
    });

    it('should toggle matched items expansion state', () => {
      const comp = createComponent();
      expect(comp.isItemsExpanded(7)).toBe(false);

      comp.toggleItemsExpand(7);
      expect(comp.isItemsExpanded(7)).toBe(true);

      comp.toggleItemsExpand(7);
      expect(comp.isItemsExpanded(7)).toBe(false);
    });
  });

  describe('Delete confirmation dialog', () => {
    it('should open delete confirmation dialog without calling deleteProject immediately', () => {
      const comp = createComponent();
      const proj: Project = {
        id: 21,
        project_title: 'Boiler Assembly',
        customer_id: 1,
        supplier_id: 2,
        created_at: '2026-01-01',
        updated_at: '2026-01-01',
      };
      const deleteSpy = vi.spyOn(mockProjectService, 'deleteProject');

      comp.deleteProject(proj);

      expect(comp.deleteDialogVisible()).toBe(true);
      expect(comp.projectToDelete()).toEqual(proj);
      expect(deleteSpy).not.toHaveBeenCalled();
    });

    it('should close dialog and clear projectToDelete when cancelled', () => {
      const comp = createComponent();
      const proj: Project = {
        id: 22,
        project_title: 'Cancel Delete Project',
        customer_id: 1,
        supplier_id: 2,
        created_at: '2026-01-01',
        updated_at: '2026-01-01',
      };
      comp.deleteProject(proj);

      comp.cancelDeleteProject();

      expect(comp.deleteDialogVisible()).toBe(false);
      expect(comp.projectToDelete()).toBeNull();
    });

    it('should delete project, close dialog, and reload projects on confirm', () => {
      const comp = createComponent();
      const proj: Project = {
        id: 23,
        project_title: 'Confirm Delete Project',
        customer_id: 1,
        supplier_id: 2,
        created_at: '2026-01-01',
        updated_at: '2026-01-01',
      };
      const deleteSpy = vi.spyOn(mockProjectService, 'deleteProject').mockReturnValue(of(undefined));
      const loadSpy = vi.spyOn(comp, 'loadProjects').mockImplementation(() => {});

      comp.deleteProject(proj);
      comp.confirmDeleteProject();

      expect(deleteSpy).toHaveBeenCalledWith(23);
      expect(comp.deletingProject()).toBe(false);
      expect(comp.deleteDialogVisible()).toBe(false);
      expect(comp.projectToDelete()).toBeNull();
      expect(loadSpy).toHaveBeenCalledTimes(1);
      expect(comp.messageService.add).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: 'success',
          summary: 'Project Removed',
        }),
      );
    });

    it('should show error toast and keep dialog state resettable when delete fails', () => {
      const comp = createComponent();
      const proj: Project = {
        id: 24,
        project_title: 'Failing Delete Project',
        customer_id: 1,
        supplier_id: 2,
        created_at: '2026-01-01',
        updated_at: '2026-01-01',
      };
      vi.spyOn(mockProjectService, 'deleteProject').mockReturnValue(
        throwError(() => new Error('Delete failed')),
      );

      comp.deleteProject(proj);
      comp.confirmDeleteProject();

      expect(comp.deletingProject()).toBe(false);
      expect(comp.deleteDialogVisible()).toBe(true);
      expect(comp.messageService.add).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: 'error',
          summary: 'Remove Failed',
        }),
      );
    });
  });
});
