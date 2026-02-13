import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { formatPrice } from "@/lib/pricing";
import { Store, Truck, Shield } from "lucide-react";
import { Header } from "@/components/layout/header";
import AddToCartButton from "./add-to-cart-button";

async function getProduct(slug: string) {
  return db.product.findUnique({
    where: { slug, status: "APPROVED" },
    include: { category: true, vendor: true },
  });
}

async function getRelatedProducts(categoryId: string, productId: string) {
  return db.product.findMany({
    where: {
      categoryId,
      status: "APPROVED",
      id: { not: productId },
    },
    take: 4,
    include: { category: true },
  });
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await getProduct(slug);

  if (!product) {
    notFound();
  }

  const relatedProducts = await getRelatedProducts(product.categoryId, product.id);
  const images = (product.images as string[]) || [];
  const specs = (product.specifications as Record<string, string>) || {};

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Breadcrumb */}
        <nav className="mb-6">
          <ol className="flex items-center gap-2 text-sm">
            <li>
              <Link href="/" className="text-gray-500 hover:text-gray-700">
                Home
              </Link>
            </li>
            <li className="text-gray-400">/</li>
            <li>
              <Link href="/products" className="text-gray-500 hover:text-gray-700">
                Products
              </Link>
            </li>
            <li className="text-gray-400">/</li>
            <li>
              <Link
                href={`/categories/${product.category.slug}`}
                className="text-gray-500 hover:text-gray-700"
              >
                {product.category.name}
              </Link>
            </li>
            <li className="text-gray-400">/</li>
            <li className="text-gray-900 font-medium truncate max-w-[200px]">
              {product.name}
            </li>
          </ol>
        </nav>

        {/* Product Details */}
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className="grid md:grid-cols-2 gap-8 p-6 lg:p-8">
            {/* Images */}
            <div>
              <div className="aspect-square bg-gray-100 rounded-lg overflow-hidden mb-4">
                {images[0] ? (
                  <img
                    src={images[0]}
                    alt={product.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Store className="h-24 w-24 text-gray-300" />
                  </div>
                )}
              </div>
              {images.length > 1 && (
                <div className="grid grid-cols-4 gap-2">
                  {images.slice(0, 4).map((img, i) => (
                    <div
                      key={i}
                      className="aspect-square bg-gray-100 rounded-lg overflow-hidden"
                    >
                      <img
                        src={img}
                        alt={`${product.name} ${i + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Info */}
            <div>
              <span className="text-sm text-blue-600 font-medium">
                {product.category.name}
              </span>
              <h1 className="text-2xl lg:text-3xl font-bold text-gray-900 mt-2 mb-4">
                {product.name}
              </h1>

              <div className="flex items-baseline gap-3 mb-6">
                <span className="text-3xl font-bold text-gray-900">
                  {formatPrice(product.listingPrice.toNumber())}
                </span>
                {product.compareAtPrice && (
                  <>
                    <span className="text-xl text-gray-400 line-through">
                      {formatPrice(product.compareAtPrice.toNumber())}
                    </span>
                    <span className="text-sm text-green-600 font-medium">
                      {Math.round(
                        ((product.compareAtPrice.toNumber() - product.listingPrice.toNumber()) /
                          product.compareAtPrice.toNumber()) *
                          100
                      )}
                      % OFF
                    </span>
                  </>
                )}
              </div>

              {/* Stock Status */}
              <div className="mb-6">
                {product.stockQuantity > 0 ? (
                  <span className="inline-flex items-center gap-1 text-green-600 text-sm font-medium">
                    <span className="w-2 h-2 bg-green-500 rounded-full"></span>
                    In Stock ({product.stockQuantity} available)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-red-600 text-sm font-medium">
                    <span className="w-2 h-2 bg-red-500 rounded-full"></span>
                    Out of Stock
                  </span>
                )}
              </div>

              {/* Add to Cart */}
              <AddToCartButton
                productId={product.id}
                productName={product.name}
                price={product.listingPrice.toNumber()}
                image={images[0] || ""}
                inStock={product.stockQuantity > 0}
              />

              {/* Features */}
              <div className="mt-8 grid grid-cols-2 gap-4">
                <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                  <Truck className="h-6 w-6 text-blue-600" />
                  <div>
                    <p className="text-sm font-medium text-gray-900">Free Shipping</p>
                    <p className="text-xs text-gray-500">On orders above ₹499</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                  <Shield className="h-6 w-6 text-blue-600" />
                  <div>
                    <p className="text-sm font-medium text-gray-900">Secure Payment</p>
                    <p className="text-xs text-gray-500">100% protected</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Description & Specs */}
          <div className="border-t">
            <div className="p-6 lg:p-8">
              <h2 className="text-xl font-bold text-gray-900 mb-4">Description</h2>
              <div className="prose prose-gray max-w-none">
                <p className="text-gray-600 whitespace-pre-wrap">
                  {product.description || "No description available."}
                </p>
              </div>

              {Object.keys(specs).length > 0 && (
                <div className="mt-8">
                  <h2 className="text-xl font-bold text-gray-900 mb-4">Specifications</h2>
                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {Object.entries(specs).map(([key, value]) => (
                      <div key={key} className="bg-gray-50 p-4 rounded-lg">
                        <dt className="text-sm text-gray-500">{key}</dt>
                        <dd className="text-sm font-medium text-gray-900">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Related Products */}
        {relatedProducts.length > 0 && (
          <div className="mt-12">
            <h2 className="text-xl font-bold text-gray-900 mb-6">Related Products</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              {relatedProducts.map((rp) => (
                <Link
                  key={rp.id}
                  href={`/products/${rp.slug}`}
                  className="group bg-white rounded-lg shadow-sm overflow-hidden hover:shadow-md transition"
                >
                  <div className="aspect-square bg-gray-100">
                    {(rp.images as string[])?.[0] ? (
                      <img
                        src={(rp.images as string[])[0]}
                        alt={rp.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Store className="h-12 w-12 text-gray-300" />
                      </div>
                    )}
                  </div>
                  <div className="p-4">
                    <h3 className="font-medium text-gray-900 truncate">{rp.name}</h3>
                    <p className="text-lg font-bold text-gray-900 mt-1">
                      {formatPrice(rp.listingPrice.toNumber())}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
