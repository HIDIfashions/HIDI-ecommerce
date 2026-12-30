import { DefaultAzureCredential } from "@azure/identity";
import { BlobServiceClient } from "@azure/storage-blob";

let service: BlobServiceClient | undefined;
export function productMediaContainer() {
  const account = process.env.AZURE_STORAGE_ACCOUNT?.trim() ?? "";
  if (!/^[a-z0-9]{3,24}$/.test(account)) throw new Error("AZURE_STORAGE_ACCOUNT is not configured");
  service ??= new BlobServiceClient(`https://${account}.blob.core.windows.net`, new DefaultAzureCredential());
  return service.getContainerClient("product-media");
}

function azurePublicBaseUrl() {
  const base = process.env.MEDIA_PUBLIC_BASE_URL?.replace(/\/$/, "");
  if (!base || !base.startsWith("https://")) {
    throw new Error("MEDIA_PUBLIC_BASE_URL must be an HTTPS media origin");
  }
  return base;
}

export function azureVideoBlockId(partNumber: number): string {
  if (!Number.isInteger(partNumber) || partNumber < 1 || partNumber > 10_000) {
    throw new Error("Invalid Azure video block number");
  }
  return Buffer.from(`part-${String(partNumber).padStart(6, "0")}`, "utf8").toString("base64");
}

function isAllowedBlockMediaKey(key: string): boolean {
  return (
    /^products\/(?:variants|reviews)\/[a-z0-9_-]+\/[a-z0-9_.-]+\.(?:jpg|jpeg|png|webp|avif|mp4|webm|mov)$/i.test(key) &&
    !key.includes("..")
  );
}

export async function stageAzureVideoBlock(key: string, partNumber: number, bytes: Buffer) {
  if (!isAllowedBlockMediaKey(key)) {
    throw new Error("Invalid product media key");
  }
  if (bytes.length < 1 || bytes.length > 12 * 1024 * 1024) {
    throw new Error("Invalid video chunk size");
  }
  const blockId = azureVideoBlockId(partNumber);
  const blob = productMediaContainer().getBlockBlobClient(key);
  await blob.stageBlock(blockId, bytes, bytes.length);
  return { partNumber, etag: blockId };
}

export async function commitAzureVideoBlocks(key: string, partNumbers: number[], contentType: string) {
  if (!isAllowedBlockMediaKey(key)) {
    throw new Error("Invalid product media key");
  }
  const sorted = [...new Set(partNumbers)].sort((a, b) => a - b);
  if (!sorted.length) throw new Error("Missing uploaded video chunks");
  const base = azurePublicBaseUrl();
  const blob = productMediaContainer().getBlockBlobClient(key);
  await blob.commitBlockList(sorted.map(azureVideoBlockId), {
    blobHTTPHeaders: { blobContentType: contentType, blobCacheControl: "public, max-age=31536000, immutable" },
  });
  return { url: `${base}/${key}`, storagePath: `azure://product-media/${key}` };
}

export async function uploadProductImage(key: string, bytes: Buffer, contentType: string) {
  if (!key.startsWith("products/") || key.includes("..")) throw new Error("Invalid product image key");
  const base = azurePublicBaseUrl();
  const blob = productMediaContainer().getBlockBlobClient(key);
  try {
    await blob.uploadData(bytes, {
      conditions: { ifNoneMatch: "*" },
      blobHTTPHeaders: { blobContentType: contentType, blobCacheControl: "public, max-age=31536000, immutable" },
    });
  } catch (error) {
    const status = (error as { statusCode?: number })?.statusCode;
    if (!/^products\/variants\/[a-z0-9_-]+\/batch-[a-f0-9]{64}\.(?:jpg|png|webp|avif|mp4|webm|mov)$/.test(key) || ![409, 412].includes(status ?? 0)) throw error;
    const saved = await blob.getProperties();
    if (saved.contentLength !== bytes.length || saved.contentType !== contentType || !(await blob.downloadToBuffer(0, bytes.length)).equals(bytes)) {
      throw new Error("Saved batch image differs from this upload");
    }
  }
  return { url: `${base}/${key}`, storagePath: `azure://product-media/${key}` };
}
