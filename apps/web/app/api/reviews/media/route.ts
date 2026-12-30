import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { API_URL } from "@/lib/api";
import { commitAzureVideoBlocks, stageAzureVideoBlock } from "@/lib/azure-blob";
import {
  ALLOWED_IMAGE_TYPES,
  ALLOWED_VIDEO_TYPES,
  assertValidReviewMediaKey,
  buildReviewMediaKey,
  completeR2Multipart,
  MULTIPART_CHUNK_BYTES,
  normalizeUploadMime,
  startR2MultipartForKey,
  uploadR2MultipartPart,
} from "@/lib/product-media-upload";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_REVIEW_VIDEO_BYTES = 100 * 1024 * 1024;
const MAX_REVIEW_IMAGE_BYTES = 12 * 1024 * 1024;
const TICKET_TTL_MS = 30 * 60 * 1000;

function ticketSecret(): string {
  return (
    process.env.CUSTOMER_REVIEW_UPLOAD_SECRET ||
    process.env.ADMIN_SESSION_SECRET ||
    process.env.INTERNAL_API_TOKEN ||
    process.env.SUPABASE_JWT_SECRET ||
    "hidi-customer-review-media-v1"
  );
}

function signUploadTicket(key: string, mimeType: string, scope: string, exp: number): string {
  const sig = createHmac("sha256", ticketSecret())
    .update(`${key}|${mimeType}|${scope}|${exp}`)
    .digest("hex");
  return `${exp}.${sig}`;
}

function verifyUploadTicket(ticket: string, key: string, mimeType: string, scope: string): boolean {
  const dot = ticket.indexOf(".");
  if (dot <= 0) return false;
  const exp = Number(ticket.slice(0, dot));
  const sig = ticket.slice(dot + 1);
  if (!Number.isSafeInteger(exp) || Date.now() > exp || !/^[a-f0-9]{64}$/.test(sig)) return false;
  const expected = createHmac("sha256", ticketSecret())
    .update(`${key}|${mimeType}|${scope}|${exp}`)
    .digest("hex");
  return timingSafeEqual(Buffer.from(sig, "utf8"), Buffer.from(expected, "utf8"));
}

async function authorizeReviewUpload(request: NextRequest, invitationToken?: string): Promise<string | null> {
  const auth = request.headers.get("authorization")?.trim() ?? "";
  if (/^Bearer\s+\S+/i.test(auth)) {
    try {
      const res = await fetch(`${API_URL}/account`, {
        headers: { Authorization: auth },
        cache: "no-store",
      });
      if (res.ok) {
        return `acct-${createHash("sha256").update(auth).digest("hex").slice(0, 16)}`;
      }
    } catch {
      return null;
    }
  }
  const token = (invitationToken ?? "").trim();
  if (token && /^[a-zA-Z0-9._-]{8,160}$/.test(token)) {
    try {
      const res = await fetch(`${API_URL}/reviews/invitations/${encodeURIComponent(token)}`, {
        cache: "no-store",
      });
      if (res.ok) {
        return `inv-${createHash("sha256").update(token).digest("hex").slice(0, 16)}`;
      }
    } catch {
      return null;
    }
  }
  return null;
}

export async function POST(request: NextRequest) {
  const isAzure = process.env.MEDIA_STORAGE_PROVIDER === "azure";

  try {
    const mode = request.nextUrl.searchParams.get("mode")?.trim() ?? "";
    if (mode === "part") {
      const key = request.nextUrl.searchParams.get("key")?.trim() ?? "";
      const uploadId = request.nextUrl.searchParams.get("uploadId")?.trim() ?? "";
      const partNumber = Number(request.nextUrl.searchParams.get("partNumber") ?? "0");
      const mimeType = normalizeUploadMime(request.nextUrl.searchParams.get("mimeType")?.trim() ?? "", key);
      const ticket = request.headers.get("x-review-media-ticket")?.trim() ?? "";
      const scope = key.split("/")[2] ?? "";
      assertValidReviewMediaKey(key);
      if (!verifyUploadTicket(ticket, key, mimeType, scope)) {
        return NextResponse.json({ message: "Upload session expired. Please select your file again." }, { status: 401 });
      }
      if (!uploadId || !Number.isInteger(partNumber) || partNumber < 1 || partNumber > 10_000) {
        return NextResponse.json({ message: "Invalid upload chunk parameters" }, { status: 400 });
      }
      const body = Buffer.from(await request.arrayBuffer());
      if (body.length < 1 || body.length > 12 * 1024 * 1024) {
        return NextResponse.json({ message: "Invalid chunk byte size" }, { status: 400 });
      }
      const uploadedPart = isAzure
        ? await stageAzureVideoBlock(key, partNumber, body)
        : await uploadR2MultipartPart(key, uploadId, partNumber, body);
      return NextResponse.json(uploadedPart);
    }

    const payload = await request.json().catch(() => null);
    if (!payload || typeof payload !== "object") {
      return NextResponse.json({ message: "Review media upload payload is required" }, { status: 400 });
    }

    if (payload.action === "start") {
      const token = typeof payload.token === "string" ? payload.token : undefined;
      const scope = await authorizeReviewUpload(request, token);
      if (!scope) {
        return NextResponse.json(
          { message: "Please sign in or use your verified review link to upload photos or videos." },
          { status: 401 },
        );
      }

      const fileName = String(payload.fileName ?? "");
      const mimeType = normalizeUploadMime(String(payload.mimeType ?? ""), fileName);
      const sizeBytes = Number(payload.sizeBytes);
      const isImage = ALLOWED_IMAGE_TYPES.has(mimeType);
      const isVideo = ALLOWED_VIDEO_TYPES.has(mimeType);
      if (!isImage && !isVideo) {
        return NextResponse.json(
          { message: "Upload a JPG, PNG, WebP, AVIF photo or MP4, WebM, MOV video." },
          { status: 400 },
        );
      }
      const maxBytes = isVideo ? MAX_REVIEW_VIDEO_BYTES : MAX_REVIEW_IMAGE_BYTES;
      if (!Number.isSafeInteger(sizeBytes) || sizeBytes < 1 || sizeBytes > maxBytes) {
        return NextResponse.json(
          { message: isVideo ? "Review videos must be 100 MB or smaller." : "Review photos must be 12 MB or smaller." },
          { status: 400 },
        );
      }

      const exp = Date.now() + TICKET_TTL_MS;
      if (isAzure) {
        const key = buildReviewMediaKey(scope, mimeType);
        return NextResponse.json({
          multipart: true,
          storage: "azure",
          chunkBytes: MULTIPART_CHUNK_BYTES,
          key,
          uploadId: "azure-blocks",
          mimeType,
          mediaType: isVideo ? "video" : "image",
          ticket: signUploadTicket(key, mimeType, scope, exp),
        });
      }

      const key = buildReviewMediaKey(scope, mimeType);
      const started = await startR2MultipartForKey(key, mimeType);
      return NextResponse.json({
        multipart: true,
        storage: "r2",
        chunkBytes: MULTIPART_CHUNK_BYTES,
        mimeType,
        mediaType: isVideo ? "video" : "image",
        ticket: signUploadTicket(started.key, mimeType, scope, exp),
        ...started,
      });
    }

    if (payload.action === "complete") {
      const key = String(payload.key ?? "");
      const uploadId = String(payload.uploadId ?? "");
      const mimeType = normalizeUploadMime(String(payload.mimeType ?? ""), key);
      const ticket = String(payload.ticket ?? "");
      const scope = key.split("/")[2] ?? "";
      const parts = Array.isArray(payload.parts) ? payload.parts : [];
      assertValidReviewMediaKey(key);
      if (!verifyUploadTicket(ticket, key, mimeType, scope)) {
        return NextResponse.json({ message: "Upload authorization expired. Please upload again." }, { status: 401 });
      }
      const isImage = ALLOWED_IMAGE_TYPES.has(mimeType);
      const isVideo = ALLOWED_VIDEO_TYPES.has(mimeType);
      if (!isImage && !isVideo) {
        return NextResponse.json({ message: "Invalid media content type" }, { status: 400 });
      }
      if (!uploadId || !parts.length) {
        return NextResponse.json({ message: "Missing uploaded media chunks" }, { status: 400 });
      }
      const uploaded = isAzure
        ? await commitAzureVideoBlocks(
            key,
            parts.map((part: { partNumber?: unknown }) => Number(part?.partNumber ?? 0)),
            mimeType,
          )
        : await completeR2Multipart(key, uploadId, parts);
      return NextResponse.json({
        url: uploaded.url,
        type: isVideo ? "video" : "image",
      });
    }

    return NextResponse.json({ message: "Unsupported review media upload action" }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { message: error instanceof Error ? error.message : "Unable to upload review media" },
      { status: 502 },
    );
  }
}
