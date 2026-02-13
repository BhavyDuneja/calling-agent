import Link from "next/link";
import { db } from "@/lib/db";
import { Truck, RefreshCw, Settings, CheckCircle, XCircle } from "lucide-react";
import SyncButton from "./sync-button";

async function getVendors() {
  return db.vendor.findMany({
    orderBy: { name: "asc" },
    include: {
      _count: {
        select: { products: true },
      },
      syncLogs: {
        take: 1,
        orderBy: { startedAt: "desc" },
      },
    },
  });
}

export default async function AdminVendorsPage() {
  const vendors = await getVendors();

  const formatDate = (date: Date) => {
    return new Intl.DateTimeFormat("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(date));
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Vendors</h1>
          <p className="text-gray-500 mt-1">
            Manage vendor integrations and product sync
          </p>
        </div>
      </div>

      {/* Vendors Grid */}
      <div className="grid gap-6">
        {vendors.map((vendor) => (
          <div
            key={vendor.id}
            className="bg-white rounded-lg shadow-sm p-6"
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 bg-blue-100 rounded-lg flex items-center justify-center">
                  <Truck className="h-7 w-7 text-blue-600" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-gray-900">{vendor.name}</h2>
                  <p className="text-sm text-gray-500">{vendor.type}</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {vendor.isActive ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                    <CheckCircle className="h-3 w-3" />
                    Active
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                    <XCircle className="h-3 w-3" />
                    Inactive
                  </span>
                )}
              </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-4 gap-4 mt-6">
              <div className="bg-gray-50 rounded-lg p-4">
                <p className="text-sm text-gray-500">Products</p>
                <p className="text-2xl font-bold text-gray-900">
                  {vendor._count.products}
                </p>
              </div>
              <div className="bg-gray-50 rounded-lg p-4">
                <p className="text-sm text-gray-500">Reliability</p>
                <p className="text-2xl font-bold text-gray-900">
                  {Math.round((vendor.reliabilityScore || 0) * 100)}%
                </p>
              </div>
              <div className="bg-gray-50 rounded-lg p-4">
                <p className="text-sm text-gray-500">Sync Frequency</p>
                <p className="text-2xl font-bold text-gray-900">
                  {vendor.syncFrequency || 360}m
                </p>
              </div>
              <div className="bg-gray-50 rounded-lg p-4">
                <p className="text-sm text-gray-500">Last Sync</p>
                <p className="text-sm font-medium text-gray-900">
                  {vendor.syncLogs[0]
                    ? formatDate(vendor.syncLogs[0].startedAt)
                    : "Never"}
                </p>
              </div>
            </div>

            {/* Last Sync Status */}
            {vendor.syncLogs[0] && (
              <div className="mt-4 p-3 bg-gray-50 rounded-lg">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">
                    Last sync: {vendor.syncLogs[0].productsAdded} added,{" "}
                    {vendor.syncLogs[0].productsUpdated} updated
                  </span>
                  <span
                    className={`text-xs font-medium ${
                      vendor.syncLogs[0].status === "COMPLETED"
                        ? "text-green-600"
                        : vendor.syncLogs[0].status === "FAILED"
                          ? "text-red-600"
                          : "text-yellow-600"
                    }`}
                  >
                    {vendor.syncLogs[0].status}
                  </span>
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center gap-3 mt-6 pt-4 border-t">
              <SyncButton vendorId={vendor.id} vendorName={vendor.name} />
              <Link
                href={`/admin/vendors/${vendor.id}/settings`}
                className="inline-flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
              >
                <Settings className="h-4 w-4" />
                Settings
              </Link>
              <Link
                href={`/admin/products?vendor=${vendor.id}`}
                className="text-blue-600 hover:text-blue-700 text-sm font-medium"
              >
                View Products →
              </Link>
            </div>
          </div>
        ))}

        {vendors.length === 0 && (
          <div className="bg-white rounded-lg shadow-sm p-12 text-center">
            <Truck className="h-12 w-12 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              No vendors configured
            </h3>
            <p className="text-gray-500">
              Add vendor API credentials to start importing products.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
