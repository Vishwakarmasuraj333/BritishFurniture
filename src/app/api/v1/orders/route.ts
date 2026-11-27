import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { apiError, apiOk, AppError } from "@/lib/api-response";
import { getCurrentUser } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const orderNumber = req.nextUrl.searchParams.get("orderNumber")?.trim();
    const email = req.nextUrl.searchParams.get("email")?.trim().toLowerCase();

    // Guest or public order tracking lookup requires exact orderNumber + email pair
    if (orderNumber && email) {
      const order = await db.order.findFirst({
        where: { orderNumber, guestEmail: email },
        include: {
          items: true,
          shipments: true,
          statusHistory: { orderBy: { createdAt: "asc" } },
          payments: {
            select: {
              id: true,
              provider: true,
              status: true,
              amountPence: true,
              isTestTransaction: true,
              failureReason: true,
              createdAt: true,
            },
          },
        },
      });
      if (!order) {
        throw new AppError(
          404,
          "ORDER_NOT_FOUND",
          "No order matched that order number and email address."
        );
      }
      return apiOk({ order });
    }

    const user = await getCurrentUser();
    if (!user) {
      throw new AppError(401, "UNAUTHORIZED", "Sign in to view your order history.");
    }

    const orders = await db.order.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      include: {
        items: true,
        shipments: true,
        payments: {
          select: {
            id: true,
            status: true,
            provider: true,
            isTestTransaction: true,
          },
        },
      },
    });

    return apiOk({ orders });
  } catch (err) {
    return apiError(err);
  }
}
