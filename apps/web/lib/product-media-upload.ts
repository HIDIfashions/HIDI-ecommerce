import { createHash, createHmac, randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { API_URL } from "@/lib/api";
import { adminApiHeaders } from "@/lib/admin-auth";

export const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);
export const ALLOWED_VIDEO_TYPES = new Set(["video/mp4", "video/webm", "video/quicktime"]);
export const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 250 * 1024 * 1024;
export const MULTIPART_CHUNK_BYTES = 6 * 1024 * 1024;
export const DEFAULT_R2_BUCKET = "hidi-product-media-prod";

export type MediaUploadResult = {
  url: string;
  storagePath: string;
};

export type R2Config = {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  publicBaseUrl: string;
};

export function normalizeUploadMime(mimeType: string, fileName = ""): string {
  const clean = mimeType.split(";")[0].trim().toLowerCase();
  if (ALLOWED_IMAGE_TYPES.has(clean) || ALLOWED_VIDEO_TYPES.has(clean)) return clean;
  if (/\.jpe?g$/i.test(fileName)) return "image/jpeg";
  if (/\.png$/i.test(fileName)) return "image/png";
  if (/\.webp$/i.test(fileName)) return "image/webp";
  if (/\.avif$/i.test(fileName)) return "image/avif";
  if (/\.mov$/i.test(fileName)) return "video/quicktime";
  if (/\.webm$/i.test(fileName)) return "video/webm";
  if (/\.(?:mp4|m4v)$/i.test(fileName)) return "video/mp4";
  return clean;
}

export function mediaExtension(mimeType: string) {
  return ({
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/avif": "avif",
    "video/mp4": "mp4",
    "video/webm": "webm",
    "video/quicktime": "mov",
  } as Record<string, string>)[mimeType] ?? "jpg";
}

export function safeVariantKeyPrefix(variantId: string) {
  const cleanVariant = variantId.toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "") || "variant";
  return `products/variants/${cleanVariant}/`;
}

export function buildVariantMediaKey(variantId: string, mimeType: string, uploadKey?: string) {
  return `${safeVariantKeyPrefix(variantId)}${uploadKey ? `batch-${uploadKey}` : `${Date.now()}-${randomUUID()}`}.${mediaExtension(mimeType)}`;
}

export function buildReviewMediaKey(scope: string, mimeType: string) {
  const cleanScope = scope.toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "") || "review";
  return `products/reviews/${cleanScope}/${Date.now()}-${randomUUID()}.${mediaExtension(mimeType)}`;
}

export function assertValidReviewMediaKey(key: string) {
  if (!/^products\/reviews\/[a-z0-9_-]+\/[a-z0-9_.-]+\.(?:jpg|jpeg|png|webp|avif|mp4|webm|mov)$/i.test(key) || key.includes("..")) {
    throw new Error("Invalid review media upload key");
  }
}

export function assertValidVariantKey(variantId: string, key: string) {
  const prefix = safeVariantKeyPrefix(variantId);
  if (!key.startsWith(prefix) || key.includes("..") || !/^[a-z0-9/_-]+(?:\.[a-z0-9]+)$/i.test(key)) {
    throw new Error("Invalid media upload key");
  }
}

export async function saveImageMetadata(request: NextRequest, variantId: string, payload: Record<string, unknown>) {
  return fetch(`${API_URL}/admin/inventory/${encodeURIComponent(variantId)}/images`, {
    method: "POST",
    headers: { "content-type": "application/json", ...adminApiHeaders(request) },
    body: JSON.stringify(payload),
  });
}

export async function createUploadTicket(request: NextRequest, variantId: string, mimeType: string, sizeBytes: number) {
  const response = await fetch(
    `${API_URL}/admin/inventory/${encodeURIComponent(variantId)}/images/ticket`,
    {
      method: "POST",
      headers: { "content-type": "application/json", ...adminApiHeaders(request) },
      body: JSON.stringify({ mimeType, sizeBytes }),
      cache: "no-store",
    },
  );
  const body = await response.json().catch(() => ({ message: "Unable to authorize image upload" }));
  if (!response.ok || typeof body?.token !== "string") {
    throw new Error(typeof body?.message === "string" ? body.message : "Unable to authorize image upload");
  }
  return body.token as string;
}

export function getR2Config(): R2Config {
  const accountId = process.env.R2_ACCOUNT_ID?.trim() ?? "";
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim() ?? "";
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim() ?? "";
  const bucket = process.env.R2_BUCKET?.trim() || DEFAULT_R2_BUCKET;
  const publicBaseUrl = (process.env.R2_PUBLIC_BASE_URL?.trim() ?? "").replace(/\/$/, "");

  const missing = [
    ["R2_ACCOUNT_ID", accountId],
    ["R2_ACCESS_KEY_ID", accessKeyId],
    ["R2_SECRET_ACCESS_KEY", secretAccessKey],
    ["R2_PUBLIC_BASE_URL", publicBaseUrl],
  ].filter(([, value]) => !value).map(([name]) => name);

  if (missing.length) {
    throw new Error(`Cloudflare R2 is missing ${missing.join(", ")} in the web server configuration`);
  }

  return { accountId, accessKeyId, secretAccessKey, bucket, publicBaseUrl };
}

export function sha256Hex(value: Buffer | string) {
  return createHash("sha256").update(value).digest("hex");
}

function hmac(key: Buffer | string, value: string) {
  return createHmac("sha256", key).update(value).digest();
}

function hmacHex(key: Buffer | string, value: string) {
  return createHmac("sha256", key).update(value).digest("hex");
}

function amzTimestamp(date: Date) {
  return date.toISOString().replace(/[:-]|\.\d{3}/g, "");
}

function signingKey(secretAccessKey: string, dateStamp: string) {
  const dateKey = hmac(`AWS4${secretAccessKey}`, dateStamp);
  const regionKey = hmac(dateKey, "auto");
  const serviceKey = hmac(regionKey, "s3");
  return hmac(serviceKey, "aws4_request");
}

function encodeS3Path(bucket: string, key: string) {
  return `/${encodeURIComponent(bucket)}/${key.split("/").map(encodeURIComponent).join("/")}`;
}

function canonicalQueryString(params: Record<string, string>) {
  return Object.keys(params)
    .sort()
    .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(params[k])}`)
    .join("&");
}

export async function signedR2Fetch(
  config: R2Config,
  opts: {
    method: "PUT" | "POST" | "DELETE";
    key: string;
    query?: Record<string, string>;
    contentType?: string;
    body?: Buffer | string;
    timeoutMs?: number;
  },
) {
  const body = opts.body ?? Buffer.alloc(0);
  const payloadHash = sha256Hex(body);
  const now = new Date();
  const amzDate = amzTimestamp(now);
  const dateStamp = amzDate.slice(0, 8);
  const host = `${config.accountId}.r2.cloudflarestorage.com`;
  const canonicalUri = encodeS3Path(config.bucket, opts.key);
  const query = opts.query ? canonicalQueryString(opts.query) : "";
  const headerEntries: Array<[string, string]> = [];
  if (opts.contentType) headerEntries.push(["content-type", opts.contentType]);
  headerEntries.push(["host", host]);
  headerEntries.push(["x-amz-content-sha256", payloadHash]);
  headerEntries.push(["x-amz-date", amzDate]);
  headerEntries.sort((a, b) => a[0].localeCompare(b[0]));

  const signedHeaders = headerEntries.map(([k]) => k).join(";");
  const canonicalHeaders = `${headerEntries.map(([k, v]) => `${k}:${v}`).join("\n")}\n`;
  const canonicalRequest = [
    opts.method,
    canonicalUri,
    query,
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");
  const credentialScope = `${dateStamp}/auto/s3/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");
  const signature = hmacHex(signingKey(config.secretAccessKey, dateStamp), stringToSign);
  const authorization = `AWS4-HMAC-SHA256 Credential=${config.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const headers: Record<string, string> = {
    Authorization: authorization,
    "X-Amz-Content-Sha256": payloadHash,
    "X-Amz-Date": amzDate,
  };
  if (opts.contentType) headers["Content-Type"] = opts.contentType;

  return fetch(`https://${host}${canonicalUri}${query ? `?${query}` : ""}`, {
    method: opts.method,
    headers,
    body: body as BodyInit,
    signal: AbortSignal.timeout(opts.timeoutMs ?? 180_000),
  });
}

export async function uploadToR2(variantId: string, mimeType: string, body: Buffer): Promise<MediaUploadResult> {
  const config = getR2Config();
  const key = buildVariantMediaKey(variantId, mimeType);
  const upload = await signedR2Fetch(config, {
    method: "PUT",
    key,
    contentType: mimeType,
    body,
    timeoutMs: 300_000,
  });
  if (!upload.ok) {
    const message = await upload.text().catch(() => "");
    throw new Error(message || `Cloudflare R2 rejected the media upload with HTTP ${upload.status}`);
  }
  return {
    url: `${config.publicBaseUrl}/${key}`,
    storagePath: `r2://${config.bucket}/${key}`,
  };
}

export async function startR2MultipartForKey(key: string, mimeType: string) {
  const config = getR2Config();
  const res = await signedR2Fetch(config, {
    method: "POST",
    key,
    query: { uploads: "" },
    contentType: mimeType,
    timeoutMs: 60_000,
  });
  const xml = await res.text().catch(() => "");
  if (!res.ok) throw new Error(xml || `Unable to initialize R2 multipart upload (HTTP ${res.status})`);
  const uploadId = /<UploadId>([^<]+)<\/UploadId>/.exec(xml)?.[1]?.trim();
  if (!uploadId) throw new Error("R2 did not return a multipart uploadId");
  return {
    uploadId,
    key,
    url: `${config.publicBaseUrl}/${key}`,
    storagePath: `r2://${config.bucket}/${key}`,
  };
}

export async function startR2Multipart(variantId: string, mimeType: string) {
  return startR2MultipartForKey(buildVariantMediaKey(variantId, mimeType), mimeType);
}

export async function uploadR2MultipartPart(key: string, uploadId: string, partNumber: number, body: Buffer) {
  const config = getR2Config();
  const res = await signedR2Fetch(config, {
    method: "PUT",
    key,
    query: { partNumber: String(partNumber), uploadId },
    body,
    timeoutMs: 240_000,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(text || `R2 rejected part ${partNumber} (HTTP ${res.status})`);
  }
  const etag = res.headers.get("etag") ?? "";
  if (!etag) throw new Error(`R2 did not return an ETag for part ${partNumber}`);
  return { partNumber, etag };
}

function escapeXml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export async function completeR2Multipart(key: string, uploadId: string, parts: Array<{ partNumber: number; etag: string }>): Promise<MediaUploadResult> {
  const config = getR2Config();
  const sorted = [...parts].sort((a, b) => a.partNumber - b.partNumber);
  const xmlBody =
    `<CompleteMultipartUpload>` +
    sorted.map((p) => `<Part><PartNumber>${p.partNumber}</PartNumber><ETag>${escapeXml(p.etag)}</ETag></Part>`).join("") +
    `</CompleteMultipartUpload>`;
  const res = await signedR2Fetch(config, {
    method: "POST",
    key,
    query: { uploadId },
    contentType: "application/xml",
    body: xmlBody,
    timeoutMs: 120_000,
  });
  const text = await res.text().catch(() => "");
  if (!res.ok || /<Error>/.test(text)) {
    throw new Error(text || `R2 rejected multipart completion (HTTP ${res.status})`);
  }
  return {
    url: `${config.publicBaseUrl}/${key}`,
    storagePath: `r2://${config.bucket}/${key}`,
  };
}
