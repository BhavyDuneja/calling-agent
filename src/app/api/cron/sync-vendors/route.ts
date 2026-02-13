import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getVendorAdapter } from "@/lib/vendors";
import { calculateListingPrice } from "@/lib/pricing";

// This endpoint is called by Vercel Cron or external cron service
// Configure in vercel.json:
// {
//   "crons": [{
//     "path": "/api/cron/sync-vendors",
//     "schedule": "0 */6 * * *"
//   }]
// }

export async function GET(request: NextRequest) {
  try {
    // Verify cron secret (optional security)
    const authHeader = request.headers.get("authorization");
    const cronSecret = process.env.CRON_SECRET;

    // Allow in development without secret
    if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
      if (process.env.NODE_ENV === "production") {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
    }

    // Get all active vendors
    const vendors = await db.vendor.findMany({
      where: { isActive: true },
    });

    const results = [];

    for (const vendor of vendors) {
      try {
        const adapter = getVendorAdapter(vendor.type as any);
        if (!adapter) {
          results.push({
            vendor: vendor.name,
            status: "skipped",
            reason: "No adapter available",
          });
          continue;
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
          // Use searchProducts instead of fetchProducts
          const searchResult = await adapter.searchProducts({
            page: 1,
            pageSize: 50, // Sync up to 50 products
          });

          const products = searchResult.products;

          if (products.length === 0) {
            await db.vendorSyncLog.update({
              where: { id: syncLog.id },
              data: {
                status: "COMPLETED",
                productsAdded: 0,
                productsUpdated: 0,
                errorMessage: "No products found",
                completedAt: new Date(),
              },
            });

            results.push({
              vendor: vendor.name,
              status: "success",
              message: "No products found",
            });
            continue;
          }

          const defaultCategory = await db.category.findFirst({
            where: { isActive: true },
          });

          if (!defaultCategory) {
            throw new Error("No categories found");
          }

          for (const product of products) {
            try {
              const listingPrice = calculateListingPrice(product.price);

              const existing = await db.product.findFirst({
                where: {
                  vendorId: vendor.id,
                  vendorSku: product.vendorSku,
                },
              });

              if (existing) {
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
                const baseSlug = product.name
                  .toLowerCase()
                  .replace(/[^a-z0-9]+/g, "-")
                  .replace(/^-|-$/g, "")
                  .substring(0, 50);
                const slug = `${baseSlug}-${Date.now()}-${added}`;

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
                    status: "PENDING",
                  },
                });
                added++;
              }
            } catch (error) {
              console.error(`Failed to process product:`, error);
              failed++;
            }
          }

          await db.vendorSyncLog.update({
            where: { id: syncLog.id },
            data: {
              status: failed > 0 ? "PARTIAL" : "COMPLETED",
              productsAdded: added,
              productsUpdated: updated,
              errorMessage: failed > 0 ? `${failed} products failed` : null,
              completedAt: new Date(),
            },
          });

          // Update vendor last synced time
          await db.vendor.update({
            where: { id: vendor.id },
            data: { lastSyncedAt: new Date() },
          });

          results.push({
            vendor: vendor.name,
            status: "success",
            added,
            updated,
            failed,
          });
        } catch (error: any) {
          await db.vendorSyncLog.update({
            where: { id: syncLog.id },
            data: {
              status: "FAILED",
              errorMessage: error.message,
              completedAt: new Date(),
            },
          });

          results.push({
            vendor: vendor.name,
            status: "failed",
            error: error.message,
          });
        }
      } catch (error: any) {
        results.push({
          vendor: vendor.name,
          status: "error",
          error: error.message,
        });
      }
    }

    return NextResponse.json({
      success: true,
      timestamp: new Date().toISOString(),
      results,
    });
  } catch (error: any) {
    console.error("Cron sync error:", error);
    return NextResponse.json(
      { error: error.message || "Sync failed" },
      { status: 500 }
    );
  }
}
