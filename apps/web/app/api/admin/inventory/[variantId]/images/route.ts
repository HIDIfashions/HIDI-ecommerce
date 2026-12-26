import { uploadProductImage } from "@/lib/azure-blob";
import { createHash, createHmac, randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { API_URL } from "@/lib/api";
import { adminApiHeaders, isAdminRequest } from "@/lib/admin-auth";

export const runtime = "nodejs";

const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);
const ALLOWED_VIDEO_TYPES = new Set(["video/mp4", "video/webm", "video/quicktime"]);
const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
const MAX_VIDEO_BYTES = 250 * 1024 * 1024;
const MULTIPART_CHUNK_BYTES = 8 * 1024 * 1024;
const DEFAULT_R2_BUCKET = "hidi-product-media-prod";

type R2UploadResult = {
  url: string;
  storagePath: string;
};

type R2Config = {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  publicBaseUrl: string;
};

async function saveImageMetadata(request: NextRequest, variantId: string, payload: Record<string, unknown>) {
  return fetch(`${API_URL}/admin/inventory/${encodeURIComponent(variantId)}/images`, {
    method: "POST",
    headers: { "content-type": "application/json", ...adminApiHeaders(request) },
    body: JSON.stringify(payload),
  });
}

async function createUploadTicket(request: NextRequest, variantId: string, mimeType: string, sizeBytes: number) {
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

function getR2Config(): R2Config {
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

function sha256Hex(value: Buffer | string) {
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

function normalizeUploadMime(mimeType: string, fileName = ""): string {
  const clean = mimeType.split(";")[0].trim().toLowerCase();
  if (ALLOWED_IMAGE_TYPES.has(clean) || ALLOWED_VIDEO_TYPES.has(clean)) return clean;
  if (/\.mov$/i.test(fileName)) return "video/quicktime";
  if (/\.webm$/i.test(fileName)) return "video/webm";
  if (/\.mp4$/i.test(fileName)) return "video/mp4";
  return clean;
}

function imageExtension(mimeType: string) {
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

function objectKey(variantId: string, mimeType: string, uploadKey?: string) {
  const cleanVariant = variantId.toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "") || "variant";
  return `products/variants/${cleanVariant}/${uploadKey ? `batch-${uploadKey}` : `${Date.now()}-${randomUUID()}`}.${imageExtension(mimeType)}`;
}

function safeVariantKeyPrefix(variantId: string) {
  const cleanVariant = variantId.toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "") || "variant";
  return `products/variants/${cleanVariant}/`;
}

function assertValidVariantKey(variantId: string, key: string) {
  const prefix = safeVariantKeyPrefix(variantId);
  if (!key.startsWith(prefix) || key.includes("..") || !/^[a-z0-9/_-]+(?:\.[a-z0-9]+)$/i.test(key)) {
    throw new Error("Invalid media upload key");
  }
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

async function signedR2Fetch(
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

async function uploadToR2(variantId: string, mimeType: string, body: Buffer): Promise<R2UploadResult> {
  const config = getR2Config();
  const key = objectKey(variantId, mimeType);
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

async function startR2Multipart(variantId: string, mimeType: string) {
  const config = getR2Config();
  const key = objectKey(variantId, mimeType);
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

async function uploadR2MultipartPart(key: string, uploadId: string, partNumber: number, body: Buffer) {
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

async function completeR2Multipart(key: string, uploadId: string, parts: Array<{ partNumber: number; etag: string }>) {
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

function isDisallowedRemoteHost(hostname: string) {
  const h = hostname.trim().toLowerCase();
  return (
    !h ||
    h === "localhost" ||
    h === "0.0.0.0" ||
    h === "::1" ||
    h.endsWith(".local") ||
    h.endsWith(".internal") ||
    /^127\./.test(h) ||
    /^10\./.test(h) ||
    /^192\.168\./.test(h) ||
    /^169\.254\./.test(h) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(h)
  );
}

async function resolveRemoteVideoUrl(rawUrl: string): Promise<{ downloadUrl: string; hintName: string }> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error("Enter a valid HTTPS video URL or Google Drive share link");
  }
  if (parsed.protocol !== "https:" || parsed.username || parsed.password || isDisallowedRemoteHost(parsed.hostname)) {
    throw new Error("Enter a valid public HTTPS video URL or Google Drive link");
  }

  const host = parsed.hostname.toLowerCase();
  if (host === "drive.google.com") {
    const folderMatch = /\/drive\/(?:u\/\d+\/)?folders\/([A-Za-z0-9_-]{10,})/.exec(parsed.pathname);
    if (folderMatch) {
      const folderId = folderMatch[1];
      const pageRes = await fetch(`https://drive.google.com/drive/folders/${folderId}`, {
        headers: { "User-Agent": "Mozilla/5.0" },
        signal: AbortSignal.timeout(20_000),
      });
      if (!pageRes.ok) throw new Error(`Unable to read Google Drive folder (HTTP ${pageRes.status})`);
      const html = await pageRes.text();
      const dec = html
        .replace(/\\x([0-9a-fA-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&amp;/g, "&");
      const escapedFolder = folderId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const match = new RegExp(`\\["([A-Za-z0-9_-]{25,45})"\\s*,\\s*\\["${escapedFolder}"\\]\\s*,\\s*"([^"]+)"\\s*,\\s*"(video\\/[^"]+)"`).exec(dec);
      if (!match) {
        throw new Error("No public MP4/WebM/MOV video file was found in that Google Drive folder. Share the file as 'Anyone with the link' or paste the direct file link.");
      }
      return {
        downloadUrl: `https://drive.usercontent.google.com/download?id=${match[1]}&export=download&confirm=t`,
        hintName: match[2],
      };
    }

    const fileMatch = /\/file\/d\/([A-Za-z0-9_-]{10,})/.exec(parsed.pathname);
    const idParam = parsed.searchParams.get("id");
    const fileId = fileMatch?.[1] || (idParam && /^[A-Za-z0-9_-]{10,}$/.test(idParam) ? idParam : "");
    if (fileId) {
      return {
        downloadUrl: `https://drive.usercontent.google.com/download?id=${fileId}&export=download&confirm=t`,
        hintName: "video.mp4",
      };
    }
  }

  return { downloadUrl: parsed.href, hintName: parsed.pathname };
}

async function importRemoteVideo(request: NextRequest, variantId: string, sourceUrl: string): Promise<R2UploadResult> {
  const { downloadUrl, hintName } = await resolveRemoteVideoUrl(sourceUrl);
  const res = await fetch(downloadUrl, {
    headers: { "User-Agent": "Mozilla/5.0" },
    redirect: "follow",
    signal: AbortSignal.timeout(240_000),
  });
  if (!res.ok || !res.body) {
    throw new Error(`Unable to fetch video from link (HTTP ${res.status})`);
  }
  const finalHost = new URL(res.url).hostname;
  if (isDisallowedRemoteHost(finalHost)) {
    throw new Error("Redirected video host is not permitted");
  }

  const rawType = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  const disp = res.headers.get("content-disposition") ?? "";
  const dispName = /filename\*?=(?:UTF-8''|")?([^";]+)/i.exec(disp)?.[1] ?? "";
  let mimeType = ALLOWED_VIDEO_TYPES.has(rawType) ? rawType : normalizeUploadMime("", `${dispName} ${hintName} ${res.url}`);
  if (!ALLOWED_VIDEO_TYPES.has(mimeType)) {
    if (rawType === "application/octet-stream") mimeType = "video/mp4";
    else throw new Error("Link did not return an MP4, WebM or MOV video (check that Google Drive link sharing is set to 'Anyone with the link')");
  }

  const declaredLen = Number(res.headers.get("content-length") ?? "0");
  if (declaredLen > MAX_VIDEO_BYTES) {
    throw new Error("Video must be no larger than 250 MB");
  }

  if (process.env.MEDIA_STORAGE_PROVIDER === "azure") {
    const chunks: Buffer[] = [];
    let total = 0;
    const reader = res.body.getReader();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_VIDEO_BYTES) throw new Error("Video must be no larger than 250 MB");
      chunks.push(Buffer.from(value));
    }
    if (total < 1) throw new Error("Downloaded video is empty");
    await createUploadTicket(request, variantId, mimeType, total);
    return uploadProductImage(objectKey(variantId, mimeType), Buffer.concat(chunks), mimeType);
  }

  // Stream remote video into Cloudflare R2 in 8 MB multipart parts (peak ~8 MB RAM).
  const reader = res.body.getReader();
  let buffered: Buffer[] = [];
  let bufferedBytes = 0;
  let totalBytes = 0;
  let started: Awaited<ReturnType<typeof startR2Multipart>> | null = null;
  const parts: Array<{ partNumber: number; etag: string }> = [];

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > MAX_VIDEO_BYTES) throw new Error("Video must be no larger than 250 MB");
    const piece = Buffer.from(value);
    buffered.push(piece);
    bufferedBytes += piece.byteLength;

    if (bufferedBytes >= MULTIPART_CHUNK_BYTES) {
      if (!started) started = await startR2Multipart(variantId, mimeType);
      const chunk = Buffer.concat(buffered);
      buffered = [];
      bufferedBytes = 0;
      parts.push(await uploadR2MultipartPart(started.key, started.uploadId, parts.length + 1, chunk));
    }
  }

  if (totalBytes < 1) throw new Error("Downloaded video is empty");
  await createUploadTicket(request, variantId, mimeType, totalBytes);

  if (!started) {
    return uploadToR2(variantId, mimeType, Buffer.concat(buffered));
  }
  if (bufferedBytes > 0) {
    parts.push(await uploadR2MultipartPart(started.key, started.uploadId, parts.length + 1, Buffer.concat(buffered)));
  }
  return completeR2Multipart(started.key, started.uploadId, parts);
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ variantId: string }> },
) {
  if (!isAdminRequest(request)) return NextResponse.json({ message: "Admin session expired" }, { status: 401 });
  const { variantId } = await context.params;

  try {
    const mode = request.nextUrl.searchParams.get("mode")?.trim() ?? "";
    if (mode === "part") {
      if (process.env.MEDIA_STORAGE_PROVIDER === "azure") {
        return NextResponse.json({ message: "Chunked R2 upload is unavailable for Azure blob storage" }, { status: 409 });
      }
      const key = request.nextUrl.searchParams.get("key")?.trim() ?? "";
      const uploadId = request.nextUrl.searchParams.get("uploadId")?.trim() ?? "";
      const partNumber = Number(request.nextUrl.searchParams.get("partNumber") ?? "0");
      assertValidVariantKey(variantId, key);
      if (!uploadId || !Number.isInteger(partNumber) || partNumber < 1 || partNumber > 10_000) {
        return NextResponse.json({ message: "Invalid multipart chunk parameters" }, { status: 400 });
      }
      const body = Buffer.from(await request.arrayBuffer());
      if (body.length < 1 || body.length > 12 * 1024 * 1024) {
        return NextResponse.json({ message: "Invalid chunk byte size" }, { status: 400 });
      }
      const uploadedPart = await uploadR2MultipartPart(key, uploadId, partNumber, body);
      return NextResponse.json(uploadedPart);
    }

    if (!request.headers.get("content-type")?.includes("multipart/form-data")) {
      const payload = await request.json().catch(() => null);
      if (!payload) return NextResponse.json({ message: "Photo or video details are required" }, { status: 400 });

      if (payload.action === "multipart-start") {
        if (process.env.MEDIA_STORAGE_PROVIDER === "azure") {
          return NextResponse.json({ multipart: false });
        }
        const mimeType = normalizeUploadMime(String(payload.mimeType ?? ""), String(payload.fileName ?? ""));
        const sizeBytes = Number(payload.sizeBytes);
        const isVideo = ALLOWED_VIDEO_TYPES.has(mimeType);
        if (!ALLOWED_IMAGE_TYPES.has(mimeType) && !isVideo) {
          return NextResponse.json({ message: "Use JPEG, PNG, WebP, AVIF, MP4, WebM or MOV" }, { status: 400 });
        }
        const maxBytes = isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
        if (!Number.isSafeInteger(sizeBytes) || sizeBytes < 1 || sizeBytes > maxBytes) {
          return NextResponse.json({ message: isVideo ? "Video must be no larger than 250 MB" : "Image must be no larger than 12 MB" }, { status: 400 });
        }
        await createUploadTicket(request, variantId, mimeType, sizeBytes);
        const started = await startR2Multipart(variantId, mimeType);
        return NextResponse.json({ multipart: true, chunkBytes: MULTIPART_CHUNK_BYTES, ...started });
      }

      if (payload.action === "multipart-complete") {
        const key = String(payload.key ?? "");
        const uploadId = String(payload.uploadId ?? "");
        const parts = Array.isArray(payload.parts) ? payload.parts : [];
        assertValidVariantKey(variantId, key);
        if (!uploadId || !parts.length) {
          return NextResponse.json({ message: "Missing multipart completion parts" }, { status: 400 });
        }
        const uploaded = await completeR2Multipart(key, uploadId, parts);
        const response = await saveImageMetadata(request, variantId, {
          url: uploaded.url,
          storagePath: uploaded.storagePath,
          alt: String(payload.alt ?? ""),
          applyToColor: Boolean(payload.applyToColor),
          isMain: Boolean(payload.isMain),
        });
        const body = await response.json().catch(() => ({ message: "Video uploaded, but could not be attached to SKU" }));
        return NextResponse.json(body, { status: response.status });
      }

      if (typeof payload.sourceUrl === "string" && payload.sourceUrl.trim()) {
        const uploaded = await importRemoteVideo(request, variantId, payload.sourceUrl);
        const response = await saveImageMetadata(request, variantId, {
          url: uploaded.url,
          storagePath: uploaded.storagePath,
          alt: String(payload.alt ?? ""),
          applyToColor: Boolean(payload.applyToColor),
          isMain: Boolean(payload.isMain),
        });
        const body = await response.json().catch(() => ({ message: "Video imported, but could not be attached to SKU" }));
        return NextResponse.json(body, { status: response.status });
      }

      const response = await saveImageMetadata(request, variantId, payload);
      const body = await response.json().catch(() => ({ message: "Unable to attach SKU photo" }));
      return NextResponse.json(body, { status: response.status });
    }

    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ message: "Choose a photo or video file" }, { status: 400 });
    const mimeType = normalizeUploadMime(file.type, file.name);
    const isVideo = ALLOWED_VIDEO_TYPES.has(mimeType);
    if (!ALLOWED_IMAGE_TYPES.has(mimeType) && !isVideo) {
      return NextResponse.json({ message: "Use a JPEG, PNG, WebP or AVIF image, or MP4/WebM/MOV video" }, { status: 400 });
    }
    const maxBytes = isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
    if (file.size < 1 || file.size > maxBytes) {
      return NextResponse.json({ message: isVideo ? "Video must be no larger than 250 MB" : "Image must be no larger than 12 MB" }, { status: 400 });
    }

    let uploadKey: string | undefined;
    const imageSku = String(form.get("imageSku") ?? "");
    if (imageSku) {
      const photoNumber = String(form.get("photoNumber") ?? "");
      if (!/^[A-Z][A-Z0-9]*(?:[_-][A-Z0-9]+)*$/.test(imageSku) || imageSku.length > 64 || !/^[1-9]\d{0,3}$/.test(photoNumber)) return NextResponse.json({ message: "Invalid Image SKU or photo number" }, { status: 400 });
      if (process.env.MEDIA_STORAGE_PROVIDER !== "azure") return NextResponse.json({ message: "Image SKU uploads require the configured Azure photo storage" }, { status: 503 });
      uploadKey = sha256Hex([imageSku, photoNumber, mimeType, sha256Hex(Buffer.from(await file.arrayBuffer()))].join("\u0000"));
    }
    await createUploadTicket(request, variantId, mimeType, file.size);
    const fileBytes = Buffer.from(await file.arrayBuffer());
    const uploaded = process.env.MEDIA_STORAGE_PROVIDER === "azure"
      ? await uploadProductImage(objectKey(variantId, mimeType, uploadKey), fileBytes, mimeType)
      : await uploadToR2(variantId, mimeType, fileBytes);

    const response = await saveImageMetadata(request, variantId, {
      url: uploaded.url,
      storagePath: uploaded.storagePath,
      alt: String(form.get("alt") ?? ""),
      applyToColor: String(form.get("applyToColor") ?? "false") === "true",
      isMain: String(form.get("isMain") ?? "false") === "true",
    });
    const body = await response.json().catch(() => ({ message: "Photo uploaded, but it could not be attached to the SKU" }));
    return NextResponse.json(body, { status: response.status });
  } catch (error) {
    return NextResponse.json(
      { message: error instanceof Error ? error.message : "Unable to upload SKU media" },
      { status: 502 },
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ variantId: string }> },
) {
  if (!isAdminRequest(request)) return NextResponse.json({ message: "Admin session expired" }, { status: 401 });

  const { variantId } = await context.params;
  const imageId = request.nextUrl.searchParams.get("imageId")?.trim() ?? "";
  const applyToColor = request.nextUrl.searchParams.get("applyToColor") === "true";
  if (!imageId) return NextResponse.json({ message: "Choose a photo to remove" }, { status: 400 });

  try {
    const response = await fetch(
      `${API_URL}/admin/inventory/${encodeURIComponent(variantId)}/images/${encodeURIComponent(imageId)}?applyToColor=${applyToColor}`,
      {
        method: "DELETE",
        headers: adminApiHeaders(request),
        cache: "no-store",
      },
    );
    const body = await response.json().catch(() => ({ message: "Unable to remove SKU photo" }));
    return NextResponse.json(body, { status: response.status });
  } catch (error) {
    return NextResponse.json(
      { message: error instanceof Error ? error.message : "Unable to remove SKU photo" },
      { status: 502 },
    );
  }
}

