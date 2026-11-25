import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable, of } from 'rxjs';

import { API_BASE_URL } from '../tokens/api-base-url.token';
import { unwrapLatestApiRecord } from '../utils/api-response.utils';
import {
  CustomerTaxInvoice,
  CustomerTaxInvoiceCreateInput,
  CustomerTaxInvoiceUpdateInput,
  CustomerPackingList,
  CustomerPackingListCreateInput,
  CustomerPackingListUpdateInput,
  CustomerDeliveryChallan,
  CustomerDeliveryChallanCreateInput,
  CustomerDeliveryChallanUpdateInput,
  CustomerWarrantyCertificate,
  CustomerWarrantyCertificateCreateInput,
  CustomerWarrantyCertificateUpdateInput,
  CustomerTransportDetail,
  CustomerTransportDetailCreateInput,
  CustomerTransportDetailUpdateInput,
  LatestPurchaseOrderTemplate,
  LatestCustomerTaxInvoiceTemplate,
  LatestSupplierPackingListTemplate,
} from '../models/customer-delivery.model';

@Injectable({
  providedIn: 'root',
})
export class CustomerDeliveryService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);

  // ── 0. Fetch Latest PO Template for Auto-Patching ─────────────
  getLatestPurchaseOrder(projectId: number): Observable<LatestPurchaseOrderTemplate | null> {
    return this.http
      .get<LatestPurchaseOrderTemplate | { data: LatestPurchaseOrderTemplate }>(
        `${this.apiBaseUrl}/api/v1/purchase-orders/latest?project_id=${projectId}`,
      )
      .pipe(
        map((res: unknown) => {
          const data = unwrapLatestApiRecord(res);
          if (!data) return null;
          const rawItems = (data['items'] as unknown[]) || [];
          const poNo = String(data['po_no'] ?? '');
          return {
            po_no: poNo,
            po_date: String(data['po_date'] ?? ''),
            warranty_period: String(data['warranty_period'] ?? ''),
            gst_rate_pct: Number(data['gst_rate_pct'] ?? 0),
            gst_amount: Number(data['gst_amount'] ?? 0),
            total_net_amount: Number(data['total_net_amount'] ?? 0),
            total_gross_amount: Number(
              data['total_gross_amount'] ??
                Number(data['total_net_amount'] ?? 0) + Number(data['gst_amount'] ?? 0),
            ),
            items: rawItems.map((it: unknown, idx: number) => {
              const item = it as Record<string, unknown>;
              return {
                sr_no: Number(item['sr_no'] ?? idx + 1),
                description: String(item['description'] ?? 'Item'),
                hsn_sac: String(item['hsn_sac'] ?? ''),
                unit: String(item['unit'] ?? 'NOS'),
                quantity: Number(item['quantity'] ?? 1),
                unit_price: Number(item['unit_price'] ?? 0),
                total_price: Number(item['total_price'] ?? 0),
                delivery_date: item['delivery_date'] ? String(item['delivery_date']) : undefined,
              };
            }),
          };
        }),
        catchError(() => {
          return this.http
            .get<unknown[] | { data: unknown[] }>(
              `${this.apiBaseUrl}/api/v1/purchase-orders?project_id=${projectId}`,
            )
            .pipe(
              map((res: unknown) => {
                if (!res || typeof res !== 'object') return null;
                const list = Array.isArray(res)
                  ? res
                  : (res as Record<string, unknown[]>)['data'] || [];
                if (!list.length) return null;
                const data = list[list.length - 1] as Record<string, unknown>;
                const rawItems = (data['items'] as unknown[]) || [];
                const poNo = String(data['po_no'] ?? '');
                return {
                  po_no: poNo,
                  po_date: String(data['po_date'] ?? ''),
                  warranty_period: String(data['warranty_period'] ?? ''),
                  gst_rate_pct: Number(data['gst_rate_pct'] ?? 0),
                  gst_amount: Number(data['gst_amount'] ?? 0),
                  total_net_amount: Number(data['total_net_amount'] ?? 0),
                  total_gross_amount: Number(
                    data['total_gross_amount'] ??
                      Number(data['total_net_amount'] ?? 0) + Number(data['gst_amount'] ?? 0),
                  ),
                  items: rawItems.map((it: unknown, idx: number) => {
                    const item = it as Record<string, unknown>;
                    return {
                      sr_no: Number(item['sr_no'] ?? idx + 1),
                      description: String(item['description'] ?? 'Item'),
                      hsn_sac: String(item['hsn_sac'] ?? ''),
                      unit: String(item['unit'] ?? 'NOS'),
                      quantity: Number(item['quantity'] ?? 1),
                      unit_price: Number(item['unit_price'] ?? 0),
                      total_price: Number(item['total_price'] ?? 0),
                      delivery_date: item['delivery_date'] ? String(item['delivery_date']) : undefined,
                    };
                  }),
                };
              }),
              catchError(() => of(null)),
            );
        }),
      );
  }

  // ── 0.1 Fetch Latest Customer Tax Invoice for Auto-Patching ────
  getLatestCustomerTaxInvoice(projectId: number): Observable<LatestCustomerTaxInvoiceTemplate | null> {
    return this.http
      .get<LatestCustomerTaxInvoiceTemplate | { data: LatestCustomerTaxInvoiceTemplate }>(
        `${this.apiBaseUrl}/api/v1/customer-tax-invoices/latest?project_id=${projectId}`,
      )
      .pipe(
        map((res: unknown) => {
          const data = unwrapLatestApiRecord(res);
          if (!data) return null;
          return {
            invoice_no: String(data['invoice_no'] ?? ''),
            invoice_date: String(data['invoice_date'] ?? ''),
            total_net_amount: Number(data['total_net_amount'] ?? 0),
            total_gross_amount: Number(
              data['total_gross_amount'] ??
                Number(data['total_net_amount'] ?? 0) + Number(data['gst_amount'] ?? 0),
            ),
            gst_pct: data['gst_pct'] !== undefined ? Number(data['gst_pct']) : undefined,
            gst_amount: data['gst_amount'] !== undefined ? Number(data['gst_amount']) : undefined,
            round_off: data['round_off'] !== undefined ? Number(data['round_off']) : undefined,
          };
        }),
        catchError(() => {
          return this.http
            .get<LatestCustomerTaxInvoiceTemplate | { data: LatestCustomerTaxInvoiceTemplate }>(
              `${this.apiBaseUrl}/api/v1/tax-invoices/latest?project_id=${projectId}`,
            )
            .pipe(
              map((res: unknown) => {
                const data = unwrapLatestApiRecord(res);
                if (!data) return null;
                return {
                  invoice_no: String(data['invoice_no'] ?? ''),
                  invoice_date: String(data['invoice_date'] ?? ''),
                  total_net_amount: Number(data['total_net_amount'] ?? 0),
                  total_gross_amount: Number(
                    data['total_gross_amount'] ??
                      Number(data['total_net_amount'] ?? 0) + Number(data['gst_amount'] ?? 0),
                  ),
                  gst_pct: data['gst_pct'] !== undefined ? Number(data['gst_pct']) : undefined,
                  gst_amount: data['gst_amount'] !== undefined ? Number(data['gst_amount']) : undefined,
                  round_off: data['round_off'] !== undefined ? Number(data['round_off']) : undefined,
                };
              }),
              catchError(() => of(null)),
            );
        }),
      );
  }

  // ── 0.2 Fetch Latest Supplier Packing List for Auto-Patching ───
  getLatestSupplierPackingList(projectId: number): Observable<LatestSupplierPackingListTemplate | null> {
    return this.http
      .get<Record<string, unknown>>(`${this.apiBaseUrl}/api/v1/supplier-packing-lists/latest?project_id=${projectId}`)
      .pipe(
        map((res: Record<string, unknown>) => {
          const data = unwrapLatestApiRecord(res);
          if (!data || typeof data !== 'object') return null;

          const rawItems: Array<Record<string, unknown>> = Array.isArray(data['items'])
            ? (data['items'] as Array<Record<string, unknown>>)
            : [];

          return {
            ...data,
            net_weight: data['net_weight'] ?? '',
            gross_weight: data['gross_weight'] ?? '',
            packing_list_no: String(data['packing_list_no'] ?? ''),
            packing_list_date: String(data['packing_list_date'] ?? ''),
            packing_condition: String(data['packing_condition'] ?? ''),
            total_no_packages: data['total_no_packages'] ?? 1,
            items: rawItems.map((it: Record<string, unknown>, idx: number) => ({
              sr_no: Number(it['sr_no'] ?? idx + 1),
              description: String(it['description'] ?? 'Item').trim(),
              hsn_sac: String(it['hsn_sac'] ?? '').trim(),
              quantity: Number(it['quantity'] ?? 1) || 1,
              unit_weight: Number(it['unit_weight'] ?? 0) || 0,
              total_weight: Number(it['total_weight'] ?? 0) || 0,
            })),
          } as LatestSupplierPackingListTemplate;
        }),
        catchError(() => of(null)),
      );
  }

  // ── 1. Tax Invoices ────────────────────────────────────────────
  getTaxInvoices(projectId: number): Observable<CustomerTaxInvoice[]> {
    return this.http
      .get<CustomerTaxInvoice[] | { data: CustomerTaxInvoice[] }>(
        `${this.apiBaseUrl}/api/v1/customer-tax-invoices?project_id=${projectId}`,
      )
      .pipe(
        map((res) => (Array.isArray(res) ? res : res?.data || [])),
        catchError(() =>
          this.http
            .get<CustomerTaxInvoice[] | { data: CustomerTaxInvoice[] }>(
              `${this.apiBaseUrl}/api/v1/tax-invoices?project_id=${projectId}`,
            )
            .pipe(
              map((r) => (Array.isArray(r) ? r : r?.data || [])),
              catchError(() => of([])),
            ),
        ),
      );
  }

  createTaxInvoice(
    payload: CustomerTaxInvoiceCreateInput,
    files: File[] = [],
  ): Observable<CustomerTaxInvoice> {
    const fd = new FormData();
    fd.append('data', JSON.stringify(payload));
    files.forEach((f) => fd.append('file', f, f.name));
    return this.http.post<CustomerTaxInvoice>(
      `${this.apiBaseUrl}/api/v1/customer-tax-invoices`,
      fd,
    );
  }

  updateTaxInvoice(
    id: number,
    payload: CustomerTaxInvoiceUpdateInput,
    files: File[] = [],
  ): Observable<CustomerTaxInvoice> {
    const fd = new FormData();
    fd.append('data', JSON.stringify(payload));
    files.forEach((f) => fd.append('file', f, f.name));
    return this.http.patch<CustomerTaxInvoice>(
      `${this.apiBaseUrl}/api/v1/customer-tax-invoices/${id}`,
      fd,
    );
  }

  deleteTaxInvoice(id: number): Observable<void> {
    return this.http.delete<void>(
      `${this.apiBaseUrl}/api/v1/customer-tax-invoices/${id}`,
    );
  }

  // ── 2. Customer Packing Lists ──────────────────────────────────
  getPackingLists(projectId: number): Observable<CustomerPackingList[]> {
    return this.http
      .get<CustomerPackingList[] | { data: CustomerPackingList[] }>(
        `${this.apiBaseUrl}/api/v1/customer-packing-lists?project_id=${projectId}`,
      )
      .pipe(
        map((res) => (Array.isArray(res) ? res : res?.data || [])),
        catchError(() =>
          this.http
            .get<CustomerPackingList[] | { data: CustomerPackingList[] }>(
              `${this.apiBaseUrl}/api/v1/delivery-packing-lists?project_id=${projectId}`,
            )
            .pipe(
              map((r) => (Array.isArray(r) ? r : r?.data || [])),
              catchError(() => of([])),
            ),
        ),
      );
  }

  createPackingList(
    payload: CustomerPackingListCreateInput,
    files: File[] = [],
  ): Observable<CustomerPackingList> {
    const fd = new FormData();
    fd.append('data', JSON.stringify(payload));
    files.forEach((f) => fd.append('file', f, f.name));
    return this.http.post<CustomerPackingList>(
      `${this.apiBaseUrl}/api/v1/customer-packing-lists`,
      fd,
    );
  }

  updatePackingList(
    id: number,
    payload: CustomerPackingListUpdateInput,
    files: File[] = [],
  ): Observable<CustomerPackingList> {
    const fd = new FormData();
    fd.append('data', JSON.stringify(payload));
    files.forEach((f) => fd.append('file', f, f.name));
    return this.http.patch<CustomerPackingList>(
      `${this.apiBaseUrl}/api/v1/customer-packing-lists/${id}`,
      fd,
    );
  }

  deletePackingList(id: number): Observable<void> {
    return this.http.delete<void>(
      `${this.apiBaseUrl}/api/v1/customer-packing-lists/${id}`,
    );
  }

  // ── 3. Delivery Challans ───────────────────────────────────────
  getDeliveryChallans(projectId: number): Observable<CustomerDeliveryChallan[]> {
    return this.http
      .get<CustomerDeliveryChallan[] | { data: CustomerDeliveryChallan[] }>(
        `${this.apiBaseUrl}/api/v1/delivery-challans?project_id=${projectId}`,
      )
      .pipe(
        map((res) => (Array.isArray(res) ? res : res?.data || [])),
        catchError(() => of([])),
      );
  }

  createDeliveryChallan(
    payload: CustomerDeliveryChallanCreateInput,
    files: File[] = [],
  ): Observable<CustomerDeliveryChallan> {
    const fd = new FormData();
    fd.append('data', JSON.stringify(payload));
    files.forEach((f) => fd.append('file', f, f.name));
    return this.http.post<CustomerDeliveryChallan>(
      `${this.apiBaseUrl}/api/v1/delivery-challans`,
      fd,
    );
  }

  updateDeliveryChallan(
    id: number,
    payload: CustomerDeliveryChallanUpdateInput,
    files: File[] = [],
  ): Observable<CustomerDeliveryChallan> {
    const fd = new FormData();
    fd.append('data', JSON.stringify(payload));
    files.forEach((f) => fd.append('file', f, f.name));
    return this.http.patch<CustomerDeliveryChallan>(
      `${this.apiBaseUrl}/api/v1/delivery-challans/${id}`,
      fd,
    );
  }

  deleteDeliveryChallan(id: number): Observable<void> {
    return this.http.delete<void>(
      `${this.apiBaseUrl}/api/v1/delivery-challans/${id}`,
    );
  }

  // ── 4. Warranty Certificates ───────────────────────────────────
  getWarrantyCertificates(projectId: number): Observable<CustomerWarrantyCertificate[]> {
    return this.http
      .get<CustomerWarrantyCertificate[] | { data: CustomerWarrantyCertificate[] }>(
        `${this.apiBaseUrl}/api/v1/warranty-certificates?project_id=${projectId}`,
      )
      .pipe(
        map((res) => (Array.isArray(res) ? res : res?.data || [])),
        catchError(() => of([])),
      );
  }

  createWarrantyCertificate(
    payload: CustomerWarrantyCertificateCreateInput,
    files: File[] = [],
  ): Observable<CustomerWarrantyCertificate> {
    const fd = new FormData();
    fd.append('data', JSON.stringify(payload));
    files.forEach((f) => fd.append('file', f, f.name));
    return this.http.post<CustomerWarrantyCertificate>(
      `${this.apiBaseUrl}/api/v1/warranty-certificates`,
      fd,
    );
  }

  updateWarrantyCertificate(
    id: number,
    payload: CustomerWarrantyCertificateUpdateInput,
    files: File[] = [],
  ): Observable<CustomerWarrantyCertificate> {
    const fd = new FormData();
    fd.append('data', JSON.stringify(payload));
    files.forEach((f) => fd.append('file', f, f.name));
    return this.http.patch<CustomerWarrantyCertificate>(
      `${this.apiBaseUrl}/api/v1/warranty-certificates/${id}`,
      fd,
    );
  }

  deleteWarrantyCertificate(id: number): Observable<void> {
    return this.http.delete<void>(
      `${this.apiBaseUrl}/api/v1/warranty-certificates/${id}`,
    );
  }

  // ── 5. Transport Details ───────────────────────────────────────
  getTransportDetails(projectId: number): Observable<CustomerTransportDetail[]> {
    return this.http
      .get<CustomerTransportDetail[] | { data: CustomerTransportDetail[] }>(
        `${this.apiBaseUrl}/api/v1/transport-details?project_id=${projectId}`,
      )
      .pipe(
        map((res) => (Array.isArray(res) ? res : res?.data || [])),
        catchError(() =>
          this.http
            .get<CustomerTransportDetail[] | { data: CustomerTransportDetail[] }>(
              `${this.apiBaseUrl}/api/v1/delivery-transports?project_id=${projectId}`,
            )
            .pipe(
              map((r) => (Array.isArray(r) ? r : r?.data || [])),
              catchError(() => of([])),
            ),
        ),
      );
  }

  createTransportDetail(
    payload: CustomerTransportDetailCreateInput,
    files: File[] = [],
  ): Observable<CustomerTransportDetail> {
    const fd = new FormData();
    fd.append('data', JSON.stringify(payload));
    files.forEach((f) => fd.append('file', f, f.name));
    return this.http.post<CustomerTransportDetail>(
      `${this.apiBaseUrl}/api/v1/transport-details`,
      fd,
    );
  }

  updateTransportDetail(
    id: number,
    payload: CustomerTransportDetailUpdateInput,
    files: File[] = [],
  ): Observable<CustomerTransportDetail> {
    const fd = new FormData();
    fd.append('data', JSON.stringify(payload));
    files.forEach((f) => fd.append('file', f, f.name));
    return this.http.patch<CustomerTransportDetail>(
      `${this.apiBaseUrl}/api/v1/transport-details/${id}`,
      fd,
    );
  }

  deleteTransportDetail(id: number): Observable<void> {
    return this.http.delete<void>(
      `${this.apiBaseUrl}/api/v1/transport-details/${id}`,
    );
  }
}
