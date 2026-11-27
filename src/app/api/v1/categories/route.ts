import { apiError, apiOk } from "@/lib/api-response";
import { getNavigationCategories } from "@/server/services/catalogue.service";

export async function GET() {
  try {
    const categories = await getNavigationCategories();
    return apiOk({ categories });
  } catch (err) {
    return apiError(err);
  }
}
