import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getVendorAdapter } from "@/lib/vendors";
import { calculateListingPrice } from "@/lib/pricing";

// Max products per sync to avoid timeout (Vercel limit: 10s)
const MAX_PRODUCTS_PER_SYNC = 50;

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();

    if (!session?.user || (session.user.role !== "ADMIN" && session.user.role !== "SUPER_ADMIN")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    // Get optional search params from request body
    let keyword = "";
    let category = "";
    try {
      const body = await request.json();
      keyword = body.keyword || "";
      category = body.category || "";
    } catch {
      // No body provided, use defaults
    }

    // Get vendor
    const vendor = await db.vendor.findUnique({ where: { id } });
    if (!vendor) {
      return NextResponse.json({ error: "Vendor not found" }, { status: 404 });
    }

    // Get vendor adapter
    const adapter = getVendorAdapter(vendor.type);
    if (!adapter) {
      return NextResponse.json(
        { error: `Vendor adapter not found for ${vendor.type}. Check API credentials.` },
        { status: 400 }
      );
    }

    // Create sync log
    const syncLog = await db.vendorSyncLog.create({
      data: {
        vendorId: vendor.id,
        status: "RUNNING",
        syncType: "FULL",
        startedAt: new Date(),
      },
    });

    let added = 0;
    let updated = 0;
    let failed = 0;

    try {
      // Search products from vendor (with limit)
      const searchResult = await adapter.searchProducts({
        keyword: keyword || undefined,
        category: category || undefined,
        page: 1,
        pageSize: MAX_PRODUCTS_PER_SYNC,
      });

      const products = searchResult.products;

      if (products.length === 0) {
        await db.vendorSyncLog.update({
          where: { id: syncLog.id },
          data: {
            status: "COMPLETED",
            productsAdded: 0,
            productsUpdated: 0,
            productsFailed: 0,
            errorMessage: "No products found matching criteria",
          },
        });

        return NextResponse.json({
          success: true,
          added: 0,
          updated: 0,
          failed: 0,
          total: 0,
          message: "No products found. Try different search criteria.",
        });
      }

      // Get default category
      const defaultCategory = await db.category.findFirst({
        where: { isActive: true },
      });

      if (!defaultCategory) {
        throw new Error("No categories found. Please create categories first.");
      }

      // Process each product
      for (const product of products) {
        try {
          // Calculate listing price using pricing rules
          const listingPrice = calculateListingPrice(product.price);

          // Check if product exists
          const existing = await db.product.findFirst({
            where: {
              vendorId: vendor.id,
              vendorSku: product.vendorSku,
            },
          });

          if (existing) {
            // Update existing product
            await db.product.update({
              where: { id: existing.id },
              data: {
                name: product.name,
                description: product.description,
                vendorPrice: product.price,
                listingPrice,
                compareAtPrice: Math.ceil(listingPrice * 1.1),
                stockQuantity: product.stock,
                images: product.images,
                specifications: product.specifications || {},
              },
            });
            updated++;
          } else {
            // Create new product
            const slug = `${product.vendorSku}-${Date.now()}`.toLowerCase().replace(/[^a-z0-9-]/g, "-");

            await db.product.create({
              data: {
                name: product.name,
                slug,
                description: product.description,
                vendorId: vendor.id,
                vendorSku: product.vendorSku,
                vendorProductId: product.vendorProductId,
                vendorPrice: product.price,
                listingPrice,
                compareAtPrice: Math.ceil(listingPrice * 1.1),
                stockQuantity: product.stock,
                images: product.images,
                specifications: product.specifications || {},
                categoryId: defaultCategory.id,
                status: "PENDING", // Requires admin approval
              },
            });
            added++;
          }
        } catch (error) {
          console.error(`Failed to process product ${product.vendorSku}:`, error);
          failed++;
        }
      }

      // Update sync log
      await db.vendorSyncLog.update({
        where: { id: syncLog.id },
        data: {
          status: failed > 0 ? "PARTIAL" : "COMPLETED",
          productsAdded: added,
          productsUpdated: updated,
          errorMessage: failed > 0 ? `${failed} products failed to import` : null,
          completedAt: new Date(),
        },
      });

      return NextResponse.json({
        success: true,
        added,
        updated,
        failed,
        total: products.length,
        hasMore: searchResult.hasMore,
        message: searchResult.hasMore
          ? `Synced ${products.length} products. More available - run sync again or use search filters.`
          : `Synced all ${products.length} products.`,
      });
    } catch (error: any) {
      // Update sync log with error
      await db.vendorSyncLog.update({
        where: { id: syncLog.id },
        data: {
          status: "FAILED",
          errorMessage: error.message,
          completedAt: new Date(),
        },
      });

      throw error;
    }
  } catch (error: any) {
    console.error("Vendor sync error:", error);
    return NextResponse.json(
      { error: error.message || "Sync failed" },
      { status: 500 }
    );
  }
}
