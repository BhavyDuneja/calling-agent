import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

// Bulk approve all PENDING products
export async function POST(req: NextRequest) {
  try {
    let userId: string | undefined;

    // Allow in development mode for easier setup
    if (process.env.NODE_ENV === "production") {
      const session = await auth();
      if (!session?.user || (session.user.role !== "ADMIN" && session.user.role !== "SUPER_ADMIN")) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      userId = session.user.id;
    }

    // Update all pending products to approved
    const result = await db.product.updateMany({
      where: {
        status: "PENDING",
      },
      data: {
        status: "APPROVED",
        approvedAt: new Date(),
        approvedBy: userId || "system",
      },
    });

    return NextResponse.json({
      success: true,
      approvedCount: result.count,
      message: `Approved ${result.count} products`,
    });
  } catch (error: any) {
    console.error("Bulk approve error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to approve products" },
      { status: 500 }
    );
  }
}
