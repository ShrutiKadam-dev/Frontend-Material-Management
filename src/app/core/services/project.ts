import { HttpClient, HttpResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable, tap } from 'rxjs';

import {
  normalizeProjectStatus,
  Project,
  ProjectCreateInput,
  ProjectStatus,
  ProjectUpdateInput,
} from '../models/project.model';
import { API_BASE_URL } from '../tokens/api-base-url.token';

const MANUAL_STATUS_STORAGE_KEY = 'mm_project_manual_statuses_v1';

@Injectable({
  providedIn: 'root',
})
export class ProjectService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);

  getProjects(): Observable<Project[]> {
    return this.http
      .get<Project[] | { data: Project[]; message?: string; success?: boolean }>(
        `${this.apiBaseUrl}/api/v1/projects`,
      )
      .pipe(
        map((res) => (Array.isArray(res) ? res : res?.data || [])),
        map((list) => list.map((p) => this.applyManualStatus(p))),
      );
  }

  searchProjects(query: string): Observable<Project[]> {
    const trimmed = query.trim();
    if (!trimmed) {
      return this.getProjects();
    }
    return this.http
      .get<Project[] | { data: Project[]; message?: string; success?: boolean }>(
        `${this.apiBaseUrl}/api/v1/projects/search?q=${encodeURIComponent(trimmed)}`,
      )
      .pipe(
        map((res) => (Array.isArray(res) ? res : res?.data || [])),
        map((list) => list.map((p) => this.applyManualStatus(p))),
      );
  }

  getProjectById(id: number): Observable<Project> {
    return this.http
      .get<Project | { data: Project; message?: string; success?: boolean }>(
        `${this.apiBaseUrl}/api/v1/projects/${id}`,
      )
      .pipe(
        map((res) => (res && 'data' in res && res.data ? res.data : (res as Project))),
        map((p) => this.applyManualStatus(p)),
      );
  }

  createProject(project: ProjectCreateInput): Observable<Project> {
    return this.http
      .post<Project | { data: Project }>(`${this.apiBaseUrl}/api/v1/projects`, project)
      .pipe(
        map((res) => (res && 'data' in res && res.data ? res.data : (res as Project))),
        map((created) => {
          if (created?.id) {
            this.setManualStatus(created.id, 'in_process');
            return { ...created, status: 'in_process' };
          }
          return this.applyManualStatus(created);
        }),
      );
  }

  updateProject(id: number, project: ProjectUpdateInput): Observable<Project> {
    if (project.status !== undefined) {
      this.setManualStatus(id, normalizeProjectStatus(project.status));
    }
    return this.http
      .put<Project | { data: Project }>(`${this.apiBaseUrl}/api/v1/projects/${id}`, project)
      .pipe(
        map((res) => (res && 'data' in res && res.data ? res.data : (res as Project))),
        map((updated) => this.applyManualStatus(updated)),
      );
  }

  deleteProject(id: number): Observable<void> {
    return this.http
      .delete<void>(`${this.apiBaseUrl}/api/v1/projects/${id}`)
      .pipe(tap(() => this.removeManualStatus(id)));
  }

  exportProjects(): Observable<HttpResponse<Blob>> {
    return this.http.get(`${this.apiBaseUrl}/api/v1/projects/export`, {
      responseType: 'blob',
      observe: 'response',
    });
  }

  getManualStatus(projectId: number): ProjectStatus | null {
    const mapData = this.readManualStatuses();
    const raw = mapData[String(projectId)];
    return raw ? normalizeProjectStatus(raw) : null;
  }

  setManualStatus(projectId: number, status: ProjectStatus): void {
    const mapData = this.readManualStatuses();
    mapData[String(projectId)] = normalizeProjectStatus(status);
    this.writeManualStatuses(mapData);
  }

  private removeManualStatus(projectId: number): void {
    const mapData = this.readManualStatuses();
    if (String(projectId) in mapData) {
      delete mapData[String(projectId)];
      this.writeManualStatuses(mapData);
    }
  }

  private applyManualStatus(project: Project): Project {
    if (!project) return project;
    const saved = this.getManualStatus(project.id);
    if (saved) {
      return { ...project, status: saved };
    }
    // Keep manual-only statuses if backend starts returning them; ignore backend's
    // step-derived 'pending' / 'in_progress' / auto-'completed' so dynamic steps
    // never overwrite manual project status.
    const raw = (project.status ?? '').toLowerCase().trim().replace(/[\s-]+/g, '_');
    const resolved: ProjectStatus =
      raw === 'closed_by_client' || raw === 'in_process' ? raw : 'in_process';
    return { ...project, status: resolved };
  }

  private readManualStatuses(): Record<string, ProjectStatus> {
    try {
      if (typeof localStorage === 'undefined') return {};
      const raw = localStorage.getItem(MANUAL_STATUS_STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, ProjectStatus>) : {};
    } catch {
      return {};
    }
  }

  private writeManualStatuses(data: Record<string, ProjectStatus>): void {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(MANUAL_STATUS_STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage quota or private browsing errors
    }
  }
}
