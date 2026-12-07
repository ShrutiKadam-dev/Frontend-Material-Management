import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable, of, throwError } from 'rxjs';

import { Attachment, AttachmentItem } from '../models/attachment.model';
import { API_BASE_URL } from '../tokens/api-base-url.token';

export type DocumentPreviewKind = 'pdf' | 'image' | 'text' | 'unsupported';

const EXTENSION_MIME_MAP: Readonly<Record<string, string>> = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  txt: 'text/plain',
  csv: 'text/csv',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

export function formatAttachmentFileSize(size: unknown): string {
  if (typeof size === 'string') {
    const trimmed = size.trim();
    if (!trimmed) return '—';
    if (isNaN(Number(trimmed))) return trimmed;
    size = Number(trimmed);
  }
  if (typeof size !== 'number' || isNaN(size) || size < 0) return '—';
  if (size === 0) return '0 B';
  const k = 1024;
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(size) / Math.log(k)), units.length - 1);
  return `${parseFloat((size / Math.pow(k, i)).toFixed(1))} ${units[i]}`;
}

export function normalizeAttachmentItem(raw: unknown, defaultUploadKey = 'main'): AttachmentItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  const rawId = rec['id'];
  const id =
    rawId !== undefined && rawId !== null && !isNaN(Number(rawId)) && Number(rawId) > 0
      ? Number(rawId)
      : undefined;
  const name = String(rec['file_name'] || rec['filename'] || rec['name'] || 'document.pdf');
  const sizeSource = rec['size'] ?? rec['file_size_bytes'] ?? rec['file_size'];
  const size = formatAttachmentFileSize(sizeSource);
  const contentType =
    typeof (rec['content_type'] ?? rec['mime_type']) === 'string'
      ? String(rec['content_type'] ?? rec['mime_type'])
      : undefined;
  const uploadKey =
    typeof rec['upload_key'] === 'string' && rec['upload_key'].trim()
      ? rec['upload_key'].trim()
      : defaultUploadKey;
  const downloadUrl =
    typeof (rec['download_url'] ?? rec['file_url'] ?? rec['url']) === 'string'
      ? String(rec['download_url'] ?? rec['file_url'] ?? rec['url'])
      : undefined;
  const previewUrl =
    typeof rec['preview_url'] === 'string'
      ? rec['preview_url']
      : id !== undefined
        ? `/api/v1/attachments/${id}/preview`
        : undefined;

  return {
    ...(id !== undefined ? { id } : {}),
    name,
    size,
    uploadKey,
    ...(contentType ? { contentType } : {}),
    ...(previewUrl ? { previewUrl } : {}),
    ...(downloadUrl ? { downloadUrl } : {}),
  };
}

@Injectable({
  providedIn: 'root',
})
export class AttachmentService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);

  getDownloadUrl(attachmentId: number): string {
    return `${this.apiBaseUrl}/api/v1/attachments/${attachmentId}/download`;
  }

  getPreviewUrl(attachmentId: number): string {
    return `${this.apiBaseUrl}/api/v1/attachments/${attachmentId}/preview`;
  }

  downloadAttachment(attachmentId: number): Observable<Blob> {
    return this.http.get(this.getDownloadUrl(attachmentId), {
      responseType: 'blob',
    });
  }

  previewAttachment(attachmentId: number): Observable<Blob> {
    return this.http.get(this.getPreviewUrl(attachmentId), {
      responseType: 'blob',
    });
  }

  downloadFile(attachment: Attachment): Observable<Blob> {
    return this.downloadAttachment(attachment.id);
  }

  previewFile(attachment: Attachment): Observable<Blob> {
    return this.previewAttachment(attachment.id);
  }

  fetchBlobByUrl(url: string): Observable<Blob> {
    const resolvedUrl = this.resolveApiUrl(url);
    return this.http.get(resolvedUrl, { responseType: 'blob' });
  }

  loadPreviewBlob(item: AttachmentItem): Observable<Blob> {
    if (item.fileRef) {
      return of(this.resolvePreviewBlob(item.fileRef, item.name, item.contentType));
    }

    const obs$ = item.previewUrl
      ? this.fetchBlobByUrl(item.previewUrl)
      : item.id != null
        ? this.previewAttachment(item.id)
        : item.downloadUrl
          ? this.fetchBlobByUrl(item.downloadUrl)
          : throwError(() => new Error('Attachment preview source is unavailable.'));

    const fallback$ = item.downloadUrl
      ? this.fetchBlobByUrl(item.downloadUrl)
      : item.id != null
        ? this.downloadAttachment(item.id)
        : null;

    const usedDownloadAlready = !item.previewUrl && item.id == null && Boolean(item.downloadUrl);

    return obs$.pipe(
      catchError((err) => {
        if (!fallback$ || usedDownloadAlready) {
          return throwError(() => err);
        }
        return fallback$;
      }),
      map((blob) => this.resolvePreviewBlob(blob, item.name, item.contentType)),
    );
  }

  loadDownloadBlob(item: AttachmentItem): Observable<Blob> {
    if (item.fileRef) {
      return of(item.fileRef);
    }
    if (item.downloadUrl) {
      return this.fetchBlobByUrl(item.downloadUrl);
    }
    if (item.id != null) {
      return this.downloadAttachment(item.id);
    }
    return throwError(() => new Error('Attachment download source is unavailable.'));
  }

  resolvePreviewBlob(blob: Blob, fileName: string, contentType?: string): Blob {
    const targetMime = this.inferMimeType(fileName, contentType || blob.type);
    if (blob.type && blob.type !== 'application/octet-stream') {
      return blob;
    }
    if (targetMime && targetMime !== 'application/octet-stream') {
      return new Blob([blob], { type: targetMime });
    }
    return blob;
  }

  inferMimeType(fileName: string, contentType?: string): string {
    const trimmed = (contentType || '').trim().toLowerCase();
    if (trimmed && trimmed !== 'application/octet-stream') {
      return trimmed;
    }
    const ext = (fileName || '').split('.').pop()?.toLowerCase() ?? '';
    return EXTENSION_MIME_MAP[ext] || trimmed || 'application/octet-stream';
  }

  getPreviewKind(fileName: string, contentType?: string): DocumentPreviewKind {
    const mime = this.inferMimeType(fileName, contentType);
    if (mime === 'application/pdf') return 'pdf';
    if (mime.startsWith('image/')) return 'image';
    if (mime === 'text/plain' || mime === 'text/csv') return 'text';
    return 'unsupported';
  }

  formatFileSize(size: unknown): string {
    return formatAttachmentFileSize(size);
  }

  normalizeAttachmentItem(raw: unknown, defaultUploadKey = 'main'): AttachmentItem | null {
    return normalizeAttachmentItem(raw, defaultUploadKey);
  }

  triggerBlobDownload(blob: Blob, fileName: string): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName || 'document';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  private resolveApiUrl(url: string): string {
    if (/^(https?:|blob:|data:)/i.test(url)) {
      return url;
    }
    const normalizedPath = url.startsWith('/') ? url : `/${url}`;
    return `${this.apiBaseUrl}${normalizedPath}`;
  }
}
