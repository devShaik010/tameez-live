import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp, { type Metadata } from "sharp";
import {
  assertSameOrigin,
  requireAdmin,
  handle,
  ok,
  ApiError,
  rateLimit,
} from "@/server/http";
import { query } from "@/server/db";
export const runtime = "nodejs";
export const POST = handle(async (request: Request) => {
  assertSameOrigin(request);
  const admin = await requireAdmin(request);
  await rateLimit(request, "media-upload", 100, 3600, admin.id);
  const limit = 8 * 1024 * 1024;
  if (Number(request.headers.get("content-length") || 0) > limit)
    throw new ApiError(413, "Images must be smaller than 8 MB");
  const reader = request.body?.getReader();
  if (!reader) throw new ApiError(400, "Choose an image");
  let size = 0;
  const chunks: Uint8Array[] = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      throw new ApiError(413, "Images must be smaller than 8 MB");
    }
    chunks.push(value);
  }
  const form = await new Response(Buffer.concat(chunks), {
    headers: { "Content-Type": request.headers.get("content-type") || "" },
  })
    .formData()
    .catch(() => {
      throw new ApiError(400, "Invalid image upload");
    });
  const file = form.get("file");
  if (!(file instanceof File)) throw new ApiError(400, "Choose an image");
  const buffer = Buffer.from(await file.arrayBuffer());
  let output: Buffer, info: Metadata;
  try {
    const image = sharp(buffer, { limitInputPixels: 24_000_000 });
    info = await image.metadata();
    if (!["jpeg", "png", "webp", "avif", "heif"].includes(info.format || ""))
      throw new Error("Unsupported image");
    output = await image
      .rotate()
      .resize({
        width: 2000,
        height: 2000,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 88 })
      .toBuffer();
  } catch {
    throw new ApiError(
      400,
      "Use a valid JPEG, PNG, WebP or AVIF image under 24 megapixels",
    );
  }
  const filename = `${randomUUID()}.webp`;
  const directory = path.join(process.cwd(), "uploads");
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, filename), output, {
    flag: "wx",
    mode: 0o640,
  });
  await query(
    "INSERT INTO audit_logs(actor_id,action,entity_type,entity_id,metadata) VALUES($1,'media.uploaded','media',$2,$3::jsonb)",
    [
      admin.id,
      filename,
      JSON.stringify({
        bytes: output.length,
        width: info.width,
        height: info.height,
      }),
    ],
  );
  return ok({ url: `/media/${filename}`, bytes: output.length }, 201);
});
