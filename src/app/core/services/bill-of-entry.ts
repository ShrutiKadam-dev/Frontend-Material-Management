import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable, of } from 'rxjs';

import { API_BASE_URL } from '../tokens/api-base-url.token';
import { unwrapLatestApiRecord } from '../utils/api-response.utils';
import {
  BillOfEntry,
  BillOfEntryCreateInput,
  BillOfEntryUpdateInput,
  LatestBillOfEntry,
} from '../models/bill-of-entry.model';

@Injectable({
  providedIn: 'root',
})
export class BillOfEntryService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);

  getLatest(projectId?: number): Observable<LatestBillOfEntry | null> {
    const query = projectId ? `?project_id=${projectId}` : '';
    return this.http
      .get<Record<string, unknown>>(
        `${this.apiBaseUrl}/api/v1/bills-of-entry/latest${query}`,
      )
      .pipe(
        map((res: Record<string, unknown>) => {
          const data = unwrapLatestApiRecord(res);
          if (!data || typeof data !== 'object') return null;

          const boeNo = String(data['bill_of_entry_no'] || '');
          const boeDate = String(data['boe_filing_date'] || '');
          const bcd =
            data['basic_custom_duty_bcd'] != null && !isNaN(Number(data['basic_custom_duty_bcd']))
              ? Number(data['basic_custom_duty_bcd'])
              : undefined;
          const sws = data['sws'] != null && !isNaN(Number(data['sws'])) ? Number(data['sws']) : undefined;
          const igst = data['igst'] != null && !isNaN(Number(data['igst'])) ? Number(data['igst']) : undefined;
          const totalDuty =
            data['total_duty'] != null && !isNaN(Number(data['total_duty'])) ? Number(data['total_duty']) : undefined;
          const totalAssessableValue =
            data['total_assessable_value'] != null && !isNaN(Number(data['total_assessable_value']))
              ? Number(data['total_assessable_value'])
              : undefined;

          return {
            ...data,
            id: data['id'] as number | undefined,
            project_id: data['project_id'] as number | undefined,
            bill_of_entry_no: boeNo,
            boe_filing_date: boeDate,
            basic_custom_duty_bcd: bcd,
            sws,
            igst,
            total_duty: totalDuty,
            total_assessable_value: totalAssessableValue,
          } as LatestBillOfEntry;
        }),
        catchError(() => of(null)),
      );
  }

  getByProject(projectId: number): Observable<BillOfEntry[]> {
    return this.http
      .get<BillOfEntry[] | { data: BillOfEntry[] }>(
        `${this.apiBaseUrl}/api/v1/bills-of-entry?project_id=${projectId}`,
      )
      .pipe(
        map((res) => (Array.isArray(res) ? res : res?.data || [])),
        catchError(() => of([])),
      );
  }

  getById(id: number): Observable<BillOfEntry> {
    return this.http.get<BillOfEntry>(
      `${this.apiBaseUrl}/api/v1/bills-of-entry/${id}`,
    );
  }

  create(
    payload: BillOfEntryCreateInput,
    files: File[] = [],
  ): Observable<BillOfEntry> {
    const fd = new FormData();
    fd.append('data', JSON.stringify(payload));
    files.forEach((file) => fd.append('file', file, file.name));
    return this.http.post<BillOfEntry>(
      `${this.apiBaseUrl}/api/v1/bills-of-entry`,
      fd,
    );
  }

  update(
    id: number,
    payload: BillOfEntryUpdateInput,
    files: File[] = [],
  ): Observable<BillOfEntry> {
    const fd = new FormData();
    fd.append('data', JSON.stringify(payload));
    files.forEach((file) => fd.append('file', file, file.name));
    return this.http.patch<BillOfEntry>(
      `${this.apiBaseUrl}/api/v1/bills-of-entry/${id}`,
      fd,
    );
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(
      `${this.apiBaseUrl}/api/v1/bills-of-entry/${id}`,
    );
  }
}
