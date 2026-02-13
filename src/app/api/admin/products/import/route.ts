import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { calculateListingPrice } from "@/lib/pricing";

interface VendorProduct {
  vendorSku: string;
  vendorProductId: string;
  name: string;
  description: string;
  price: number;
  stock: number;
  images: string[];
  category: string;
  specifications?: Record<string, string>;
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user || (session.user.role !== "ADMIN" && session.user.role !== "SUPER_ADMIN")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { product }: { product: VendorProduct } = await req.json();

    if (!product || !product.vendorSku) {
      return NextResponse.json({ error: "Product data required" }, { status: 400 });
    }

    // Get CJ vendor
    const vendor = await db.vendor.findFirst({
      where: { type: "CJ_DROPSHIPPING" },
    });

    if (!vendor) {
      return NextResponse.json(
        { error: "CJDropshipping vendor not found. Please create a vendor first." },
        { status: 400 }
      );
    }

    // Check if product already exists
    const existing = await db.product.findFirst({
      where: {
        vendorId: vendor.id,
        vendorSku: product.vendorSku,
      },
    });

    if (existing) {
      return NextResponse.json(
        { error: "Product already imported", productId: existing.id },
        { status: 409 }
      );
    }

    // Get default category
    let category = await db.category.findFirst({
      where: {
        isActive: true,
        name: { contains: product.category, mode: "insensitive" },
      },
    });

    if (!category) {
      category = await db.category.findFirst({
        where: { isActive: true },
      });
    }

    if (!category) {
      return NextResponse.json(
        { error: "No categories found. Please create categories first." },
        { status: 400 }
      );
    }

    // Calculate listing price
    const listingPrice = calculateListingPrice(product.price);

    // Generate slug
    const baseSlug = product.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .substring(0, 50);
    const slug = `${baseSlug}-${Date.now()}`;

    // Create product
    const newProduct = await db.product.create({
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

    return NextResponse.json({
      success: true,
      productId: newProduct.id,
      message: "Product imported successfully. It will appear in the Pending Products queue.",
    });
  } catch (error: any) {
    console.error("Product import error:", error);
    return NextResponse.json(
      { error: error.message || "Import failed" },
      { status: 500 }
    );
  }
}
