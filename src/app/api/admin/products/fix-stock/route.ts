import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

// Fix products with 0 stock (common issue with CJ API not returning stock data)
export async function POST(req: NextRequest) {
  try {
    // Allow in development mode for easier setup
    if (process.env.NODE_ENV === "production") {
      const session = await auth();
      if (!session?.user || (session.user.role !== "ADMIN" && session.user.role !== "SUPER_ADMIN")) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
    }

    // Update all products with 0 stock to have default stock of 100
    // This is safe for dropshipping since vendor handles actual inventory
    const result = await db.product.updateMany({
      where: {
        stockQuantity: 0,
      },
      data: {
        stockQuantity: 100,
      },
    });

    return NextResponse.json({
      success: true,
      updatedCount: result.count,
      message: `Updated ${result.count} products to have stock of 100`,
    });
  } catch (error: any) {
    console.error("Fix stock error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fix stock" },
      { status: 500 }
    );
  }
}
