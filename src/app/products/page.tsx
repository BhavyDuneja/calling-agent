import Link from "next/link";
import { db } from "@/lib/db";
import { formatPrice } from "@/lib/pricing";
import { Store, SlidersHorizontal } from "lucide-react";
import { Header } from "@/components/layout/header";
import { SortSelect } from "./sort-select";

interface SearchParams {
  category?: string;
  sort?: string;
  minPrice?: string;
  maxPrice?: string;
  page?: string;
}

async function getProducts(searchParams: SearchParams) {
  const page = parseInt(searchParams.page || "1");
  const limit = 12;
  const skip = (page - 1) * limit;

  const where: any = {
    status: "APPROVED",
  };

  if (searchParams.category) {
    where.category = { slug: searchParams.category };
  }

  if (searchParams.minPrice || searchParams.maxPrice) {
    where.listingPrice = {};
    if (searchParams.minPrice) {
      where.listingPrice.gte = parseFloat(searchParams.minPrice);
    }
    if (searchParams.maxPrice) {
      where.listingPrice.lte = parseFloat(searchParams.maxPrice);
    }
  }

  let orderBy: any = { createdAt: "desc" };
  if (searchParams.sort === "price-low") {
    orderBy = { listingPrice: "asc" };
  } else if (searchParams.sort === "price-high") {
    orderBy = { listingPrice: "desc" };
  } else if (searchParams.sort === "name") {
    orderBy = { name: "asc" };
  }

  const [products, total] = await Promise.all([
    db.product.findMany({
      where,
      skip,
      take: limit,
      orderBy,
      include: { category: true },
    }),
    db.product.count({ where }),
  ]);

  return { products, total, page, totalPages: Math.ceil(total / limit) };
}

async function getCategories() {
  return db.category.findMany({
    where: { isActive: true, parentId: null },
    orderBy: { sortOrder: "asc" },
  });
}

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const [{ products, total, page, totalPages }, categories] = await Promise.all([
    getProducts(params),
    getCategories(),
  ]);

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />

      {/* Hero Banner */}
      <div className="bg-gradient-to-r from-indigo-600 to-purple-700 text-white py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h1 className="text-3xl md:text-4xl font-bold mb-2">All Products</h1>
          <p className="text-indigo-100">
            Discover our curated collection of quality products
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col lg:flex-row gap-8">
          {/* Sidebar Filters */}
          <aside className="lg:w-72 flex-shrink-0">
            <div className="bg-white rounded-xl shadow-sm p-6 sticky top-24">
              <h2 className="font-bold text-gray-900 mb-6 flex items-center gap-2">
                <SlidersHorizontal className="h-5 w-5 text-indigo-600" />
                Filters
              </h2>

              {/* Categories */}
              <div className="mb-8">
                <h3 className="text-sm font-semibold text-gray-900 mb-4 uppercase tracking-wide">
                  Categories
                </h3>
                <ul className="space-y-1">
                  <li>
                    <Link
                      href="/products"
                      className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition ${
                        !params.category
                          ? "bg-indigo-100 text-indigo-700 font-medium"
                          : "text-gray-600 hover:bg-gray-100"
                      }`}
                    >
                      All Products
                    </Link>
                  </li>
                  {categories.map((cat) => (
                    <li key={cat.id}>
                      <Link
                        href={`/products?category=${cat.slug}`}
                        className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition ${
                          params.category === cat.slug
                            ? "bg-indigo-100 text-indigo-700 font-medium"
                            : "text-gray-600 hover:bg-gray-100"
                        }`}
                      >
                        {cat.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Price Range */}
              <div>
                <h3 className="text-sm font-semibold text-gray-900 mb-4 uppercase tracking-wide">
                  Price Range
                </h3>
                <div className="space-y-1">
                  <Link
                    href="/products?maxPrice=500"
                    className="block px-3 py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-100 transition"
                  >
                    Under ₹500
                  </Link>
                  <Link
                    href="/products?minPrice=500&maxPrice=1000"
                    className="block px-3 py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-100 transition"
                  >
                    ₹500 - ₹1,000
                  </Link>
                  <Link
                    href="/products?minPrice=1000&maxPrice=2000"
                    className="block px-3 py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-100 transition"
                  >
                    ₹1,000 - ₹2,000
                  </Link>
                  <Link
                    href="/products?minPrice=2000"
                    className="block px-3 py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-100 transition"
                  >
                    Above ₹2,000
                  </Link>
                </div>
              </div>
            </div>
          </aside>

          {/* Products Grid */}
          <div className="flex-1">
            {/* Sort & Count */}
            <div className="flex items-center justify-between mb-6 bg-white rounded-xl p-4 shadow-sm">
              <p className="text-gray-600">
                <span className="font-semibold text-gray-900">{total}</span> products found
              </p>
              <div className="flex items-center gap-3">
                <span className="text-sm text-gray-500">Sort by:</span>
                <SortSelect currentSort={params.sort} />
              </div>
            </div>

            {products.length === 0 ? (
              <div className="bg-white rounded-xl shadow-sm p-12 text-center">
                <div className="w-20 h-20 bg-indigo-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Store className="h-10 w-10 text-indigo-600" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">
                  No products found
                </h3>
                <p className="text-gray-500 mb-6">
                  Try adjusting your filters or check back later.
                </p>
                <Link
                  href="/products"
                  className="inline-flex items-center px-6 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 font-medium transition"
                >
                  Clear Filters
                </Link>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                  {products.map((product) => (
                    <Link
                      key={product.id}
                      href={`/products/${product.slug}`}
                      className="group bg-white rounded-xl shadow-sm overflow-hidden hover:shadow-lg transition-all duration-300"
                    >
                      <div className="aspect-square bg-gradient-to-br from-gray-50 to-gray-100 relative overflow-hidden">
                        {(product.images as string[])?.[0] ? (
                          <img
                            src={(product.images as string[])[0]}
                            alt={product.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <Store className="h-12 w-12 text-gray-300" />
                          </div>
                        )}
                        {product.isFeatured && (
                          <span className="absolute top-3 left-3 bg-gradient-to-r from-indigo-600 to-purple-600 text-white text-xs px-3 py-1 rounded-full font-medium">
                            Featured
                          </span>
                        )}
                        {product.compareAtPrice && (
                          <span className="absolute top-3 right-3 bg-red-500 text-white text-xs px-2 py-1 rounded-full font-medium">
                            {Math.round(
                              ((product.compareAtPrice.toNumber() - product.listingPrice.toNumber()) /
                                product.compareAtPrice.toNumber()) *
                                100
                            )}% OFF
                          </span>
                        )}
                      </div>
                      <div className="p-4">
                        <p className="text-xs text-indigo-600 font-medium mb-1">
                          {product.category.name}
                        </p>
                        <h3 className="font-semibold text-gray-900 truncate mb-2 group-hover:text-indigo-600 transition">
                          {product.name}
                        </h3>
                        <div className="flex items-center gap-2">
                          <span className="text-lg font-bold text-gray-900">
                            {formatPrice(product.listingPrice.toNumber())}
                          </span>
                          {product.compareAtPrice && (
                            <span className="text-sm text-gray-400 line-through">
                              {formatPrice(product.compareAtPrice.toNumber())}
                            </span>
                          )}
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="mt-8 flex justify-center gap-2">
                    {page > 1 && (
                      <Link
                        href={`/products?page=${page - 1}${params.category ? `&category=${params.category}` : ""}${params.sort ? `&sort=${params.sort}` : ""}`}
                        className="px-5 py-2.5 bg-white border border-gray-200 rounded-lg text-sm font-medium hover:bg-gray-50 transition"
                      >
                        Previous
                      </Link>
                    )}
                    <span className="px-5 py-2.5 bg-indigo-600 text-white rounded-lg text-sm font-medium">
                      {page} of {totalPages}
                    </span>
                    {page < totalPages && (
                      <Link
                        href={`/products?page=${page + 1}${params.category ? `&category=${params.category}` : ""}${params.sort ? `&sort=${params.sort}` : ""}`}
                        className="px-5 py-2.5 bg-white border border-gray-200 rounded-lg text-sm font-medium hover:bg-gray-50 transition"
                      >
                        Next
                      </Link>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
