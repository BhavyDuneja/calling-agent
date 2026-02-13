/**
 * Database Seed Script
 *
 * Run with: npm run db:seed
 *
 * This script creates:
 * - Initial categories
 * - Admin user (for testing)
 * - Sample vendor (for testing)
 */

import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding database...");

  // Create Admin User
  const adminPassword = await bcrypt.hash("admin123", 12);
  const admin = await prisma.user.upsert({
    where: { email: "admin@dropshop.com" },
    update: {},
    create: {
      email: "admin@dropshop.com",
      name: "Admin User",
      passwordHash: adminPassword,
      role: "ADMIN",
      emailVerified: new Date(),
    },
  });
  console.log(`Created admin user: ${admin.email}`);

  // Create Categories
  const categories = [
    {
      name: "Electronics & Gadgets",
      slug: "electronics-gadgets",
      description: "Latest electronics and tech gadgets",
      sortOrder: 1,
    },
    {
      name: "Fashion & Apparel",
      slug: "fashion-apparel",
      description: "Trendy clothing and accessories",
      sortOrder: 2,
    },
    {
      name: "Beauty & Personal Care",
      slug: "beauty-personal-care",
      description: "Skincare, makeup, and personal care products",
      sortOrder: 3,
    },
    {
      name: "Home & Living",
      slug: "home-living",
      description: "Home decor and lifestyle products",
      sortOrder: 4,
    },
    {
      name: "Health & Fitness",
      slug: "health-fitness",
      description: "Health supplements and fitness equipment",
      sortOrder: 5,
    },
    {
      name: "Baby & Kids",
      slug: "baby-kids",
      description: "Products for babies and children",
      sortOrder: 6,
    },
    {
      name: "Sports & Outdoors",
      slug: "sports-outdoors",
      description: "Sports equipment and outdoor gear",
      sortOrder: 7,
    },
    {
      name: "Automotive",
      slug: "automotive",
      description: "Car accessories and automotive products",
      sortOrder: 8,
    },
    {
      name: "Pet Supplies",
      slug: "pet-supplies",
      description: "Products for pets and pet owners",
      sortOrder: 9,
    },
    {
      name: "Office & Stationery",
      slug: "office-stationery",
      description: "Office supplies and stationery",
      sortOrder: 10,
    },
  ];

  for (const category of categories) {
    await prisma.category.upsert({
      where: { slug: category.slug },
      update: category,
      create: category,
    });
  }
  console.log(`Created ${categories.length} categories`);

  // Create Sub-categories for Electronics
  const electronicsCategory = await prisma.category.findUnique({
    where: { slug: "electronics-gadgets" },
  });

  if (electronicsCategory) {
    const subCategories = [
      { name: "Mobile Accessories", slug: "mobile-accessories", sortOrder: 1 },
      { name: "Computer Peripherals", slug: "computer-peripherals", sortOrder: 2 },
      { name: "Smart Home", slug: "smart-home", sortOrder: 3 },
      { name: "Wearables", slug: "wearables", sortOrder: 4 },
    ];

    for (const sub of subCategories) {
      await prisma.category.upsert({
        where: { slug: sub.slug },
        update: { ...sub, parentId: electronicsCategory.id },
        create: { ...sub, parentId: electronicsCategory.id },
      });
    }
    console.log("Created electronics sub-categories");
  }

  // Create Sub-categories for Beauty
  const beautyCategory = await prisma.category.findUnique({
    where: { slug: "beauty-personal-care" },
  });

  if (beautyCategory) {
    const subCategories = [
      { name: "Skincare", slug: "skincare", sortOrder: 1 },
      { name: "Makeup", slug: "makeup", sortOrder: 2 },
      { name: "Hair Care", slug: "hair-care", sortOrder: 3 },
      { name: "Fragrances", slug: "fragrances", sortOrder: 4 },
    ];

    for (const sub of subCategories) {
      await prisma.category.upsert({
        where: { slug: sub.slug },
        update: { ...sub, parentId: beautyCategory.id },
        create: { ...sub, parentId: beautyCategory.id },
      });
    }
    console.log("Created beauty sub-categories");
  }

  // Create Sample Vendor (CJDropshipping)
  const vendor = await prisma.vendor.upsert({
    where: { slug: "cjdropshipping" },
    update: {},
    create: {
      name: "CJDropshipping",
      slug: "cjdropshipping",
      type: "CJ_DROPSHIPPING",
      apiEndpoint: "https://developers.cjdropshipping.com/api2.0/v1",
      isActive: true,
      syncFrequency: 360,
      reliabilityScore: 0.9,
    },
  });
  console.log(`Created vendor: ${vendor.name}`);

  // Create Default Settings
  const settings = [
    {
      key: "site_name",
      value: JSON.stringify("DropShop"),
    },
    {
      key: "currency",
      value: JSON.stringify("INR"),
    },
    {
      key: "pricing_rules",
      value: JSON.stringify({
        threshold: 500,
        belowThresholdMarkup: 100,
        aboveThresholdMarkup: 20,
      }),
    },
  ];

  for (const setting of settings) {
    await prisma.setting.upsert({
      where: { key: setting.key },
      update: setting,
      create: setting,
    });
  }
  console.log("Created default settings");

  // Create Sample Products
  const sampleProducts = [
    {
      name: "Wireless Bluetooth Earbuds Pro",
      slug: "wireless-bluetooth-earbuds-pro",
      description: "High-quality wireless earbuds with noise cancellation, 30-hour battery life, and premium sound quality. Perfect for music, calls, and workouts.",
      vendorPrice: 450,
      listingPrice: 550,
      compareAtPrice: 699,
      stockQuantity: 150,
      images: ["https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=800"],
      categorySlug: "electronics-gadgets",
      isFeatured: true,
    },
    {
      name: "Smart Watch Fitness Tracker",
      slug: "smart-watch-fitness-tracker",
      description: "Track your fitness goals with this feature-packed smartwatch. Heart rate monitor, step counter, sleep tracking, and smartphone notifications.",
      vendorPrice: 800,
      listingPrice: 960,
      compareAtPrice: 1199,
      stockQuantity: 80,
      images: ["https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800"],
      categorySlug: "electronics-gadgets",
      isFeatured: true,
    },
    {
      name: "Vitamin C Serum - Anti Aging",
      slug: "vitamin-c-serum-anti-aging",
      description: "Powerful antioxidant serum with 20% Vitamin C to brighten skin, reduce dark spots, and fight signs of aging. Suitable for all skin types.",
      vendorPrice: 350,
      listingPrice: 450,
      compareAtPrice: 599,
      stockQuantity: 200,
      images: ["https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=800"],
      categorySlug: "beauty-personal-care",
      isFeatured: true,
    },
    {
      name: "Natural Moisturizing Face Cream",
      slug: "natural-moisturizing-face-cream",
      description: "Hydrating face cream with natural ingredients including aloe vera and hyaluronic acid. Provides 24-hour moisture for smooth, supple skin.",
      vendorPrice: 280,
      listingPrice: 380,
      compareAtPrice: 450,
      stockQuantity: 175,
      images: ["https://images.unsplash.com/photo-1556228720-195a672e8a03?w=800"],
      categorySlug: "beauty-personal-care",
      isFeatured: true,
    },
    {
      name: "Yoga Mat Premium Non-Slip",
      slug: "yoga-mat-premium-non-slip",
      description: "Extra thick, non-slip yoga mat with carrying strap. Perfect for yoga, pilates, and home workouts. Eco-friendly TPE material.",
      vendorPrice: 600,
      listingPrice: 720,
      compareAtPrice: 899,
      stockQuantity: 100,
      images: ["https://images.unsplash.com/photo-1601925260368-ae2f83cf8b7f?w=800"],
      categorySlug: "health-fitness",
      isFeatured: true,
    },
    {
      name: "LED Desk Lamp with USB Port",
      slug: "led-desk-lamp-usb-port",
      description: "Modern LED desk lamp with adjustable brightness, color temperature control, and built-in USB charging port. Perfect for home office.",
      vendorPrice: 550,
      listingPrice: 660,
      compareAtPrice: 799,
      stockQuantity: 90,
      images: ["https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=800"],
      categorySlug: "home-living",
      isFeatured: true,
    },
    {
      name: "Portable Phone Stand Holder",
      slug: "portable-phone-stand-holder",
      description: "Adjustable aluminum phone stand compatible with all smartphones and tablets. Foldable design for easy carrying.",
      vendorPrice: 200,
      listingPrice: 300,
      compareAtPrice: 399,
      stockQuantity: 300,
      images: ["https://images.unsplash.com/photo-1586816879360-004f5b0c51e5?w=800"],
      categorySlug: "electronics-gadgets",
      isFeatured: false,
    },
    {
      name: "Cotton T-Shirt Classic Fit",
      slug: "cotton-tshirt-classic-fit",
      description: "Premium 100% cotton t-shirt with classic fit. Soft, breathable, and perfect for everyday wear. Available in multiple colors.",
      vendorPrice: 250,
      listingPrice: 350,
      compareAtPrice: 450,
      stockQuantity: 500,
      images: ["https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=800"],
      categorySlug: "fashion-apparel",
      isFeatured: true,
    },
  ];

  for (const product of sampleProducts) {
    const category = await prisma.category.findUnique({
      where: { slug: product.categorySlug },
    });

    if (category) {
      await prisma.product.upsert({
        where: { slug: product.slug },
        update: {},
        create: {
          name: product.name,
          slug: product.slug,
          description: product.description,
          vendorSku: `SAMPLE-${product.slug.toUpperCase().slice(0, 10)}`,
          vendorPrice: product.vendorPrice,
          listingPrice: product.listingPrice,
          compareAtPrice: product.compareAtPrice,
          stockQuantity: product.stockQuantity,
          images: product.images,
          categoryId: category.id,
          vendorId: vendor.id,
          status: "APPROVED",
          isFeatured: product.isFeatured,
        },
      });
    }
  }
  console.log(`Created ${sampleProducts.length} sample products`);

  console.log("\n✅ Database seeded successfully!");
  console.log("\n📝 Admin Login:");
  console.log("   Email: admin@dropshop.com");
  console.log("   Password: admin123");
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
