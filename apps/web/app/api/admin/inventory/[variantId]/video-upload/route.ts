import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { commitAzureVideoBlocks, stageAzureVideoBlock } from "@/lib/azure-blob";
import {
  ALLOWED_VIDEO_TYPES,
  assertValidVariantKey,
  buildVariantMediaKey,
  completeR2Multipart,
  createUploadTicket,
  MAX_VIDEO_BYTES,
  MULTIPART_CHUNK_BYTES,
  normalizeUploadMime,
  saveImageMetadata,
  startR2Multipart,
  uploadR2MultipartPart,
} from "@/lib/product-media-upload";

export const runtime = "nodejs";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ variantId: string }> },
) {
  if (!isAdminRequest(request)) {
    return NextResponse.json({ message: "Admin session expired" }, { status: 401 });
  }
  const { variantId } = await context.params;
  const isAzure = process.env.MEDIA_STORAGE_PROVIDER === "azure";

  try {
    const mode = request.nextUrl.searchParams.get("mode")?.trim() ?? "";
    if (mode === "part") {
      const key = request.nextUrl.searchParams.get("key")?.trim() ?? "";
      const uploadId = request.nextUrl.searchParams.get("uploadId")?.trim() ?? "";
      const partNumber = Number(request.nextUrl.searchParams.get("partNumber") ?? "0");
      assertValidVariantKey(variantId, key);
      if (!uploadId || !Number.isInteger(partNumber) || partNumber < 1 || partNumber > 10_000) {
        return NextResponse.json({ message: "Invalid video chunk parameters" }, { status: 400 });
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
      return NextResponse.json({ message: "Video upload payload is required" }, { status: 400 });
    }

    if (payload.action === "start") {
      const mimeType = normalizeUploadMime(String(payload.mimeType ?? ""), String(payload.fileName ?? ""));
      const sizeBytes = Number(payload.sizeBytes);
      if (!ALLOWED_VIDEO_TYPES.has(mimeType)) {
        return NextResponse.json({ message: "Use an MP4, WebM or MOV video file" }, { status: 400 });
      }
      if (!Number.isSafeInteger(sizeBytes) || sizeBytes < 1 || sizeBytes > MAX_VIDEO_BYTES) {
        return NextResponse.json({ message: "Video must be no larger than 250 MB" }, { status: 400 });
      }
      await createUploadTicket(request, variantId, mimeType, sizeBytes);
      if (isAzure) {
        return NextResponse.json({
          multipart: true,
          storage: "azure",
          chunkBytes: MULTIPART_CHUNK_BYTES,
          key: buildVariantMediaKey(variantId, mimeType),
          uploadId: "azure-blocks",
          mimeType,
        });
      }
      const started = await startR2Multipart(variantId, mimeType);
      return NextResponse.json({
        multipart: true,
        storage: "r2",
        chunkBytes: MULTIPART_CHUNK_BYTES,
        mimeType,
        ...started,
      });
    }

    if (payload.action === "complete") {
      const key = String(payload.key ?? "");
      const uploadId = String(payload.uploadId ?? "");
      const mimeType = normalizeUploadMime(String(payload.mimeType ?? ""), key);
      const parts = Array.isArray(payload.parts) ? payload.parts : [];
      assertValidVariantKey(variantId, key);
      if (!ALLOWED_VIDEO_TYPES.has(mimeType)) {
        return NextResponse.json({ message: "Invalid video content type" }, { status: 400 });
      }
      if (!uploadId || !parts.length) {
        return NextResponse.json({ message: "Missing uploaded video chunks" }, { status: 400 });
      }
      const uploaded = isAzure
        ? await commitAzureVideoBlocks(
            key,
            parts.map((part: { partNumber?: unknown }) => Number(part?.partNumber ?? 0)),
            mimeType,
          )
        : await completeR2Multipart(key, uploadId, parts);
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

    return NextResponse.json({ message: "Unsupported video upload action" }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { message: error instanceof Error ? error.message : "Unable to upload product video" },
      { status: 502 },
    );
  }
}
