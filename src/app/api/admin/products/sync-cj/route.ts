import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { createCJAdapter } from "@/lib/vendors/cj-adapter";
import { calculateListingPrice } from "@/lib/pricing";

// Category mapping from CJ to our categories
const categoryMapping: Record<string, string> = {
  "Electronics": "electronics-gadgets",
  "Computer & Office": "electronics-gadgets",
  "Phones & Telecommunications": "electronics-gadgets",
  "Consumer Electronics": "electronics-gadgets",
  "Women's Clothing": "fashion-apparel",
  "Men's Clothing": "fashion-apparel",
  "Women's Shoes": "fashion-apparel",
  "Men's Shoes": "fashion-apparel",
  "Mother & Kids": "baby-kids",
  "Toys & Hobbies": "baby-kids",
  "Beauty & Health": "beauty-personal-care",
  "Hair Extensions & Wigs": "beauty-personal-care",
  "Home & Garden": "home-living",
  "Home Improvement": "home-living",
  "Furniture": "home-living",
  "Lights & Lighting": "home-living",
  "Sports & Entertainment": "health-fitness",
  "Automobiles & Motorcycles": "automotive",
  "Jewelry & Accessories": "fashion-apparel",
  "Watches": "fashion-apparel",
  "Luggage & Bags": "fashion-apparel",
  "Security & Protection": "electronics-gadgets",
  "Tools": "home-living",
  "Pet Products": "pet-supplies",
  "Office & School Supplies": "office-stationery",
};

export async function POST(request: NextRequest) {
  try {
    // Check admin auth
    const session = await auth();
    if (!session?.user || (session.user.role !== "ADMIN" && session.user.role !== "SUPER_ADMIN")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { keyword, category, limit = 20 } = await request.json();

    // Check if CJ credentials are configured
    if (!process.env.CJ_API_KEY || !process.env.CJ_EMAIL) {
      return NextResponse.json(
        {
          error: "CJDropshipping API not configured",
          message: "Please set CJ_API_KEY and CJ_EMAIL environment variables"
        },
        { status: 400 }
      );
    }

    const cjAdapter = createCJAdapter();

    // Test connection
    const connected = await cjAdapter.testConnection();
    if (!connected) {
      return NextResponse.json(
        { error: "Failed to connect to CJDropshipping API" },
        { status: 500 }
      );
    }

    // Fetch products from CJ
    const result = await cjAdapter.searchProducts({
      keyword,
      category,
      pageSize: limit,
    });

    // Get or create CJ vendor
    let vendor = await db.vendor.findFirst({
      where: { type: "CJ_DROPSHIPPING" },
    });

    if (!vendor) {
      vendor = await db.vendor.create({
        data: {
          name: "CJDropshipping",
          type: "CJ_DROPSHIPPING",
          apiEndpoint: "https://developers.cjdropshipping.com/api2.0/v1",
          isActive: true,
        },
      });
    }

    // Import products
    const imported: string[] = [];
    const skipped: string[] = [];
    const errors: string[] = [];

    for (const product of result.products) {
      try {
        // Check if product already exists
        const existing = await db.product.findFirst({
          where: {
            OR: [
              { vendorProductId: product.vendorProductId },
              { vendorSku: product.vendorSku },
            ],
          },
        });

        if (existing) {
          skipped.push(product.name);
          continue;
        }

        // Map category
        const categorySlug = categoryMapping[product.category] || "electronics-gadgets";
        const dbCategory = await db.category.findUnique({
          where: { slug: categorySlug },
        });

        if (!dbCategory) {
          errors.push(`${product.name}: Category not found (${product.category})`);
          continue;
        }

        // Calculate listing price
        const listingPrice = calculateListingPrice(product.price);

        // Create product
        await db.product.create({
          data: {
            name: product.name,
            slug: product.vendorSku.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
            description: product.description || `${product.name} - High quality product from CJDropshipping`,
            vendorSku: product.vendorSku,
            vendorProductId: product.vendorProductId,
            vendorPrice: product.price,
            listingPrice: listingPrice,
            compareAtPrice: Math.ceil(listingPrice * 1.25), // 25% higher compare price
            stockQuantity: product.stock,
            images: product.images,
            specifications: product.specifications,
            categoryId: dbCategory.id,
            vendorId: vendor.id,
            status: "PENDING", // Needs admin approval
          },
        });

        imported.push(product.name);
      } catch (err) {
        errors.push(`${product.name}: ${err instanceof Error ? err.message : "Unknown error"}`);
      }
    }

    return NextResponse.json({
      success: true,
      imported: imported.length,
      skipped: skipped.length,
      errors: errors.length,
      details: {
        imported,
        skipped,
        errors,
      },
    });
  } catch (error) {
    console.error("CJ sync error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Sync failed" },
      { status: 500 }
    );
  }
}

// GET endpoint to fetch products preview without importing
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user.role !== "ADMIN" && session.user.role !== "SUPER_ADMIN")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const keyword = searchParams.get("keyword") || "";
    const limit = parseInt(searchParams.get("limit") || "10");

    if (!process.env.CJ_API_KEY || !process.env.CJ_EMAIL) {
      return NextResponse.json(
        {
          error: "CJDropshipping API not configured",
          products: [],
        },
        { status: 400 }
      );
    }

    const cjAdapter = createCJAdapter();
    const result = await cjAdapter.searchProducts({
      keyword,
      pageSize: limit,
    });

    // Add calculated listing prices
    const productsWithPrices = result.products.map((p) => ({
      ...p,
      listingPrice: calculateListingPrice(p.price),
    }));

    return NextResponse.json({
      products: productsWithPrices,
      total: result.total,
    });
  } catch (error) {
    console.error("CJ fetch error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Fetch failed", products: [] },
      { status: 500 }
    );
  }
}
