import { Readable } from "node:stream";
import { NextRequest } from "next/server";
import { productMediaContainer } from "@/lib/azure-blob";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/avif", "video/mp4", "video/webm", "video/quicktime"]);
const INITIAL_VIDEO_RANGE_BYTES = 6 * 1024 * 1024;
const MAX_VIDEO_RANGE_BYTES = 24 * 1024 * 1024;
const PROPS_TTL_MS = 60 * 60 * 1000;
const propsCache = new Map<string, { contentLength: number; contentType: string; etag?: string; lastModified?: Date; expiresAt: number }>();

function parseByteRange(header: string | null, total: number): { start: number; end: number; openEnded: boolean } | null {
  if (!header || total <= 0) return null;
  const match = /^bytes=(\d*)-(\d*)$/i.exec(header.trim());
  if (!match) return null;
  const [, rawStart, rawEnd] = match;
  if (!rawStart && !rawEnd) return null;
  let start = 0;
  let end = total - 1;
  if (!rawStart) {
    const suffix = Number(rawEnd);
    if (!Number.isSafeInteger(suffix) || suffix <= 0) return null;
    start = Math.max(0, total - suffix);
  } else {
    start = Number(rawStart);
    end = rawEnd ? Math.min(total - 1, Number(rawEnd)) : total - 1;
  }
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start > end || start >= total) {
    return null;
  }
  return { start, end, openEnded: !rawEnd };
}

// Exposes product images and product videos stored under products/*.
export async function GET(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  if (path[0] !== "products" || path.some(p => !/^[a-zA-Z0-9_-]+(?:\.(?:jpg|jpeg|png|webp|avif|mp4|webm|mov))?$/.test(p))) {
    return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  }
  try {
    const key = path.join("/");
    const blob = productMediaContainer().getBlobClient(key);
    const rangeHeader = request.headers.get("range");
    if (rangeHeader) {
      let cached = propsCache.get(key);
      if (!cached || Date.now() >= cached.expiresAt) {
        const props = await blob.getProperties();
        cached = {
          contentLength: props.contentLength ?? 0,
          contentType: props.contentType ?? "",
          etag: props.etag,
          lastModified: props.lastModified,
          expiresAt: Date.now() + PROPS_TTL_MS,
        };
        if (propsCache.size > 500) propsCache.clear();
        propsCache.set(key, cached);
      }
      const total = cached.contentLength;
      const contentType = cached.contentType;
      if (!TYPES.has(contentType)) {
        return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
      }
      const range = parseByteRange(rangeHeader, total);
      if (!range) {
        return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${total}`, "Accept-Ranges": "bytes" } });
      }
      const rangeCapBytes = range.start === 0 ? INITIAL_VIDEO_RANGE_BYTES : MAX_VIDEO_RANGE_BYTES;
      const cappedEnd = contentType.startsWith("video/") && (range.openEnded || range.end - range.start + 1 > rangeCapBytes)
        ? Math.min(range.end, range.start + rangeCapBytes - 1)
        : range.end;
      const count = cappedEnd - range.start + 1;
      const result = await blob.download(range.start, count);
      if (!result.readableStreamBody) {
        return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
      }
      const headers = new Headers({
        "Content-Type": contentType,
        "Content-Length": String(count),
        "Content-Range": `bytes ${range.start}-${cappedEnd}/${total}`,
        "Accept-Ranges": "bytes",
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      });
      if (cached.etag) headers.set("ETag", cached.etag);
      if (cached.lastModified) headers.set("Last-Modified", cached.lastModified.toUTCString());
      return new Response(Readable.toWeb(result.readableStreamBody as Readable) as ReadableStream, { status: 206, headers });
    }

    const result = await blob.download();
    if (!result.readableStreamBody || !TYPES.has(result.contentType ?? "")) {
      (result.readableStreamBody as Readable | undefined)?.destroy();
      return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
    }
    const headers = new Headers({
      "Content-Type": result.contentType!,
      "Accept-Ranges": "bytes",
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    });
    if (result.etag) headers.set("ETag", result.etag);
    if (result.lastModified) headers.set("Last-Modified", result.lastModified.toUTCString());
    if (request.headers.get("if-none-match") === result.etag) {
      (result.readableStreamBody as Readable).destroy();
      return new Response(null, { status: 304, headers });
    }
    if (result.contentLength !== undefined) headers.set("Content-Length", String(result.contentLength));
    return new Response(Readable.toWeb(result.readableStreamBody as Readable) as ReadableStream, { headers });
  } catch (error) {
    const missing = (error as { statusCode?: number }).statusCode === 404;
    return new Response(null, { status: missing ? 404 : 503, headers: { "Cache-Control": "no-store" } });
  }
}
