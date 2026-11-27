import { NextRequest } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { apiError, apiOk, AppError } from "@/lib/api-response";
import { requireStaffPermission, verifySameOriginRequest } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_SIGNATURES: Array<{
  mime: string;
  ext: string;
  check: (buf: Buffer) => boolean;
}> = [
  {
    mime: "image/jpeg",
    ext: "jpg",
    check: (b) => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  },
  {
    mime: "image/png",
    ext: "png",
    check: (b) =>
      b.length >= 8 &&
      b[0] === 0x89 &&
      b[1] === 0x50 &&
      b[2] === 0x4e &&
      b[3] === 0x47,
  },
  {
    mime: "image/webp",
    ext: "webp",
    check: (b) =>
      b.length >= 12 &&
      b.subarray(0, 4).toString("ascii") === "RIFF" &&
      b.subarray(8, 12).toString("ascii") === "WEBP",
  },
];

export async function POST(req: NextRequest) {
  try {
    await verifySameOriginRequest();
    await requireStaffPermission(PERMISSIONS.PRODUCTS_WRITE);

    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      throw new AppError(400, "MISSING_FILE", "Please select an image file to upload.");
    }

    if (file.size === 0 || file.size > MAX_FILE_BYTES) {
      throw new AppError(
        400,
        "INVALID_FILE_SIZE",
        "Image file must be between 1 byte and 5 MB."
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const matched = ALLOWED_SIGNATURES.find((sig) => sig.check(buffer));
    if (!matched) {
      throw new AppError(
        400,
        "INVALID_IMAGE_TYPE",
        "Only valid JPEG, PNG, or WebP images are permitted."
      );
    }

    const fileName = `${crypto.randomUUID()}.${matched.ext}`;
    const uploadDir = path.join(process.cwd(), "public", "uploads");
    await fs.mkdir(uploadDir, { recursive: true });
    await fs.writeFile(path.join(uploadDir, fileName), buffer);

    return apiOk(
      {
        url: `/uploads/${fileName}`,
        mime: matched.mime,
        size: buffer.length,
      },
      201
    );
  } catch (err) {
    return apiError(err);
  }
}
