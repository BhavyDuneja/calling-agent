"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Search,
  Package,
  ArrowLeft,
  Plus,
  Loader2,
  AlertCircle,
  CheckCircle,
  Clock,
} from "lucide-react";

interface VendorProduct {
  vendorSku: string;
  vendorProductId: string;
  name: string;
  description: string;
  price: number;
  stock: number;
  images: string[];
  category: string;
}

interface SearchResult {
  products: VendorProduct[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

export default function ImportProductsPage() {
  const [keyword, setKeyword] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [results, setResults] = useState<SearchResult | null>(null);
  const [error, setError] = useState("");
  const [importing, setImporting] = useState<Set<string>>(new Set());
  const [imported, setImported] = useState<Set<string>>(new Set());
  const [rateLimitCooldown, setRateLimitCooldown] = useState(0);

  const handleSearch = async () => {
    if (!keyword.trim()) return;
    if (rateLimitCooldown > 0) {
      setError(`Please wait ${rateLimitCooldown} seconds before searching again`);
      return;
    }

    setIsSearching(true);
    setError("");
    setResults(null);

    try {
      const res = await fetch("/api/admin/products/search-vendor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keyword, pageSize: 20 }),
      });

      const data = await res.json();

      if (!res.ok) {
        if (data.error?.includes("rate limit") || data.error?.includes("Too Many")) {
          setRateLimitCooldown(300); // 5 minutes
          startCooldownTimer();
        }
        throw new Error(data.error || "Search failed");
      }

      setResults(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsSearching(false);
    }
  };

  const startCooldownTimer = () => {
    const timer = setInterval(() => {
      setRateLimitCooldown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const handleImport = async (product: VendorProduct) => {
    if (importing.has(product.vendorSku) || imported.has(product.vendorSku)) return;

    setImporting((prev) => new Set(prev).add(product.vendorSku));

    try {
      const res = await fetch("/api/admin/products/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ product }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Import failed");
      }

      setImported((prev) => new Set(prev).add(product.vendorSku));
    } catch (err: any) {
      setError(err.message);
    } finally {
      setImporting((prev) => {
        const next = new Set(prev);
        next.delete(product.vendorSku);
        return next;
      });
    }
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(price);
  };

  const calculateListingPrice = (vendorPrice: number) => {
    if (vendorPrice < 500) {
      return vendorPrice + 100;
    }
    return Math.ceil(vendorPrice * 1.2);
  };

  return (
    <div>
      <div className="mb-6">
        <Link
          href="/admin/products"
          className="inline-flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-4"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Products
        </Link>
        <h1 className="text-2xl font-bold text-gray-900">Import Products</h1>
        <p className="text-gray-500 mt-1">
          Search and import products from CJDropshipping
        </p>
      </div>

      {/* Rate Limit Warning */}
      {rateLimitCooldown > 0 && (
        <div className="mb-6 p-4 bg-yellow-50 border border-yellow-200 rounded-lg flex items-center gap-3">
          <Clock className="h-5 w-5 text-yellow-600" />
          <div>
            <p className="font-medium text-yellow-800">Rate limit active</p>
            <p className="text-sm text-yellow-600">
              Please wait {Math.floor(rateLimitCooldown / 60)}:
              {String(rateLimitCooldown % 60).padStart(2, "0")} before searching again
            </p>
          </div>
        </div>
      )}

      {/* Search Form */}
      <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
        <div className="flex gap-4">
          <div className="flex-1">
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              placeholder="Search products (e.g., phone case, earbuds, watch)"
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-indigo-500 focus:border-indigo-500"
              disabled={rateLimitCooldown > 0}
            />
          </div>
          <button
            onClick={handleSearch}
            disabled={isSearching || !keyword.trim() || rateLimitCooldown > 0}
            className="px-6 py-3 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
            {isSearching ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <Search className="h-5 w-5" />
            )}
            Search
          </button>
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center gap-3">
          <AlertCircle className="h-5 w-5 text-red-600" />
          <p className="text-red-700">{error}</p>
        </div>
      )}

      {/* Results */}
      {results && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <p className="text-gray-600">
              Found {results.total} products
              {results.hasMore && " (showing first 20)"}
            </p>
          </div>

          {results.products.length === 0 ? (
            <div className="bg-white rounded-lg shadow-sm p-12 text-center">
              <Package className="h-12 w-12 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">
                No products found
              </h3>
              <p className="text-gray-500">Try a different search term</p>
            </div>
          ) : (
            <div className="grid gap-4">
              {results.products.map((product) => {
                const isImporting = importing.has(product.vendorSku);
                const isImported = imported.has(product.vendorSku);
                const listingPrice = calculateListingPrice(product.price);
                const margin = listingPrice - product.price;

                return (
                  <div
                    key={product.vendorSku}
                    className="bg-white rounded-lg shadow-sm p-4 flex gap-4"
                  >
                    {/* Image */}
                    <div className="w-24 h-24 shrink-0 bg-gray-100 rounded-lg overflow-hidden">
                      {product.images?.[0] ? (
                        <img
                          src={product.images[0]}
                          alt={product.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Package className="h-8 w-8 text-gray-300" />
                        </div>
                      )}
                    </div>

                    {/* Details */}
                    <div className="flex-1 min-w-0">
                      <h3 className="font-medium text-gray-900 line-clamp-2">
                        {product.name}
                      </h3>
                      <p className="text-sm text-gray-500 mt-1">
                        SKU: {product.vendorSku} | Category: {product.category || "Uncategorized"}
                      </p>
                      <div className="flex items-center gap-4 mt-2">
                        <span className="text-sm text-gray-500">
                          Vendor: {formatPrice(product.price)}
                        </span>
                        <span className="text-sm font-medium text-indigo-600">
                          Listing: {formatPrice(listingPrice)}
                        </span>
                        <span className="text-sm text-green-600">
                          +{formatPrice(margin)} margin
                        </span>
                      </div>
                      <p className="text-sm text-gray-500 mt-1">
                        Stock: {product.stock > 0 ? product.stock : "Out of stock"}
                      </p>
                    </div>

                    {/* Import Button */}
                    <div className="shrink-0 flex items-center">
                      <button
                        onClick={() => handleImport(product)}
                        disabled={isImporting || isImported || product.stock === 0}
                        className={`px-4 py-2 rounded-lg font-medium flex items-center gap-2 ${
                          isImported
                            ? "bg-green-100 text-green-700"
                            : isImporting
                              ? "bg-gray-100 text-gray-500"
                              : product.stock === 0
                                ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                                : "bg-indigo-600 text-white hover:bg-indigo-700"
                        }`}
                      >
                        {isImported ? (
                          <>
                            <CheckCircle className="h-4 w-4" />
                            Imported
                          </>
                        ) : isImporting ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Importing...
                          </>
                        ) : (
                          <>
                            <Plus className="h-4 w-4" />
                            Import
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Empty State */}
      {!results && !isSearching && (
        <div className="bg-white rounded-lg shadow-sm p-12 text-center">
          <Search className="h-12 w-12 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            Search for products
          </h3>
          <p className="text-gray-500">
            Enter a keyword to search CJDropshipping catalog
          </p>
        </div>
      )}
    </div>
  );
}
