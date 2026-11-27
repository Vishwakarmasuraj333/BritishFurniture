import { apiError, apiOk } from "@/lib/api-response";
import { destroyCurrentSession, verifySameOriginRequest } from "@/lib/auth";

export async function POST() {
  try {
    await verifySameOriginRequest();
    await destroyCurrentSession();
    return apiOk({ loggedOut: true });
  } catch (err) {
    return apiError(err);
  }
}
