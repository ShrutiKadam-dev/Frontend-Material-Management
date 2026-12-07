import '@angular/compiler';
import { describe, expect, it, vi } from 'vitest';
import { firstValueFrom, of, throwError } from 'rxjs';

import {
  AttachmentService,
  formatAttachmentFileSize,
  normalizeAttachmentItem,
} from './attachment';

describe('AttachmentService', () => {
  const createService = () => {
    const httpMock = {
      get: vi.fn().mockReturnValue(of(new Blob(['%PDF-1.4'], { type: 'application/octet-stream' }))),
    };
    const service = Object.create(AttachmentService.prototype) as AttachmentService;
    (service as unknown as { http: typeof httpMock }).http = httpMock;
    (service as unknown as { apiBaseUrl: string }).apiBaseUrl = 'http://localhost:5000';
    return { service, httpMock };
  };

  it('should build preview and download URLs from attachment ID', () => {
    const { service } = createService();
    expect(service.getDownloadUrl(15)).toBe('http://localhost:5000/api/v1/attachments/15/download');
    expect(service.getPreviewUrl(15)).toBe('http://localhost:5000/api/v1/attachments/15/preview');
  });

  it('should fetch preview blob and normalize generic octet-stream MIME type from filename', async () => {
    const { service, httpMock } = createService();
    const blob = await firstValueFrom(
      service.loadPreviewBlob({
        id: 21,
        name: 'specs.pdf',
        size: '12 KB',
      }),
    );

    expect(httpMock.get).toHaveBeenCalledWith(
      'http://localhost:5000/api/v1/attachments/21/preview',
      { responseType: 'blob' },
    );
    expect(blob.type).toBe('application/pdf');
  });

  it('should fall back to download endpoint if preview endpoint fails', async () => {
    const pdfBlob = new Blob(['%PDF-1.4'], { type: 'application/octet-stream' });
    const httpMock = {
      get: vi.fn((url: string) =>
        url.endsWith('/preview')
          ? throwError(() => new Error('Not found'))
          : of(pdfBlob),
      ),
    };
    const service = Object.create(AttachmentService.prototype) as AttachmentService;
    (service as unknown as { http: typeof httpMock }).http = httpMock;
    (service as unknown as { apiBaseUrl: string }).apiBaseUrl = 'http://localhost:5000';

    const blob = await firstValueFrom(
      service.loadPreviewBlob({
        id: 21,
        name: 'specs.pdf',
        size: '12 KB',
        previewUrl: '/api/v1/attachments/21/preview',
        downloadUrl: '/api/v1/attachments/21/download',
      }),
    );

    expect(httpMock.get).toHaveBeenCalledTimes(2);
    expect(blob.type).toBe('application/pdf');
  });

  it('should classify preview kinds correctly for PDF, image, text, and unsupported types', () => {
    const { service } = createService();
    expect(service.getPreviewKind('quote.pdf')).toBe('pdf');
    expect(service.getPreviewKind('diagram.png')).toBe('image');
    expect(service.getPreviewKind('notes.txt')).toBe('text');
    expect(service.getPreviewKind('sheet.xlsx')).toBe('unsupported');
  });

  it('should format file sizes and normalize backend attachment payloads', () => {
    expect(formatAttachmentFileSize(2048)).toBe('2 KB');
    expect(formatAttachmentFileSize('2.4 MB')).toBe('2.4 MB');

    const normalized = normalizeAttachmentItem({
      id: 9,
      file_name: 'boq.pdf',
      file_size: 1048576,
      content_type: 'application/pdf',
      upload_key: 'upload_boe',
    });

    expect(normalized).toEqual({
      id: 9,
      name: 'boq.pdf',
      size: '1 MB',
      uploadKey: 'upload_boe',
      contentType: 'application/pdf',
      previewUrl: '/api/v1/attachments/9/preview',
    });
  });
});
