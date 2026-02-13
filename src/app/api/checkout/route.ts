import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { createRazorpayOrder, getRazorpayConfig } from "@/lib/razorpay";
import { generateOrderNumber } from "@/lib/utils";
import { calculateShippingCost } from "@/lib/shipping";
import { z } from "zod";

const checkoutSchema = z.object({
  items: z.array(
    z.object({
      productId: z.string(),
      quantity: z.number().min(1),
    })
  ),
  shippingAddress: z.object({
    fullName: z.string().min(1),
    phone: z.string().min(10),
    addressLine1: z.string().min(1),
    addressLine2: z.string().optional(),
    city: z.string().min(1),
    state: z.string().min(1),
    pincode: z.string().min(6),
    country: z.string().default("India"),
  }),
  shippingMethod: z.enum(["standard", "express"]).default("standard"),
});

export async function POST(req: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json(
        { error: "Please login to checkout" },
        { status: 401 }
      );
    }

    const body = await req.json();
    const validatedData = checkoutSchema.parse(body);

    // Fetch products with vendor info
    const products = await db.product.findMany({
      where: {
        id: { in: validatedData.items.map((item) => item.productId) },
        status: "APPROVED",
      },
      include: {
        vendor: true,
      },
    });

    // Validate all products exist and are in stock
    const productMap = new Map(products.map((p) => [p.id, p]));

    for (const item of validatedData.items) {
      const product = productMap.get(item.productId);
      if (!product) {
        return NextResponse.json(
          { error: `Product not found: ${item.productId}` },
          { status: 400 }
        );
      }
      if (product.stockQuantity < item.quantity) {
        return NextResponse.json(
          { error: `Insufficient stock for: ${product.name}` },
          { status: 400 }
        );
      }
    }

    // Calculate totals
    let subtotal = 0;
    const orderItems = validatedData.items.map((item) => {
      const product = productMap.get(item.productId)!;
      const totalPrice = product.listingPrice.toNumber() * item.quantity;
      subtotal += totalPrice;

      return {
        productId: product.id,
        vendorId: product.vendorId,
        productName: product.name,
        productImage: (product.images as string[])[0] || null,
        quantity: item.quantity,
        unitPrice: product.listingPrice,
        totalPrice,
      };
    });

    // Calculate shipping cost
    const shippingAmount = calculateShippingCost(subtotal, validatedData.shippingMethod);
    const totalAmount = subtotal + shippingAmount;

    // Create order in database
    const orderNumber = generateOrderNumber();
    const order = await db.order.create({
      data: {
        orderNumber,
        userId: session.user.id,
        status: "PENDING",
        subtotal,
        shippingAmount,
        totalAmount,
        shippingAddress: validatedData.shippingAddress,
        items: {
          create: orderItems,
        },
      },
      include: {
        items: true,
      },
    });

    // Create Razorpay order
    const razorpayOrder = await createRazorpayOrder({
      amount: totalAmount,
      receipt: order.orderNumber,
      notes: {
        orderId: order.id,
        userId: session.user.id,
      },
    });

    // Create payment record
    await db.payment.create({
      data: {
        orderId: order.id,
        razorpayOrderId: razorpayOrder.id,
        amount: totalAmount,
        status: "PENDING",
      },
    });

    // Return Razorpay order details for frontend
    const config = getRazorpayConfig();

    return NextResponse.json({
      success: true,
      orderId: order.id,
      orderNumber: order.orderNumber,
      razorpay: {
        orderId: razorpayOrder.id,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency,
        ...config,
        prefill: {
          name: validatedData.shippingAddress.fullName,
          contact: validatedData.shippingAddress.phone,
          email: session.user.email,
        },
      },
    });
  } catch (error) {
    console.error("Checkout error:", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request data", details: error.errors },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: "Failed to process checkout" },
      { status: 500 }
    );
  }
}
