import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getVendorAdapter } from "@/lib/vendors";

export async function POST(req: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user || (session.user.role !== "ADMIN" && session.user.role !== "SUPER_ADMIN")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { keyword, category, page = 1, pageSize = 20 } = await req.json();

    // Get CJ adapter
    const adapter = getVendorAdapter("CJ_DROPSHIPPING");
    if (!adapter) {
      return NextResponse.json(
        { error: "CJDropshipping adapter not configured. Check CJ_API_KEY and CJ_EMAIL in .env" },
        { status: 400 }
      );
    }

    // Search products
    const result = await adapter.searchProducts({
      keyword,
      category,
      page,
      pageSize,
    });

    return NextResponse.json(result);
  } catch (error: any) {
    console.error("Vendor search error:", error);

    // Handle rate limit errors
    if (error.message?.includes("Too Many") || error.message?.includes("rate limit")) {
      return NextResponse.json(
        { error: "CJ API rate limit exceeded. Please wait 5 minutes before trying again." },
        { status: 429 }
      );
    }

    return NextResponse.json(
      { error: error.message || "Search failed" },
      { status: 500 }
    );
  }
}
