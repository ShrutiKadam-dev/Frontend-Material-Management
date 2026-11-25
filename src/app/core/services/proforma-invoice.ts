import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable, of } from 'rxjs';

import { API_BASE_URL } from '../tokens/api-base-url.token';
import { unwrapLatestApiRecord } from '../utils/api-response.utils';
import {
  LatestProformaInvoice,
  ProformaInvoice,
  ProformaInvoiceCreateInput,
  ProformaInvoiceUpdateInput,
} from '../models/proforma-invoice.model';

@Injectable({
  providedIn: 'root',
})
export class ProformaInvoiceService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);

  getByProject(projectId: number): Observable<ProformaInvoice[]> {
    return this.http
      .get<ProformaInvoice[] | { data: ProformaInvoice[] }>(
        `${this.apiBaseUrl}/api/v1/proforma-invoices?project_id=${projectId}`,
      )
      .pipe(
        map((res) => (Array.isArray(res) ? res : res?.data || [])),
        catchError(() => of([])),
      );
  }

  getLatest(projectId?: number): Observable<LatestProformaInvoice | null> {
    const query = projectId ? `?project_id=${projectId}` : '';
    return this.http
      .get<Record<string, unknown>>(
        `${this.apiBaseUrl}/api/v1/proforma-invoices/latest${query}`,
      )
      .pipe(
        map((res: Record<string, unknown>) => {
          const data = unwrapLatestApiRecord(res);
          if (!data || typeof data !== 'object') return null;

          const rawTotal = data['total_amount'] ?? data['total_net_amount'];
          const totalAmount =
            rawTotal != null && rawTotal !== '' && !isNaN(Number(rawTotal))
              ? Number(rawTotal)
              : (rawTotal as number | string | undefined);

          const rawItems = Array.isArray(data['items']) ? (data['items'] as Array<Record<string, unknown>>) : [];
          return {
            id: data['id'] as number | undefined,
            project_id: data['project_id'] as number | undefined,
            proforma_invoice_no: data['proforma_invoice_no'] as string | undefined,
            proforma_invoice_date: data['proforma_invoice_date'] as string | undefined,
            delivery_period: String(data['delivery_period'] || ''),
            incoterms: String(data['incoterms'] || ''),
            payment_terms: String(data['payment_terms'] || ''),
            warranty_period: String(data['warranty_period'] || ''),
            total_amount: totalAmount,
            currency: String(data['currency'] || data['currency_unit'] || ''),
            currency_unit: String(data['currency_unit'] || data['currency'] || ''),
            items: rawItems.map((it: Record<string, unknown>, idx: number) => ({
              id: it['id'] as number | undefined,
              sr_no: Number(it['sr_no'] ?? idx + 1),
              description: String(it['description'] || ''),
              hsn_sac: String(it['hsn_sac'] || ''),
              quantity: it['quantity'] != null ? Number(it['quantity']) : 1,
              unit_price: it['unit_price'] != null ? Number(it['unit_price']) : 0,
              total_amount: it['total_amount'] != null ? Number(it['total_amount']) : (Number(it['quantity']) || 1) * (Number(it['unit_price']) || 0),
            })),
          };
        }),
        catchError((err) => {
          const backendMsg =
            err?.error?.error?.message ||
            err?.error?.message ||
            (err?.status === 404
              ? (projectId
                  ? `No proforma invoice found for project ID ${projectId}.`
                  : 'No proforma invoice found for this project.')
              : null);
          const backendCode =
            err?.error?.error?.code ||
            err?.error?.code ||
            (err?.status === 404 ? 'PROFORMA_INVOICE_NOT_FOUND' : undefined);

          return of({
            items: [],
            error_message: backendMsg || undefined,
            error_code: backendCode || undefined,
            is_not_found: true,
          } as LatestProformaInvoice);
        }),
      );
  }

  getById(id: number): Observable<ProformaInvoice> {
    return this.http.get<ProformaInvoice>(
      `${this.apiBaseUrl}/api/v1/proforma-invoices/${id}`,
    );
  }

  create(
    payload: ProformaInvoiceCreateInput,
    files: File[] = [],
  ): Observable<ProformaInvoice> {
    const fd = new FormData();
    fd.append('data', JSON.stringify(payload));
    files.forEach((file) => fd.append('file', file, file.name));
    return this.http.post<ProformaInvoice>(
      `${this.apiBaseUrl}/api/v1/proforma-invoices`,
      fd,
    );
  }

  update(
    id: number,
    payload: ProformaInvoiceUpdateInput,
    files: File[] = [],
  ): Observable<ProformaInvoice> {
    const fd = new FormData();
    fd.append('data', JSON.stringify(payload));
    files.forEach((file) => fd.append('file', file, file.name));
    return this.http.patch<ProformaInvoice>(
      `${this.apiBaseUrl}/api/v1/proforma-invoices/${id}`,
      fd,
    );
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(
      `${this.apiBaseUrl}/api/v1/proforma-invoices/${id}`,
    );
  }
}
