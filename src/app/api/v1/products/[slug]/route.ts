import { NextRequest } from "next/server";
import { apiError, apiOk, AppError } from "@/lib/api-response";
import { getProductBySlug } from "@/server/services/catalogue.service";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const product = await getProductBySlug(slug);
    if (!product) {
      throw new AppError(404, "PRODUCT_NOT_FOUND", "Product not found.");
    }
    return apiOk({ product });
  } catch (err) {
    return apiError(err);
  }
}
