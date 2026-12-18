import { CLIENT_HEADERS } from '@/utils/session';
import apiClient from '@/utils/apiClient';
import { API_URL } from '@/utils/apiUrl';
import { COMPRESSION_PRESETS, shrinkForUpload } from '@/utils/imageCompressor';
import {
  ALLOWED_UPLOAD_TYPES,
  MAX_UPLOAD_BYTES,
  UploadKind,
  UploadSlot,
  UploadedFile,
} from '@/types/marking';
import { withRetry } from '@/utils/queue';
import { ApiError, RateLimitedError, ValidationError, mapStatus, request } from './apiErrors';

/** a PUT that makes no progress for this long is given up on */
export const UPLOAD_TIMEOUT_MS = 5 * 60 * 1000;

export type UploadStage = 'preparing' | 'uploading' | 'finishing' | 'done';
export interface UploadProgress {
  stage: UploadStage;
  /** 0..100 across the whole flow */
  percent: number;
}

export interface UploadOptions {
  onProgress?: (p: UploadProgress) => void;
  /** injectable for tests */
  fetchImpl?: typeof fetch;
  shrink?: (file: File) => Promise<File>;
  /** abort the upload (the Remove button) */
  signal?: AbortSignal;
  /** injectable for tests: waits before retrying a 429 */
  sleep?: (ms: number) => Promise<void>;
}

/** Local storage mode hands back a relative uploadUrl that is served by our own API. */
export const isLocalUploadUrl = (url: string) => url.startsWith('/');

export function validateFile(file: Pick<File, 'type' | 'size' | 'name'>): void {
  if (!(ALLOWED_UPLOAD_TYPES as readonly string[]).includes(file.type)) {
    throw new ValidationError(`"${file.name}" is not a supported file. Use JPG, PNG, WebP or PDF.`);
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new ValidationError(`"${file.name}" is larger than 15 MB.`);
  }
  if (file.size === 0) throw new ValidationError(`"${file.name}" is empty.`);
}

const defaultShrink = (file: File) => shrinkForUpload(file, COMPRESSION_PRESETS.QUESTION);

async function putBytes(slot: UploadSlot, file: File, o: UploadOptions, report: (fraction: number) => void) {
  const local = isLocalUploadUrl(slot.uploadUrl);
  const url = local ? `${API_URL}${slot.uploadUrl}` : slot.uploadUrl;
  const headers: Record<string, string> = { ...slot.headers };
  if (local) {
    if (!Object.keys(headers).some((h) => h.toLowerCase() === 'content-type')) headers['Content-Type'] = file.type;
    Object.assign(headers, CLIENT_HEADERS);
  }

  // Real progress needs XHR; fetch cannot report upload bytes. Tests (and SSR) use fetch.
  if (!o.fetchImpl && typeof XMLHttpRequest !== 'undefined') {
    await new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open(slot.method, url);
      xhr.withCredentials = local; // our API takes the session cookie; storage elsewhere takes only the signed address
      Object.entries(headers).forEach(([k, v]) => xhr.setRequestHeader(k, v));
      xhr.upload.onprogress = (e) => e.lengthComputable && report(e.loaded / e.total);
      xhr.onload = () =>
        xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(mapStatus(xhr.status));
      xhr.onerror = () => reject(new ApiError('Upload failed. Check your connection and try again.'));
      xhr.ontimeout = () => reject(new ApiError('The upload stalled. Check your connection and try again.'));
      xhr.onabort = () => reject(new DOMException('Upload cancelled', 'AbortError'));
      xhr.timeout = UPLOAD_TIMEOUT_MS;
      if (o.signal) {
        if (o.signal.aborted) return reject(new DOMException('Upload cancelled', 'AbortError'));
        o.signal.addEventListener('abort', () => xhr.abort(), { once: true });
      }
      xhr.send(file);
    });
    return;
  }
  const res = await (o.fetchImpl ?? fetch)(url, { method: slot.method, headers, body: file, signal: o.signal, credentials: local ? 'include' : 'omit' });
  if (!res.ok) throw mapStatus(res.status);
  report(1);
}

/** A path such as /api/uploads/.../content?... belongs to the backend; a full address is left alone. */
export function absoluteUrl(url: string): string {
  return /^https?:\/\//i.test(url) ? url : `${API_URL}${url.startsWith('/') ? '' : '/'}${url}`;
}

export const uploadService = {
  requestSlot: (kind: UploadKind, file: Pick<File, 'name' | 'type' | 'size'>) =>
    request<UploadSlot>(() =>
      apiClient.post<UploadSlot>(
        '/api/uploads',
        {
          kind,
          filename: file.name,
          contentType: file.type,
          bytes: file.size,
        },
        { silent: true }
      )
    ),

  complete: (fileId: string) =>
    request<UploadedFile>(() => apiClient.post<UploadedFile>(`/api/uploads/${fileId}/complete`)),

  /** The signed address of a stored file. In local storage mode it is a path on the backend, so it is made absolute here. */
  getUrl: (fileId: string) =>
    request<{ url: string; expiresInSeconds: number }>(() => apiClient.get(`/api/uploads/${fileId}/url`, { silent: true })).then((r) => ({
      ...r,
      url: absoluteUrl(r.url),
    })),

  /** Full flow: shrink -> request slot -> PUT bytes -> complete. Resolves with the READY file. */
  async upload(original: File, kind: UploadKind, o: UploadOptions = {}): Promise<UploadedFile> {
    const report = (stage: UploadStage, percent: number) => o.onProgress?.({ stage, percent });
    validateFile(original);
    report('preparing', 0);
    const file = await (o.shrink ?? defaultShrink)(original);
    // The shrunk file may differ in size/type, so validate again and ask for a slot for what we really send.
    validateFile(file);
    // POST /uploads is rate limited (30/min): wait and retry a 429 instead of failing the file
    const slot = await withRetry(() => uploadService.requestSlot(kind, file), {
      shouldRetry: (e) => e instanceof RateLimitedError,
      sleep: o.sleep,
      signal: o.signal,
    });
    report('uploading', 5);
    try {
      await putBytes(slot, file, o, (f) => report('uploading', 5 + Math.round(f * 85)));
    } catch (e) {
      if (e instanceof ApiError || (e as Error)?.name === 'AbortError') throw e;
      throw new ApiError('Upload failed. Check your connection and try again.');
    }
    report('finishing', 92);
    const done = await uploadService.complete(slot.fileId);
    report('done', 100);
    return done;
  },
};
