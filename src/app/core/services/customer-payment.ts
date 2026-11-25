import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable, of } from 'rxjs';

import { API_BASE_URL } from '../tokens/api-base-url.token';
import { unwrapLatestApiRecord } from '../utils/api-response.utils';
import {
  CustomerPayment,
  CustomerPaymentCreateInput,
  CustomerPaymentUpdateInput,
  CustomerTaxInvoiceLatest,
} from '../models/customer-payment.model';

@Injectable({
  providedIn: 'root',
})
export class CustomerPaymentService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);

  /**
   * Fetch Latest Customer Tax Invoice template for auto-populating
   * Invoice No, Invoice Date, and Net Total (Invoice Value).
   */
  getLatestCustomerTaxInvoice(
    projectId: number,
  ): Observable<CustomerTaxInvoiceLatest | null> {
    return this.http
      .get<CustomerTaxInvoiceLatest | { data: CustomerTaxInvoiceLatest }>(
        `${this.apiBaseUrl}/api/v1/customer-tax-invoices/latest?project_id=${projectId}`,
      )
      .pipe(
        map((res: unknown) => {
          const data = unwrapLatestApiRecord(res);
          if (!data) return null;
          return {
            invoice_no: String(data['invoice_no'] ?? ''),
            invoice_date: String(data['invoice_date'] ?? ''),
            total_gross_amount: Number(data['total_gross_amount'] ?? data['total_net_amount'] ?? 0),
            total_net_amount: Number(data['total_net_amount'] ?? 0),
          };
        }),
        catchError(() => {
          return this.http
            .get<unknown[] | { data: unknown[] }>(
              `${this.apiBaseUrl}/api/v1/customer-tax-invoices?project_id=${projectId}`,
            )
            .pipe(
              map((res: unknown) => {
                if (!res || typeof res !== 'object') return null;
                const list = Array.isArray(res)
                  ? res
                  : (res as Record<string, unknown[]>)['data'] || [];
                if (!list.length) return null;
                const data = list[list.length - 1] as Record<string, unknown>;
                return {
                  invoice_no: String(data['invoice_no'] ?? ''),
                  invoice_date: String(data['invoice_date'] ?? ''),
                  total_gross_amount: Number(data['total_gross_amount'] ?? data['total_net_amount'] ?? 0),
                  total_net_amount: Number(data['total_net_amount'] ?? 0),
                };
              }),
              catchError(() => of(null)),
            );
        }),
      );
  }

  /**
   * Fetch all recorded customer payments for a project.
   */
  getCustomerPayments(projectId: number): Observable<CustomerPayment[]> {
    return this.http
      .get<CustomerPayment[] | { data: CustomerPayment[] }>(
        `${this.apiBaseUrl}/api/v1/customer-payments?project_id=${projectId}`,
      )
      .pipe(
        map((res) => {
          const list = Array.isArray(res) ? res : res?.data || [];
          return list.map((item) => {
            const raw = item as unknown as Record<string, unknown>;
            const invVal = Number(raw['invoice_value'] ?? 0);
            const payAmt = Number(raw['payment_received'] ?? 0);
            const ldAmt = Number(raw['ld_deducted'] ?? 0);
            const tdsAmt = Number(raw['tds_deducted'] ?? 0);
            const totalDed = ldAmt + tdsAmt;
            const balanceAmt =
              raw['balance_amount'] !== undefined && !isNaN(Number(raw['balance_amount']))
                ? Number(raw['balance_amount'])
                : Math.max(0, invVal - payAmt - totalDed);
            const totalPaid =
              raw['total_paid_amount'] != null && !isNaN(Number(raw['total_paid_amount']))
                ? Number(raw['total_paid_amount'])
                : payAmt;
            const isCompleted =
              raw['is_payment_completed'] !== undefined
                ? Boolean(raw['is_payment_completed'])
                : raw['payment_status'] === 'completed' || balanceAmt <= 0.01;

            return {
              ...item,
              payment_against_invoice_no: String(raw['payment_against_invoice_no'] ?? ''),
              invoice_value: invVal,
              payment_received: payAmt,
              ld_deducted: ldAmt,
              tds_deducted: tdsAmt,
              total_deductions: totalDed,
              balance_amount: balanceAmt,
              pending_amount: balanceAmt,
              total_paid_amount: totalPaid,
              is_payment_completed: isCompleted,
              payment_status: String(raw['payment_status'] || (isCompleted ? 'completed' : 'partial')),
            };
          });
        }),
        catchError(() => of([])),
      );
  }

  /**
   * Record a new customer payment with optional file attachments.
   */
  createCustomerPayment(
    payload: CustomerPaymentCreateInput,
    files: File[] = [],
  ): Observable<CustomerPayment> {
    const fd = new FormData();
    fd.append('data', JSON.stringify(payload));
    files.forEach((f) => fd.append('file', f, f.name));
    return this.http.post<CustomerPayment>(
      `${this.apiBaseUrl}/api/v1/customer-payments`,
      fd,
    );
  }

  /**
   * Update an existing customer payment record.
   */
  updateCustomerPayment(
    id: number,
    payload: CustomerPaymentUpdateInput,
    files: File[] = [],
  ): Observable<CustomerPayment> {
    const fd = new FormData();
    fd.append('data', JSON.stringify(payload));
    files.forEach((f) => fd.append('file', f, f.name));
    return this.http.patch<CustomerPayment>(
      `${this.apiBaseUrl}/api/v1/customer-payments/${id}`,
      fd,
    );
  }

  /**
   * Delete a customer payment record.
   */
  deleteCustomerPayment(id: number): Observable<void> {
    return this.http.delete<void>(
      `${this.apiBaseUrl}/api/v1/customer-payments/${id}`,
    );
  }
}
