import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { apiError, apiOk, AppError } from "@/lib/api-response";
import { requireAuthenticatedUser, verifySameOriginRequest } from "@/lib/auth";
import { addressSchema } from "@/lib/validation/schemas";

export async function GET() {
  try {
    const user = await requireAuthenticatedUser();
    const addresses = await db.address.findMany({
      where: { userId: user.id },
      orderBy: [{ isDefaultShipping: "desc" }, { createdAt: "desc" }],
    });
    return apiOk({ addresses });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    await verifySameOriginRequest();
    const user = await requireAuthenticatedUser();
    const parsed = addressSchema.parse(await req.json());

    const created = await db.$transaction(async (tx) => {
      if (parsed.isDefaultShipping) {
        await tx.address.updateMany({
          where: { userId: user.id },
          data: { isDefaultShipping: false },
        });
      }
      if (parsed.isDefaultBilling) {
        await tx.address.updateMany({
          where: { userId: user.id },
          data: { isDefaultBilling: false },
        });
      }
      return tx.address.create({
        data: {
          userId: user.id,
          label: parsed.label || "Office",
          recipientName: parsed.recipientName,
          company: parsed.company || null,
          line1: parsed.line1,
          line2: parsed.line2 || null,
          city: parsed.city,
          county: parsed.county || null,
          postcode: parsed.postcode.toUpperCase(),
          country: parsed.country,
          phone: parsed.phone || null,
          isDefaultShipping: parsed.isDefaultShipping ?? false,
          isDefaultBilling: parsed.isDefaultBilling ?? false,
        },
      });
    });

    return apiOk({ address: created }, 201);
  } catch (err) {
    return apiError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await verifySameOriginRequest();
    const user = await requireAuthenticatedUser();
    const id = req.nextUrl.searchParams.get("id");
    if (!id) {
      throw new AppError(400, "MISSING_ID", "Address id is required.");
    }
    const existing = await db.address.findUnique({ where: { id } });
    if (!existing || existing.userId !== user.id) {
      throw new AppError(404, "ADDRESS_NOT_FOUND", "Address not found.");
    }
    await db.address.delete({ where: { id } });
    return apiOk({ deleted: true });
  } catch (err) {
    return apiError(err);
  }
}
