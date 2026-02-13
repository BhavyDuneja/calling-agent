import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { verifyPaymentSignature } from "@/lib/razorpay";
import { getVendorAdapter } from "@/lib/vendors";
import { z } from "zod";

const verifySchema = z.object({
  razorpay_order_id: z.string(),
  razorpay_payment_id: z.string(),
  razorpay_signature: z.string(),
});

interface ShippingAddress {
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } =
      verifySchema.parse(body);

    // Verify signature
    const isValid = verifyPaymentSignature(
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature
    );

    if (!isValid) {
      return NextResponse.json(
        { error: "Invalid payment signature" },
        { status: 400 }
      );
    }

    // Find the payment and order
    const payment = await db.payment.findFirst({
      where: { razorpayOrderId: razorpay_order_id },
      include: {
        order: {
          include: {
            items: {
              include: {
                product: true,
                vendor: true,
              },
            },
          },
        },
      },
    });

    if (!payment) {
      return NextResponse.json({ error: "Payment not found" }, { status: 404 });
    }

    // Update payment status
    await db.payment.update({
      where: { id: payment.id },
      data: {
        razorpayPaymentId: razorpay_payment_id,
        razorpaySignature: razorpay_signature,
        status: "COMPLETED",
      },
    });

    // Update order status to CONFIRMED
    await db.order.update({
      where: { id: payment.orderId },
      data: {
        status: "CONFIRMED",
      },
    });

    // Reduce stock for each product
    for (const item of payment.order.items) {
      await db.product.update({
        where: { id: item.productId },
        data: {
          stockQuantity: {
            decrement: item.quantity,
          },
        },
      });
    }

    // Forward orders to vendors
    const shippingAddress = payment.order.shippingAddress as ShippingAddress;
    let allForwarded = true;
    let anyForwarded = false;

    for (const item of payment.order.items) {
      try {
        const adapter = getVendorAdapter(item.vendor.type as any);

        if (!adapter) {
          console.warn(`No adapter for vendor type: ${item.vendor.type}`);
          // Mark as failed but continue
          await db.orderItem.update({
            where: { id: item.id },
            data: { vendorStatus: "FAILED" },
          });
          allForwarded = false;
          continue;
        }

        // Place order with vendor
        const vendorOrder = await adapter.placeOrder({
          vendorProductId: item.product.vendorProductId || item.product.id,
          vendorSku: item.product.vendorSku || item.product.id,
          quantity: item.quantity,
          shippingAddress: {
            fullName: shippingAddress.fullName,
            phone: shippingAddress.phone,
            addressLine1: shippingAddress.addressLine1,
            addressLine2: shippingAddress.addressLine2,
            city: shippingAddress.city,
            state: shippingAddress.state,
            pincode: shippingAddress.pincode,
            country: shippingAddress.country || "IN",
          },
          internalOrderId: `${payment.order.orderNumber}-${item.id}`,
        });

        if (vendorOrder.success) {
          // Update order item with vendor order ID
          await db.orderItem.update({
            where: { id: item.id },
            data: {
              vendorOrderId: vendorOrder.vendorOrderId,
              vendorStatus: "ORDERED",
              trackingNumber: vendorOrder.trackingNumber,
              trackingUrl: vendorOrder.trackingUrl,
            },
          });
          anyForwarded = true;
        } else {
          console.error(`Vendor order failed for item ${item.id}: ${vendorOrder.error}`);
          await db.orderItem.update({
            where: { id: item.id },
            data: { vendorStatus: "FAILED" },
          });
          allForwarded = false;
        }
      } catch (error) {
        console.error(`Error forwarding order item ${item.id}:`, error);
        await db.orderItem.update({
          where: { id: item.id },
          data: { vendorStatus: "FAILED" },
        });
        allForwarded = false;
      }
    }

    // Update order status based on forwarding results
    if (anyForwarded) {
      await db.order.update({
        where: { id: payment.orderId },
        data: {
          status: "PROCESSING",
        },
      });
    }

    return NextResponse.json({
      success: true,
      message: "Payment verified successfully",
      orderId: payment.orderId,
      orderNumber: payment.order.orderNumber,
      vendorForwarding: {
        allForwarded,
        anyForwarded,
      },
    });
  } catch (error) {
    console.error("Payment verification error:", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request data" },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: "Failed to verify payment" },
      { status: 500 }
    );
  }
}
