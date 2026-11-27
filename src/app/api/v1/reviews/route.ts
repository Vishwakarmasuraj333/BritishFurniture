import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { apiError, apiOk, AppError } from "@/lib/api-response";
import { requireAuthenticatedUser, verifySameOriginRequest } from "@/lib/auth";
import { reviewCreateSchema } from "@/lib/validation/schemas";

export async function POST(req: NextRequest) {
  try {
    await verifySameOriginRequest();
    const user = await requireAuthenticatedUser();
    const parsed = reviewCreateSchema.parse(await req.json());

    const product = await db.product.findUnique({ where: { id: parsed.productId } });
    if (!product || product.status !== "PUBLISHED") {
      throw new AppError(404, "PRODUCT_NOT_FOUND", "Product not found.");
    }

    const purchasedOrder = await db.order.findFirst({
      where: {
        userId: user.id,
        paymentStatus: "PAID",
        items: { some: { productId: product.id } },
      },
      select: { id: true },
    });

    const review = await db.review.create({
      data: {
        productId: product.id,
        userId: user.id,
        authorName: parsed.authorName ?? `${user.firstName} ${user.lastName.charAt(0)}.`,
        rating: parsed.rating,
        title: parsed.title,
        body: parsed.body,
        isVerifiedPurchase: Boolean(purchasedOrder),
        status: "PENDING",
      },
    });

    return apiOk(
      {
        review,
        message: "Thank you. Your review has been submitted for moderation.",
      },
      201
    );
  } catch (err) {
    return apiError(err);
  }
}
