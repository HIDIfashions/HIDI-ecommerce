export type UploadedReviewMedia = {
  url: string;
  type: "image" | "video";
};

export const REVIEW_MEDIA_ACCEPT =
  "image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm,video/quicktime,.jpg,.jpeg,.png,.webp,.avif,.mp4,.m4v,.mov,.webm";

export const MAX_REVIEW_MEDIA_COUNT = 4;

export async function uploadReviewMediaFile(
  file: File,
  options: {
    token?: string;
    headers?: Record<string, string>;
  } = {},
): Promise<UploadedReviewMedia> {
  const startRes = await fetch("/api/reviews/media", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers ?? {}),
    },
    body: JSON.stringify({
      action: "start",
      token: options.token,
      fileName: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
    }),
  });
  const startData = await startRes.json().catch(() => ({}));
  if (!startRes.ok || !startData?.key || !startData?.uploadId || !startData?.ticket) {
    throw new Error(typeof startData?.message === "string" ? startData.message : `Unable to upload ${file.name}`);
  }

  const chunkBytes = Number(startData.chunkBytes) || 6 * 1024 * 1024;
  const totalParts = Math.max(1, Math.ceil(file.size / chunkBytes));
  const parts: Array<{ partNumber: number; etag: string }> = [];

  for (let i = 0; i < totalParts; i++) {
    const partNumber = i + 1;
    const chunk = file.slice(i * chunkBytes, Math.min(file.size, (i + 1) * chunkBytes));
    const q = new URLSearchParams({
      mode: "part",
      key: String(startData.key),
      uploadId: String(startData.uploadId),
      partNumber: String(partNumber),
      mimeType: String(startData.mimeType || file.type || ""),
    });
    const partRes = await fetch(`/api/reviews/media?${q.toString()}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/octet-stream",
        "x-review-media-ticket": String(startData.ticket),
      },
      body: chunk,
    });
    const partData = await partRes.json().catch(() => ({}));
    if (!partRes.ok || !partData?.etag) {
      throw new Error(typeof partData?.message === "string" ? partData.message : `Upload interrupted for ${file.name}`);
    }
    parts.push({ partNumber: Number(partData.partNumber || partNumber), etag: String(partData.etag) });
  }

  const completeRes = await fetch("/api/reviews/media", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "complete",
      key: startData.key,
      uploadId: startData.uploadId,
      mimeType: startData.mimeType,
      ticket: startData.ticket,
      parts,
    }),
  });
  const completeData = await completeRes.json().catch(() => ({}));
  if (!completeRes.ok || typeof completeData?.url !== "string") {
    throw new Error(typeof completeData?.message === "string" ? completeData.message : `Could not finish uploading ${file.name}`);
  }

  return {
    url: completeData.url,
    type: completeData.type === "video" ? "video" : "image",
  };
}
