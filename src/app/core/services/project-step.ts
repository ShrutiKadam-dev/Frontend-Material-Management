import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable, of } from 'rxjs';

import { API_BASE_URL } from '../tokens/api-base-url.token';
import { ProjectStep, StepStatus } from '../models/project-step.model';
import { FORM_CATALOG_MAP, getFormDefinition } from '../constants/form-catalog';
import { formatLocalDate, sanitizePayloadDates } from '../utils/date.utils';

export interface AddStepRequest {
  form_code: string;
  step_name?: string;
  description?: string;
  data?: Record<string, unknown>;
  status?: StepStatus;
  progress_percentage?: number;
  target_step_order?: number;
  insert_after_step_number?: number;
}

@Injectable({
  providedIn: 'root',
})
export class ProjectStepService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);

  constructor() {
    this.clearLegacyLocalStorageCache();
  }

  /**
   * Clears legacy localStorage cache keys so stale cached project steps
   * do not interfere with dynamic backend data.
   */
  clearCachedSteps(projectId?: number): void {
    this.clearLegacyLocalStorageCache(projectId);
  }

  private clearLegacyLocalStorageCache(projectId?: number): void {
    try {
      if (typeof localStorage === 'undefined') return;
      if (projectId) {
        localStorage.removeItem(`material_management_project_steps_${projectId}`);
      } else {
        const keysToRemove: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith('material_management_project_steps_')) {
            keysToRemove.push(k);
          }
        }
        for (const k of keysToRemove) {
          localStorage.removeItem(k);
        }
      }
    } catch {
      // ignore JSON parse/localStorage errors
    }
  }

  /**
   * Deprecated: Caching has been completely removed in favor of direct, dynamic backend persistence.
   */
  addStepToLocalCache(_projectId: number, _step: ProjectStep): void {
    // No-op: steps are persisted dynamically to the backend
  }

  private getOrderStorageKey(projectId: number): string {
    return `material_management_project_step_order_${projectId}`;
  }

  getStoredStepOrder(projectId: number): number[] {
    try {
      if (typeof localStorage === 'undefined') return [];
      const raw = localStorage.getItem(this.getOrderStorageKey(projectId));
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.map(Number).filter((n) => !isNaN(n) && n > 0) : [];
    } catch {
      return [];
    }
  }

  setStoredStepOrder(projectId: number, stepIds: number[]): void {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(this.getOrderStorageKey(projectId), JSON.stringify(stepIds));
    } catch {
      // ignore
    }
  }

  registerStepInsertion(projectId: number, stepId: number, targetOrder?: number | null): void {
    if (!stepId) return;
    const currentIds = this.getStoredStepOrder(projectId).filter((id) => id !== stepId);
    if (targetOrder !== undefined && targetOrder !== null && targetOrder >= 1) {
      const insertIdx = Math.min(Math.max(0, targetOrder - 1), currentIds.length);
      currentIds.splice(insertIdx, 0, stepId);
    } else {
      currentIds.push(stepId);
    }
    this.setStoredStepOrder(projectId, currentIds);
  }

  removeStepFromOrder(projectId: number, stepId: number): void {
    if (!stepId) return;
    const currentIds = this.getStoredStepOrder(projectId).filter((id) => id !== stepId);
    this.setStoredStepOrder(projectId, currentIds);
  }

  getSteps(projectId: number): Observable<ProjectStep[]> {
    return this.http
      .get<ProjectStep[] | { data: ProjectStep[] }>(`${this.apiBaseUrl}/api/v1/projects/${projectId}/steps`)
      .pipe(
        map((backendSteps) => {
          const rawSteps = Array.isArray(backendSteps)
            ? backendSteps
            : backendSteps &&
              typeof backendSteps === 'object' &&
              'data' in backendSteps &&
              Array.isArray((backendSteps as { data: ProjectStep[] }).data)
              ? (backendSteps as { data: ProjectStep[] }).data
              : [];
          const systemKeys = new Set([
            'id',
            'project_id',
            'step_number',
            'step_order',
            'step_name',
            'description',
            'status',
            'progress_percentage',
            'completed_at',
            'form_code',
            'category',
            'phase',
            'phase_id',
            'remarks',
            'created_at',
            'updated_at',
            'attachments',
            'icon',
            'data',
          ]);

          const normalized = rawSteps.map((s) => {
            const def = s.form_code
              ? getFormDefinition(s.form_code)
              : s.step_name
                ? getFormDefinition(s.step_name)
                : undefined;
            const resolvedCategory = s.category || def?.category;

            // Gather root backend attributes into data if not already present
            const rootExtraData: Record<string, unknown> = {};
            for (const [k, v] of Object.entries(s)) {
              if (!systemKeys.has(k) && v !== undefined && v !== null && v !== '') {
                rootExtraData[k] = v;
              }
            }

            const existingData =
              s.data && typeof s.data === 'object' && !Array.isArray(s.data)
                ? (s.data as Record<string, unknown>)
                : {};

            const mergedData = { ...rootExtraData, ...existingData };

            if (
              s.form_code === 'FORM_09_RFQ' ||
              (def && def.formCode === 'FORM_09_RFQ') ||
              (s.step_name && s.step_name.toLowerCase().includes('quotation'))
            ) {
              const rfqDate =
                formatLocalDate(mergedData['quotation_requested_date'] as string | Date) ||
                formatLocalDate(mergedData['rfq_date'] as string | Date) ||
                formatLocalDate(mergedData['request_date'] as string | Date) ||
                formatLocalDate((s as Record<string, unknown>)['quotation_requested_date'] as string | Date) ||
                formatLocalDate((s as Record<string, unknown>)['rfq_date'] as string | Date) ||
                formatLocalDate((s as Record<string, unknown>)['request_date'] as string | Date);
              if (rfqDate) {
                mergedData['quotation_requested_date'] = rfqDate;
                mergedData['request_date'] = rfqDate;
                mergedData['rfq_date'] = rfqDate;
              }
            }

            return {
              ...s,
              form_code: s.form_code || def?.formCode,
              category: resolvedCategory,
              data: Object.keys(mergedData).length > 0 ? mergedData : null,
            };
          });

          // Apply authoritative stored step order
          const storedIds = this.getStoredStepOrder(projectId);
          let sorted: ProjectStep[];

          if (storedIds.length > 0) {
            sorted = [...normalized].sort((a, b) => {
              const aId = typeof a.id === 'number' ? a.id : -1;
              const bId = typeof b.id === 'number' ? b.id : -1;
              const idxA = aId >= 0 ? storedIds.indexOf(aId) : -1;
              const idxB = bId >= 0 ? storedIds.indexOf(bId) : -1;

              const posA = idxA >= 0 ? idxA : (storedIds.length + (a.step_order ?? a.step_number ?? 0));
              const posB = idxB >= 0 ? idxB : (storedIds.length + (b.step_order ?? b.step_number ?? 0));

              if (posA !== posB) return posA - posB;
              return aId - bId;
            });
          } else {
            sorted = [...normalized].sort((a, b) => {
              const orderA = a.step_order !== undefined && a.step_order !== null ? a.step_order : (a.step_number ?? 0);
              const orderB = b.step_order !== undefined && b.step_order !== null ? b.step_order : (b.step_number ?? 0);
              if (orderA !== orderB) return orderA - orderB;
              return (a.id ?? 0) - (b.id ?? 0);
            });
          }

          // Sequentially normalize step_order and step_number to 1..N
          sorted.forEach((step, idx) => {
            step.step_order = idx + 1;
            step.step_number = idx + 1;
          });

          // Sync storage with currently active valid step IDs
          const activeIds = sorted
            .map((s) => s.id)
            .filter((id): id is number => typeof id === 'number' && !isNaN(id) && id > 0);
          if (activeIds.length > 0) {
            this.setStoredStepOrder(projectId, activeIds);
          }

          return sorted;
        }),
      );
  }

  getStepById(projectId: number, stepId: number): Observable<ProjectStep | null> {
    return this.http
      .get<ProjectStep>(`${this.apiBaseUrl}/api/v1/projects/${projectId}/steps/${stepId}`)
      .pipe(
        catchError(() => of(null)),
      );
  }

  addStep(
    projectId: number,
    formCode: string,
    stepName?: string,
    data: Record<string, unknown> = {},
    status: StepStatus = 'in_progress',
    progressPercentage: number = 0,
    targetStepOrder?: number,
  ): Observable<ProjectStep> {
    const formDef = getFormDefinition(formCode);
    const resolvedName = stepName || formDef?.name || `Form ${formCode}`;
    const { table_items, ...sanitizedData } = data;
    const normalizedData: Record<string, unknown> = {
      ...sanitizedData,
      ...(table_items !== undefined || sanitizedData['items'] !== undefined
        ? { items: (sanitizedData['items'] ?? table_items ?? []) as unknown[] }
        : {}),
    };
    const sanitizedDataClean = sanitizePayloadDates(normalizedData, formDef?.fields, formDef?.tableConfig?.columns);
    const payload: AddStepRequest = {
      form_code: formCode,
      step_name: resolvedName,
      description: formDef?.description,
      data: sanitizedDataClean,
      status,
      progress_percentage: progressPercentage,
      ...(targetStepOrder !== undefined && targetStepOrder !== null
        ? { target_step_order: targetStepOrder }
        : {}),
    };

    return this.http
      .post<ProjectStep>(`${this.apiBaseUrl}/api/v1/projects/${projectId}/steps`, payload)
      .pipe(
        map((createdStep) => {
          const stepId = createdStep.id;
          if (stepId) {
            this.registerStepInsertion(projectId, stepId, targetStepOrder);
          }
          const assignedOrder =
            targetStepOrder !== undefined && targetStepOrder !== null
              ? targetStepOrder
              : (createdStep.step_order || createdStep.step_number || 1);
          const assignedNumber: number =
            targetStepOrder !== undefined && targetStepOrder !== null
              ? targetStepOrder
              : (createdStep.step_number || createdStep.step_order || 1);
          return {
            ...createdStep,
            step_order: assignedOrder,
            step_number: assignedNumber,
            project_id: projectId,
            data:
              createdStep.data && Object.keys(createdStep.data).length > 0
                ? createdStep.data
                : sanitizedDataClean,
            status: createdStep.status || status,
            progress_percentage: createdStep.progress_percentage ?? progressPercentage,
            form_code: createdStep.form_code || formCode,
            step_name: createdStep.step_name || resolvedName,
            category: createdStep.category || formDef?.category,
          };
        }),
      );
  }

  updateStep(
    projectId: number,
    stepId: number,
    data: Record<string, unknown>,
    status: StepStatus = 'in_progress',
    progressPercentage: number = 50,
  ): Observable<ProjectStep> {
    const { table_items, ...sanitizedData } = data;
    const normalizedData: Record<string, unknown> = {
      ...sanitizedData,
      ...(table_items !== undefined || sanitizedData['items'] !== undefined
        ? { items: (sanitizedData['items'] ?? table_items ?? []) as unknown[] }
        : {}),
    };
    const sanitizedDataClean = sanitizePayloadDates(normalizedData);
    const payload = {
      data: sanitizedDataClean,
      status,
      progress_percentage: progressPercentage,
      completed_at: status === 'completed' ? new Date().toISOString() : null,
    };

    return this.http.put<ProjectStep>(
      `${this.apiBaseUrl}/api/v1/projects/${projectId}/steps/${stepId}`,
      payload,
    );
  }

  removeStep(projectId: number, stepId: number): Observable<boolean> {
    this.removeStepFromOrder(projectId, stepId);
    return this.http
      .delete<void>(`${this.apiBaseUrl}/api/v1/projects/${projectId}/steps/${stepId}`)
      .pipe(
        map(() => true),
      );
  }
}
