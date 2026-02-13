import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getVendorAdapter } from "@/lib/vendors";
import { calculateListingPrice } from "@/lib/pricing";

// Auto-import trending products from CJ once daily
// Add to vercel.json: { "crons": [{ "path": "/api/cron/auto-import", "schedule": "0 6 * * *" }] }
// Runs at 6 AM UTC daily

// Keywords to search for trending products
const TRENDING_KEYWORDS = [
  "phone case",
  "earbuds",
  "smart watch",
  "led lights",
  "kitchen gadget",
  "beauty tool",
  "fitness band",
  "car accessories",
  "home decor",
  "pet supplies",
];

export async function GET(req: NextRequest) {
  try {
    // Verify cron secret (for Vercel Cron)
    const authHeader = req.headers.get("authorization");
    if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      if (process.env.NODE_ENV === "production") {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
    }

    console.log("Starting daily auto-import...");

    // Get CJ adapter
    const adapter = getVendorAdapter("CJ_DROPSHIPPING");
    if (!adapter) {
      return NextResponse.json(
        { error: "CJ adapter not configured" },
        { status: 400 }
      );
    }

    // Get CJ vendor
    const vendor = await db.vendor.findFirst({
      where: { type: "CJ_DROPSHIPPING" },
    });

    if (!vendor) {
      return NextResponse.json(
        { error: "CJ vendor not found" },
        { status: 400 }
      );
    }

    // Get default category
    const defaultCategory = await db.category.findFirst({
      where: { isActive: true },
    });

    if (!defaultCategory) {
      return NextResponse.json(
        { error: "No categories found" },
        { status: 400 }
      );
    }

    // Pick a random keyword for today
    const todayIndex = new Date().getDate() % TRENDING_KEYWORDS.length;
    const keyword = TRENDING_KEYWORDS[todayIndex];

    console.log(`Searching for: ${keyword}`);

    let added = 0;
    let skipped = 0;

    try {
      // Search products
      const result = await adapter.searchProducts({
        keyword,
        page: 1,
        pageSize: 20, // Import up to 20 products per day
      });

      console.log(`Found ${result.products.length} products`);

      for (const product of result.products) {
        try {
          // Check if already exists
          const existing = await db.product.findFirst({
            where: {
              vendorId: vendor.id,
              vendorSku: product.vendorSku,
            },
          });

          if (existing) {
            skipped++;
            continue;
          }

          // Find matching category
          let category = await db.category.findFirst({
            where: {
              isActive: true,
              name: { contains: product.category, mode: "insensitive" },
            },
          });

          if (!category) {
            category = defaultCategory;
          }

          // Calculate pricing
          const listingPrice = calculateListingPrice(product.price);

          // Generate slug
          const baseSlug = product.name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "")
            .substring(0, 50);
          const slug = `${baseSlug}-${Date.now()}-${added}`;

          // Create product (pending approval)
          await db.product.create({
            data: {
              name: product.name,
              slug,
              description: product.description || "",
              vendorId: vendor.id,
              vendorSku: product.vendorSku,
              vendorProductId: product.vendorProductId,
              vendorPrice: product.price,
              listingPrice,
              compareAtPrice: Math.ceil(listingPrice * 1.1),
              stockQuantity: product.stock,
              images: product.images || [],
              specifications: product.specifications || {},
              categoryId: category.id,
              status: "PENDING", // Requires admin approval
            },
          });

          added++;
        } catch (error) {
          console.error(`Failed to import ${product.vendorSku}:`, error);
        }
      }
    } catch (error: any) {
      console.error("Search failed:", error);
      return NextResponse.json(
        { error: error.message || "Search failed" },
        { status: 500 }
      );
    }

    console.log(`Auto-import complete: ${added} added, ${skipped} skipped`);

    return NextResponse.json({
      success: true,
      keyword,
      added,
      skipped,
      message: `Imported ${added} new products for "${keyword}"`,
    });
  } catch (error: any) {
    console.error("Auto-import error:", error);
    return NextResponse.json(
      { error: error.message || "Auto-import failed" },
      { status: 500 }
    );
  }
}
