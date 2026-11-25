import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable, of } from 'rxjs';

import { API_BASE_URL } from '../tokens/api-base-url.token';
import { unwrapLatestApiRecord } from '../utils/api-response.utils';
import { getCurrencySymbol } from '../constants/dropdown-options.constant';
import {
  LatestOrderConfirmation,
  LatestSupplierQuotation,
  OrderConfirmation,
  OrderConfirmationCreateInput,
  OrderConfirmationUpdateInput,
} from '../models/order-confirmation.model';

@Injectable({
  providedIn: 'root',
})
export class OrderConfirmationService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);

  getByProject(projectId: number): Observable<OrderConfirmation[]> {
    return this.http
      .get<OrderConfirmation[] | { data: OrderConfirmation[] }>(
        `${this.apiBaseUrl}/api/v1/order-confirmations?project_id=${projectId}`,
      )
      .pipe(
        map((res) => (Array.isArray(res) ? res : res?.data || [])),
        catchError(() => of([])),
      );
  }

  getLatestSupplierQuotation(projectId?: number): Observable<LatestSupplierQuotation | null> {
    const query = projectId ? `?project_id=${projectId}` : '';
    return this.http
      .get<Record<string, unknown>>(
        `${this.apiBaseUrl}/api/v1/supplier-quotations/latest${query}`,
      )
      .pipe(
        map((res: Record<string, unknown>) => {
          const data = unwrapLatestApiRecord(res);
          if (!data || typeof data !== 'object') return null;

          const currencyUnit = String(data['currency_unit'] || data['currency'] || '');
          const currencySymbol = String(data['currency_symbol'] || (currencyUnit ? getCurrencySymbol(currencyUnit) : ''));
          const rawItems = Array.isArray(data['items']) ? (data['items'] as Array<Record<string, unknown>>) : [];
          return {
            currency_unit: currencyUnit,
            currency_symbol: currencySymbol,
            currency: currencyUnit,
            incoterms: String(data['incoterms'] || ''),
            payment_terms: String(data['payment_terms'] || ''),
            warranty_period: String(data['warranty_period'] || ''),
            delivery_period: String(data['delivery_period'] || ''),
            items: rawItems.map((it: Record<string, unknown>, idx: number) => ({
              sr_no: Number(it['sr_no'] ?? idx + 1),
              description: String(it['description'] || ''),
              hsn_sac: String(it['hsn_sac'] || ''),
              quantity: it['quantity'] != null ? Number(it['quantity']) : 0,
              unit_price: it['unit_price'] != null ? Number(it['unit_price']) : 0,
              total_amount: it['total_amount'] != null ? Number(it['total_amount']) : 0,
            })),
          };
      }),
      catchError(() => of(null)),
    );
  }

  getLatestOrderConfirmation(projectId?: number): Observable<LatestOrderConfirmation | null> {
    const query = projectId ? `?project_id=${projectId}` : '';
    return this.http
      .get<Record<string, unknown>>(
        `${this.apiBaseUrl}/api/v1/order-confirmations/latest${query}`,
      )
      .pipe(
        map((res: Record<string, unknown>) => {
          const data = unwrapLatestApiRecord(res);
          if (!data || typeof data !== 'object') return null;

          const rawTotal = data['total_amount'] ?? data['total_net_amount'];
          const totalAmount = rawTotal != null && rawTotal !== '' && !isNaN(Number(rawTotal)) ? Number(rawTotal) : undefined;
          const currencyUnit = String(data['currency_unit'] || data['currency'] || '');
          const currencySymbol = String(data['currency_symbol'] || (currencyUnit ? getCurrencySymbol(currencyUnit) : ''));
          const rawItems = Array.isArray(data['items']) ? (data['items'] as Array<Record<string, unknown>>) : [];
          return {
            total_amount: totalAmount,
            currency_unit: currencyUnit,
            currency_symbol: currencySymbol,
            currency: currencyUnit,
            payment_terms: String(data['payment_terms'] || ''),
            warranty_period: String(data['warranty_period'] || ''),
            incoterms: String(data['incoterms'] || ''),
            delivery_period: String(data['delivery_period'] || ''),
            items: rawItems.map((it: Record<string, unknown>, idx: number) => ({
              sr_no: Number(it['sr_no'] ?? idx + 1),
              description: String(it['description'] || ''),
              hsn_sac: String(it['hsn_sac'] || ''),
              quantity: it['quantity'] != null ? Number(it['quantity']) : 0,
              unit_price: it['unit_price'] != null ? Number(it['unit_price']) : 0,
              total_amount: it['total_amount'] != null ? Number(it['total_amount']) : 0,
            })),
          };
        }),
        catchError(() => of(null)),
      );
  }

  getById(id: number): Observable<OrderConfirmation> {
    return this.http.get<OrderConfirmation>(
      `${this.apiBaseUrl}/api/v1/order-confirmations/${id}`,
    );
  }

  create(
    payload: OrderConfirmationCreateInput,
    files: File[] = [],
  ): Observable<OrderConfirmation> {
    const fd = new FormData();
    fd.append('data', JSON.stringify(payload));
    files.forEach((file) => fd.append('file', file, file.name));
    return this.http.post<OrderConfirmation>(
      `${this.apiBaseUrl}/api/v1/order-confirmations`,
      fd,
    );
  }

  update(
    id: number,
    payload: OrderConfirmationUpdateInput,
    files: File[] = [],
  ): Observable<OrderConfirmation> {
    const fd = new FormData();
    fd.append('data', JSON.stringify(payload));
    files.forEach((file) => fd.append('file', file, file.name));
    return this.http.patch<OrderConfirmation>(
      `${this.apiBaseUrl}/api/v1/order-confirmations/${id}`,
      fd,
    );
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(
      `${this.apiBaseUrl}/api/v1/order-confirmations/${id}`,
    );
  }
}
