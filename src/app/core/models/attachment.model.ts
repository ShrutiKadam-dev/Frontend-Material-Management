export interface Attachment {
  id: number;
  customer_query_id?: number;
  file_name: string;
  file_size: number | string;
  file_size_bytes?: number;
  content_type?: string;
  mime_type?: string;
  storage_key?: string;
  upload_key?: string;
  uploaded_by?: number;
  created_at?: string;
  updated_at?: string;
  url?: string;
  file_url?: string;
  download_url?: string;
  preview_url?: string;
}

export interface AttachmentItem {
  id?: number;
  name: string;
  size: string;
  uploadKey?: string;
  contentType?: string;
  previewUrl?: string;
  downloadUrl?: string;
  fileRef?: File;
}
