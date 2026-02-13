import { NextResponse } from "next/server";
import { db } from "@/lib/db";

// Debug endpoint to check products - only works in development
export async function GET() {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not available in production" }, { status: 403 });
  }

  const products = await db.product.findMany({
    take: 10,
    select: {
      id: true,
      name: true,
      status: true,
      stockQuantity: true,
      listingPrice: true,
    },
  });

  const counts = await db.product.groupBy({
    by: ["status"],
    _count: true,
  });

  return NextResponse.json({
    total: products.length,
    statusCounts: counts,
    sample: products,
  });
}
