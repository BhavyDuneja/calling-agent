import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getVendorAdapter } from "@/lib/vendors";

// Vercel Cron job to sync order status from vendors
// Add to vercel.json: { "crons": [{ "path": "/api/cron/sync-order-status", "schedule": "0 */6 * * *" }] }

export async function GET(req: NextRequest) {
  try {
    // Verify cron secret (for Vercel Cron)
    const authHeader = req.headers.get("authorization");
    if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      // Allow in development without secret
      if (process.env.NODE_ENV === "production") {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
    }

    console.log("Starting order status sync...");

    // Get all order items that need status updates
    const pendingItems = await db.orderItem.findMany({
      where: {
        vendorOrderId: { not: null },
        vendorStatus: {
          in: ["ORDERED", "PROCESSING", "SHIPPED"],
        },
      },
      include: {
        vendor: true,
        order: true,
      },
    });

    console.log(`Found ${pendingItems.length} items to check`);

    let updated = 0;
    let shipped = 0;
    let delivered = 0;
    let failed = 0;

    for (const item of pendingItems) {
      try {
        const adapter = getVendorAdapter(item.vendor.type as any);

        if (!adapter || !item.vendorOrderId) {
          continue;
        }

        // Get order status from vendor
        const status = await adapter.getOrderStatus(item.vendorOrderId);

        if (!status) {
          continue;
        }

        // Map vendor status to our status
        let vendorStatus: "PENDING" | "ORDERED" | "PROCESSING" | "SHIPPED" | "DELIVERED" | "CANCELLED" | "FAILED" = "PROCESSING";
        let shippedAt: Date | null = null;
        let deliveredAt: Date | null = null;

        switch (status.status) {
          case "pending":
            vendorStatus = "PENDING";
            break;
          case "processing":
            vendorStatus = "PROCESSING";
            break;
          case "shipped":
            vendorStatus = "SHIPPED";
            shippedAt = new Date();
            shipped++;
            break;
          case "delivered":
            vendorStatus = "DELIVERED";
            deliveredAt = new Date();
            delivered++;
            break;
          case "cancelled":
            vendorStatus = "CANCELLED";
            break;
        }

        // Update order item
        const updateData: any = {
          vendorStatus,
        };

        if (status.trackingNumber) {
          updateData.trackingNumber = status.trackingNumber;
        }

        if (status.trackingUrl) {
          updateData.trackingUrl = status.trackingUrl;
        }

        if (shippedAt && !item.shippedAt) {
          updateData.shippedAt = shippedAt;
        }

        if (deliveredAt && !item.deliveredAt) {
          updateData.deliveredAt = deliveredAt;
        }

        await db.orderItem.update({
          where: { id: item.id },
          data: updateData,
        });

        updated++;
      } catch (error) {
        console.error(`Error updating item ${item.id}:`, error);
        failed++;
      }
    }

    // Update order statuses based on item statuses
    const ordersToUpdate = await db.order.findMany({
      where: {
        status: { in: ["PROCESSING", "SHIPPED"] },
      },
      include: {
        items: true,
      },
    });

    for (const order of ordersToUpdate) {
      const allDelivered = order.items.every((item) => item.vendorStatus === "DELIVERED");
      const allShipped = order.items.every((item) =>
        ["SHIPPED", "DELIVERED"].includes(item.vendorStatus)
      );

      if (allDelivered && order.status !== "DELIVERED") {
        await db.order.update({
          where: { id: order.id },
          data: { status: "DELIVERED" },
        });
      } else if (allShipped && order.status !== "SHIPPED") {
        await db.order.update({
          where: { id: order.id },
          data: { status: "SHIPPED" },
        });
      }
    }

    console.log(`Order status sync complete: ${updated} updated, ${shipped} shipped, ${delivered} delivered, ${failed} failed`);

    return NextResponse.json({
      success: true,
      message: "Order status sync completed",
      stats: {
        checked: pendingItems.length,
        updated,
        shipped,
        delivered,
        failed,
      },
    });
  } catch (error) {
    console.error("Order status sync error:", error);
    return NextResponse.json(
      { error: "Failed to sync order status" },
      { status: 500 }
    );
  }
}
