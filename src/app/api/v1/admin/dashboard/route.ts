import { db } from "@/lib/db";
import { apiError, apiOk } from "@/lib/api-response";
import { requireStaffPermission } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";

export async function GET() {
  try {
    await requireStaffPermission(PERMISSIONS.DASHBOARD_VIEW);

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setUTCHours(0, 0, 0, 0);
    sevenDaysAgo.setUTCDate(sevenDaysAgo.getUTCDate() - 6);

    const [
      ordersByStatusRaw,
      paidOrdersAgg,
      refundsAgg,
      recentOrders,
      recentPaidOrders,
      paidOrderItems,
      inventories,
      pendingEnquiriesCount,
      pendingReturnsCount,
      pendingReviewsCount,
      recentAuditLogs,
    ] = await Promise.all([
      db.order.groupBy({
        by: ["status"],
        _count: { id: true },
      }),
      db.order.aggregate({
        where: {
          paymentStatus: { in: ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"] },
          status: { not: "CANCELLED" },
        },
        _sum: { totalPence: true },
        _count: { id: true },
      }),
      db.refund.aggregate({
        where: { status: "SUCCEEDED" },
        _sum: { amountPence: true },
      }),
      db.order.findMany({
        orderBy: { createdAt: "desc" },
        take: 6,
        select: {
          id: true,
          orderNumber: true,
          customerName: true,
          guestEmail: true,
          status: true,
          paymentStatus: true,
          totalPence: true,
          createdAt: true,
        },
      }),
      db.order.findMany({
        where: {
          createdAt: { gte: sevenDaysAgo },
          paymentStatus: { in: ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"] },
          status: { not: "CANCELLED" },
        },
        select: { createdAt: true, totalPence: true },
      }),
      db.orderItem.findMany({
        where: {
          order: {
            paymentStatus: { in: ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"] },
            status: { not: "CANCELLED" },
          },
        },
        select: {
          lineTotalPence: true,
          quantity: true,
          product: { select: { category: { select: { name: true } } } },
        },
      }),
      db.inventory.findMany({
        include: {
          product: { select: { id: true, name: true, sku: true, status: true } },
          variant: { select: { id: true, name: true, sku: true } },
        },
      }),
      db.enquiry.count({ where: { status: { in: ["NEW", "IN_PROGRESS"] } } }),
      db.returnRequest.count({ where: { status: "REQUESTED" } }),
      db.review.count({ where: { status: "PENDING" } }),
      db.auditLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 8,
        include: {
          actor: { select: { firstName: true, lastName: true, email: true } },
        },
      }),
    ]);

    const publishedInv = inventories.filter((i) => i.product.status === "PUBLISHED");
    let healthyCount = 0;
    let lowCount = 0;
    let outCount = 0;
    const lowStockItems: Array<{
      id: string;
      productId: string;
      productName: string;
      sku: string;
      variantName: string | null;
      availableStock: number;
      lowStockThreshold: number;
    }> = [];

    for (const inv of publishedInv) {
      const available = Math.max(0, inv.quantityOnHand - inv.quantityReserved);
      if (available === 0) {
        outCount += 1;
      } else if (available <= inv.lowStockThreshold) {
        lowCount += 1;
      } else {
        healthyCount += 1;
      }

      if (available <= inv.lowStockThreshold) {
        lowStockItems.push({
          id: inv.id,
          productId: inv.productId,
          productName: inv.product.name,
          sku: inv.variant?.sku ?? inv.product.sku,
          variantName: inv.variant?.name ?? null,
          availableStock: available,
          lowStockThreshold: inv.lowStockThreshold,
        });
      }
    }

    // Build 7-day real revenue series in UTC so order timestamps align across timezones
    const dayMap = new Map<string, { revenuePence: number; orders: number }>();
    for (let i = 0; i < 7; i++) {
      const d = new Date(sevenDaysAgo);
      d.setUTCDate(sevenDaysAgo.getUTCDate() + i);
      const key = d.toISOString().slice(0, 10);
      dayMap.set(key, { revenuePence: 0, orders: 0 });
    }
    for (const o of recentPaidOrders) {
      const key = o.createdAt.toISOString().slice(0, 10);
      const curr = dayMap.get(key);
      if (curr) {
        curr.revenuePence += o.totalPence;
        curr.orders += 1;
      }
    }
    const dailyRevenueSeries = Array.from(dayMap.entries()).map(([date, val]) => ({
      date,
      label: new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", {
        weekday: "short",
        day: "numeric",
      }),
      revenuePence: val.revenuePence,
      orders: val.orders,
    }));

    // Real category sales breakdown
    const catMap = new Map<string, { revenuePence: number; units: number }>();
    for (const item of paidOrderItems) {
      const catName = item.product?.category?.name ?? "Other";
      const curr = catMap.get(catName) ?? { revenuePence: 0, units: 0 };
      curr.revenuePence += item.lineTotalPence;
      curr.units += item.quantity;
      catMap.set(catName, curr);
    }
    const categoryRevenue = Array.from(catMap.entries())
      .map(([name, val]) => ({ name, ...val }))
      .sort((a, b) => b.revenuePence - a.revenuePence)
      .slice(0, 6);

    const grossPaidOrderValuePence = paidOrdersAgg._sum.totalPence ?? 0;
    const totalRefundedPence = refundsAgg._sum.amountPence ?? 0;
    const netRevenuePence = Math.max(0, grossPaidOrderValuePence - totalRefundedPence);

    return apiOk({
      kpis: {
        grossPaidOrderValuePence,
        totalRefundedPence,
        netRevenuePence,
        paidOrderCount: paidOrdersAgg._count.id,
        revenueRule:
          "Net revenue equals gross settled non-cancelled orders minus succeeded refunds.",
        pendingEnquiriesCount,
        pendingReturnsCount,
        pendingReviewsCount,
        lowStockCount: lowStockItems.length,
      },
      ordersByStatus: ordersByStatusRaw.map((row) => ({
        status: row.status,
        count: row._count.id,
      })),
      dailyRevenueSeries,
      categoryRevenue,
      stockHealth: {
        healthy: healthyCount,
        low: lowCount,
        outOfStock: outCount,
      },
      recentOrders,
      lowStockItems: lowStockItems.slice(0, 10),
      recentAuditLogs,
    });
  } catch (err) {
    return apiError(err);
  }
}
