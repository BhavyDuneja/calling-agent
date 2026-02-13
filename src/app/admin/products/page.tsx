import Link from "next/link";
import { db } from "@/lib/db";
import { formatPrice } from "@/lib/pricing";
import { Package, Plus, Check, X, Eye, Edit, Download } from "lucide-react";
import ProductActions from "./product-actions";

interface SearchParams {
  status?: string;
  page?: string;
}

async function getProducts(searchParams: SearchParams) {
  const page = parseInt(searchParams.page || "1");
  const limit = 20;
  const skip = (page - 1) * limit;

  const where: any = {};
  if (searchParams.status) {
    where.status = searchParams.status;
  }

  const [products, total, pending, approved, rejected] = await Promise.all([
    db.product.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: { category: true, vendor: true },
    }),
    db.product.count({ where }),
    db.product.count({ where: { status: "PENDING" } }),
    db.product.count({ where: { status: "APPROVED" } }),
    db.product.count({ where: { status: "REJECTED" } }),
  ]);

  return {
    products,
    total,
    page,
    totalPages: Math.ceil(total / limit),
    counts: { pending, approved, rejected },
  };
}

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const { products, total, page, totalPages, counts } = await getProducts(params);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Products</h1>
          <p className="text-gray-500 mt-1">
            Manage and approve products from vendors
          </p>
        </div>
        <div className="flex gap-3">
          <Link
            href="/admin/products/import"
            className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700"
          >
            <Download className="h-5 w-5" />
            Import from CJ
          </Link>
          <Link
            href="/admin/products/new"
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            <Plus className="h-5 w-5" />
            Add Product
          </Link>
        </div>
      </div>

      {/* Status Tabs */}
      <div className="flex gap-2 mb-6 border-b">
        <Link
          href="/admin/products"
          className={`px-4 py-2 font-medium border-b-2 -mb-px ${
            !params.status
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-gray-500 hover:text-gray-700"
          }`}
        >
          All ({total})
        </Link>
        <Link
          href="/admin/products?status=PENDING"
          className={`px-4 py-2 font-medium border-b-2 -mb-px ${
            params.status === "PENDING"
              ? "border-yellow-600 text-yellow-600"
              : "border-transparent text-gray-500 hover:text-gray-700"
          }`}
        >
          Pending ({counts.pending})
        </Link>
        <Link
          href="/admin/products?status=APPROVED"
          className={`px-4 py-2 font-medium border-b-2 -mb-px ${
            params.status === "APPROVED"
              ? "border-green-600 text-green-600"
              : "border-transparent text-gray-500 hover:text-gray-700"
          }`}
        >
          Approved ({counts.approved})
        </Link>
        <Link
          href="/admin/products?status=REJECTED"
          className={`px-4 py-2 font-medium border-b-2 -mb-px ${
            params.status === "REJECTED"
              ? "border-red-600 text-red-600"
              : "border-transparent text-gray-500 hover:text-gray-700"
          }`}
        >
          Rejected ({counts.rejected})
        </Link>
      </div>

      {/* Products Table */}
      <div className="bg-white rounded-lg shadow-sm overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Product
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Category
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Vendor Price
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Listing Price
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Stock
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Status
              </th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {products.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-6 py-12 text-center">
                  <Package className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                  <p className="text-gray-500">No products found</p>
                </td>
              </tr>
            ) : (
              products.map((product) => (
                <tr key={product.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 bg-gray-100 rounded flex-shrink-0">
                        {(product.images as string[])?.[0] && (
                          <img
                            src={(product.images as string[])[0]}
                            alt={product.name}
                            className="w-full h-full object-cover rounded"
                          />
                        )}
                      </div>
                      <div>
                        <p className="font-medium text-gray-900 line-clamp-1">
                          {product.name}
                        </p>
                        <p className="text-xs text-gray-500">{product.vendor?.name}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-500">
                    {product.category.name}
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-500">
                    {formatPrice(product.vendorPrice.toNumber())}
                  </td>
                  <td className="px-6 py-4 text-sm font-medium text-gray-900">
                    {formatPrice(product.listingPrice.toNumber())}
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-500">
                    {product.stockQuantity}
                  </td>
                  <td className="px-6 py-4">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        product.status === "APPROVED"
                          ? "bg-green-100 text-green-800"
                          : product.status === "PENDING"
                            ? "bg-yellow-100 text-yellow-800"
                            : "bg-red-100 text-red-800"
                      }`}
                    >
                      {product.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <ProductActions
                      productId={product.id}
                      currentStatus={product.status}
                    />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-6 py-4 border-t flex items-center justify-between">
            <p className="text-sm text-gray-500">
              Showing {(page - 1) * 20 + 1} to {Math.min(page * 20, total)} of{" "}
              {total} products
            </p>
            <div className="flex gap-2">
              {page > 1 && (
                <Link
                  href={`/admin/products?page=${page - 1}${params.status ? `&status=${params.status}` : ""}`}
                  className="px-3 py-1 border rounded text-sm hover:bg-gray-50"
                >
                  Previous
                </Link>
              )}
              {page < totalPages && (
                <Link
                  href={`/admin/products?page=${page + 1}${params.status ? `&status=${params.status}` : ""}`}
                  className="px-3 py-1 border rounded text-sm hover:bg-gray-50"
                >
                  Next
                </Link>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
