/**
 * HIDI's existing endpoint accepts ONE photo per request. This helper turns one
 * multi-file selection into a sequential queue; it does not change that contract.
 * No automatic retries: a network error may happen after a server has saved a photo.
 */
export const MAX_PHOTOS_PER_SELECTION = 8;
// Numeric representation bound, not a file-size policy.
export const MAX_PHOTO_BYTES = Number.MAX_SAFE_INTEGER;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp", "image/avif", "video/mp4", "video/webm", "video/quicktime"]);
const CHUNK_THRESHOLD_BYTES = 10 * 1024 * 1024;

export type PhotoProgress = { current: number; total: number; fileName: string; percent?: number };
export type PhotoBatchResult = { uploaded: number; total: number };

type Options = {
  variantId: string;
  files: readonly File[];
  applyToColor: boolean;
  onProgress?: (progress: PhotoProgress) => void;
};

function resolvedMimeType(file: File): string {
  const mime = (file.type || "").split(";")[0].trim().toLowerCase();
  if (ALLOWED.has(mime)) return mime;
  if (/\.mov$/i.test(file.name)) return "video/quicktime";
  if (/\.webm$/i.test(file.name)) return "video/webm";
  if (/\.mp4$/i.test(file.name)) return "video/mp4";
  return mime;
}

/** Check the whole selection BEFORE uploading anything. */
export function validatePhotoSelection(files: readonly File[]): void {
  if (!files.length) throw new Error("Choose at least one photo or video.");
  if (files.length > MAX_PHOTOS_PER_SELECTION) {
    throw new Error(`Choose up to ${MAX_PHOTOS_PER_SELECTION} photos or videos at a time. Nothing was uploaded.`);
  }
  for (const file of files) {
    if (!ALLOWED.has(resolvedMimeType(file))) {
      throw new Error(`${file.name}: use JPEG, PNG, WebP, AVIF, MP4, WebM or MOV. Nothing was uploaded.`);
    }
    if (!Number.isSafeInteger(file.size) || file.size < 1) {
      throw new Error(`${file.name}: choose a valid non-empty photo. Nothing was uploaded.`);
    }
  }
}

export class PhotoBatchError extends Error {
  readonly uploaded: number;
  readonly total: number;
  readonly failedFile: string;
  readonly notAttempted: number;
  readonly uncertain: boolean;

  constructor(uploaded: number, total: number, failedFile: string, uncertain: boolean, detail: string) {
    const notAttempted = total - uploaded - 1;
    const advice = uncertain
      ? "The last file may already have reached the server. Check the product media before selecting it again."
      : "Fix the error, then select only the failed and remaining files. Do not reselect files already saved.";
    super(`${uploaded} of ${total} files confirmed saved. Stopped at ${failedFile}. ${notAttempted} not attempted. ${detail} ${advice}`);
    this.name = "PhotoBatchError";
    this.uploaded = uploaded;
    this.total = total;
    this.failedFile = failedFile;
    this.notAttempted = notAttempted;
    this.uncertain = uncertain;
  }
}

function serverMessage(body: unknown): string {
  if (body && typeof body === "object" && "message" in body) {
    const message = (body as { message?: unknown }).message;
    if (typeof message === "string") return message;
    if (Array.isArray(message)) return message.filter(v => typeof v === "string").join(". ");
  }
  return "The server did not confirm the media upload.";
}

async function tryChunkedVideoUpload(
  variantId: string,
  file: File,
  mimeType: string,
  applyToColor: boolean,
  onChunkPercent?: (pct: number) => void,
): Promise<boolean> {
  const startRes = await fetch(`/api/admin/inventory/${encodeURIComponent(variantId)}/images`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action: "multipart-start", mimeType, sizeBytes: file.size, fileName: file.name }),
  });
  const startBody: any = await startRes.json().catch(() => null);
  if (!startRes.ok) {
    throw new Error(serverMessage(startBody));
  }
  if (!startBody?.multipart) return false;

  const { uploadId, key, chunkBytes } = startBody as { uploadId: string; key: string; chunkBytes: number };
  const parts: Array<{ partNumber: number; etag: string }> = [];
  let offset = 0;
  let partNumber = 1;
  while (offset < file.size) {
    const end = Math.min(offset + chunkBytes, file.size);
    const slice = file.slice(offset, end);
    const partParams = new URLSearchParams({
      mode: "part",
      key,
      uploadId,
      partNumber: String(partNumber),
    });
    const partRes = await fetch(`/api/admin/inventory/${encodeURIComponent(variantId)}/images?${partParams}`, {
      method: "POST",
      headers: { "content-type": "application/octet-stream" },
      body: slice,
    });
    const partBody: any = await partRes.json().catch(() => null);
    if (!partRes.ok || typeof partBody?.etag !== "string") {
      throw new Error(serverMessage(partBody));
    }
    parts.push({ partNumber, etag: partBody.etag });
    offset = end;
    partNumber += 1;
    onChunkPercent?.(Math.min(99, Math.round((offset / file.size) * 100)));
  }

  const completeRes = await fetch(`/api/admin/inventory/${encodeURIComponent(variantId)}/images`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action: "multipart-complete", key, uploadId, parts, applyToColor }),
  });
  const completeBody: unknown = await completeRes.json().catch(() => null);
  if (!completeRes.ok || completeBody === null) {
    throw new Error(serverMessage(completeBody));
  }
  onChunkPercent?.(100);
  return true;
}

export async function uploadSkuPhotoBatch({ variantId, files, applyToColor, onProgress }: Options): Promise<PhotoBatchResult> {
  if (!variantId.trim()) throw new Error("Choose a SKU before adding media.");
  // Snapshot the selection and scope. A later UI change must not redirect a batch.
  const queue = Array.from(files);
  validatePhotoSelection(queue);
  let uploaded = 0;
  for (const file of queue) {
    onProgress?.({ current: uploaded + 1, total: queue.length, fileName: file.name, percent: 0 });
    const mimeType = resolvedMimeType(file);
    try {
      let handledChunked = false;
      if (file.size > CHUNK_THRESHOLD_BYTES) {
        handledChunked = await tryChunkedVideoUpload(variantId, file, mimeType, applyToColor, (percent) => {
          onProgress?.({ current: uploaded + 1, total: queue.length, fileName: file.name, percent });
        });
      }
      if (!handledChunked) {
        const form = new FormData();
        form.set("file", file);
        form.set("applyToColor", String(applyToColor));
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 600_000);
        try {
          const response = await fetch(`/api/admin/inventory/${encodeURIComponent(variantId)}/images`, {
            method: "POST", body: form, signal: controller.signal,
          });
          // Do not set Content-Type: the browser adds the correct multipart boundary.
          const body: unknown = await response.json().catch(() => null);
          if (!response.ok || body === null) {
            throw new PhotoBatchError(uploaded, queue.length, file.name, true, serverMessage(body));
          }
        } catch (error) {
          if (error instanceof PhotoBatchError) throw error;
          throw new PhotoBatchError(uploaded, queue.length, file.name, true,
            controller.signal.aborted ? "The upload timed out." : "The upload connection was interrupted.");
        } finally {
          clearTimeout(timer);
        }
      }
      uploaded += 1;
    } catch (error) {
      if (error instanceof PhotoBatchError) throw error;
      throw new PhotoBatchError(uploaded, queue.length, file.name, true,
        error instanceof Error ? error.message : "The upload failed.");
    }
  }
  return { uploaded, total: queue.length };
}

export async function importSkuVideoFromUrl(options: {
  variantId: string;
  sourceUrl: string;
  applyToColor: boolean;
}) {
  const { variantId, sourceUrl, applyToColor } = options;
  if (!variantId.trim()) throw new Error("Choose a SKU before importing a video.");
  const response = await fetch(`/api/admin/inventory/${encodeURIComponent(variantId)}/images`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ sourceUrl: sourceUrl.trim(), applyToColor }),
  });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok || body === null) {
    throw new Error(serverMessage(body));
  }
  return body;
}
