import { NextRequest } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_VIDEO_TYPES = new Set(["video/mp4", "video/webm", "video/quicktime"]);

function mimeForFilename(name: string) {
  if (/\.webm$/i.test(name)) return "video/webm";
  if (/\.mov$/i.test(name)) return "video/quicktime";
  return "video/mp4";
}

async function proxyDriveVideo(
  request: NextRequest,
  context: { params: Promise<{ fileId: string; name: string }> },
  method: "GET" | "HEAD",
) {
  const { fileId, name } = await context.params;
  if (!/^[A-Za-z0-9_-]{10,64}$/.test(fileId) || !/^[A-Za-z0-9_.-]+\.(?:mp4|webm|mov)$/i.test(name)) {
    return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  }

  const upstreamUrl = `https://drive.usercontent.google.com/download?id=${encodeURIComponent(fileId)}&export=download&confirm=t`;
  const reqHeaders = new Headers({ "User-Agent": "Mozilla/5.0" });
  const range = request.headers.get("range");
  if (range) reqHeaders.set("Range", range);

  try {
    const upstream = await fetch(upstreamUrl, {
      method,
      headers: reqHeaders,
      redirect: "follow",
      signal: AbortSignal.timeout(120_000),
    });
    if (!upstream.ok && upstream.status !== 206) {
      return new Response(null, { status: 502, headers: { "Cache-Control": "no-store" } });
    }

    const rawType = (upstream.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    const contentType = ALLOWED_VIDEO_TYPES.has(rawType)
      ? rawType
      : rawType === "application/octet-stream" || !rawType
        ? mimeForFilename(name)
        : "";
    if (!contentType) {
      return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
    }

    const headers = new Headers({
      "Content-Type": contentType,
      "Accept-Ranges": upstream.headers.get("accept-ranges") ?? "bytes",
      "Cache-Control": "public, max-age=86400",
      "X-Content-Type-Options": "nosniff",
    });
    const contentLength = upstream.headers.get("content-length");
    if (contentLength) headers.set("Content-Length", contentLength);
    const contentRange = upstream.headers.get("content-range");
    if (contentRange) headers.set("Content-Range", contentRange);

    return new Response(method === "HEAD" ? null : upstream.body, {
      status: upstream.status === 206 ? 206 : 200,
      headers,
    });
  } catch {
    return new Response(null, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ fileId: string; name: string }> },
) {
  return proxyDriveVideo(request, context, "GET");
}

export async function HEAD(
  request: NextRequest,
  context: { params: Promise<{ fileId: string; name: string }> },
) {
  return proxyDriveVideo(request, context, "HEAD");
}
