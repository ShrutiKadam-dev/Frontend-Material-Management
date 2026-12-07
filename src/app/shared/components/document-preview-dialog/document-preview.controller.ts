import { DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MessageService } from 'primeng/api';
import { Observable } from 'rxjs';

import { AttachmentItem } from '../../../core/models/attachment.model';
import { AttachmentService } from '../../../core/services/attachment';

export class DocumentPreviewController {
  constructor(
    private readonly getAttachmentService: () => AttachmentService | null | undefined,
    private readonly getMessageService: () => MessageService | null | undefined,
    private readonly destroyRef?: DestroyRef | null,
  ) {}

  private safeUntilDestroyed<T>() {
    return this.destroyRef
      ? takeUntilDestroyed<T>(this.destroyRef)
      : (source: Observable<T>) => source;
  }

  openPreview(att: AttachmentItem, event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    const attachmentService = this.getAttachmentService();
    const messageService = this.getMessageService();

    if (
      !attachmentService ||
      (!att.fileRef && att.id == null && !att.previewUrl && !att.downloadUrl)
    ) {
      messageService?.add({
        severity: 'warn',
        summary: 'Preview Unavailable',
        detail: `Preview is not available for ${att.name}.`,
        life: 3000,
      });
      return;
    }

    if (attachmentService.getPreviewKind(att.name, att.contentType) === 'unsupported') {
      messageService?.add({
        severity: 'info',
        summary: 'Downloading Document',
        detail: `Browser preview is not supported for ${att.name}. Downloading instead...`,
        life: 3000,
      });
      this.download(att);
      return;
    }

    if (att.fileRef) {
      const previewBlob = attachmentService.resolvePreviewBlob(
        att.fileRef,
        att.name,
        att.contentType,
      );
      this.openBlobInNewTab(previewBlob, att.name);
      return;
    }

    const previewTab = typeof window !== 'undefined' ? window.open('', '_blank') : null;
    if (previewTab) {
      previewTab.opener = null;
      try {
        previewTab.document.title = `Loading ${att.name}...`;
        previewTab.document.body.innerHTML =
          '<p style="font-family:system-ui,sans-serif;color:#475569;padding:24px;">Loading document preview...</p>';
      } catch {
        // Ignore cross-origin/document write restrictions in non-browser environments
      }
    }

    attachmentService
      .loadPreviewBlob(att)
      .pipe(this.safeUntilDestroyed())
      .subscribe({
        next: (loadedBlob) => {
          const kind = attachmentService.getPreviewKind(
            att.name,
            att.contentType || loadedBlob.type,
          );
          if (kind === 'unsupported') {
            previewTab?.close();
            attachmentService.triggerBlobDownload(loadedBlob, att.name);
            return;
          }
          this.openBlobInNewTab(loadedBlob, att.name, previewTab);
        },
        error: () => {
          previewTab?.close();
          messageService?.add({
            severity: 'error',
            summary: 'Preview Failed',
            detail: `Unable to preview ${att.name}.`,
            life: 3500,
          });
        },
      });
  }

  download(att: AttachmentItem, event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    const attachmentService = this.getAttachmentService();
    const messageService = this.getMessageService();

    if (!attachmentService || (!att.fileRef && att.id == null && !att.downloadUrl)) {
      messageService?.add({
        severity: 'info',
        summary: 'Document Download',
        detail: `Preparing download for ${att.name}...`,
        life: 3000,
      });
      return;
    }

    attachmentService
      .loadDownloadBlob(att)
      .pipe(this.safeUntilDestroyed())
      .subscribe({
        next: (downloadedBlob) => {
          attachmentService.triggerBlobDownload(downloadedBlob, att.name);
          messageService?.add({
            severity: 'success',
            summary: 'Document Downloaded',
            detail: `Downloaded ${att.name}.`,
            life: 2500,
          });
        },
        error: () => {
          messageService?.add({
            severity: 'error',
            summary: 'Download Failed',
            detail: `Could not download ${att.name}. Please try again.`,
            life: 3500,
          });
        },
      });
  }

  private openBlobInNewTab(blob: Blob, fileName: string, existingTab?: Window | null): void {
    const blobUrl = URL.createObjectURL(blob);

    if (existingTab && !existingTab.closed) {
      existingTab.location.replace(blobUrl);
    } else if (typeof window !== 'undefined') {
      const opened = window.open(blobUrl, '_blank', 'noopener,noreferrer');
      if (!opened && typeof document !== 'undefined') {
        const link = document.createElement('a');
        link.href = blobUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.title = fileName;
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
    }

    setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
  }
}
