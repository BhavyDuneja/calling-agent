"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, X, Eye, Edit, MoreVertical } from "lucide-react";

interface ProductActionsProps {
  productId: string;
  currentStatus: string;
}

export default function ProductActions({
  productId,
  currentStatus,
}: ProductActionsProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [showMenu, setShowMenu] = useState(false);

  const updateStatus = async (status: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/products/${productId}/status`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });

      if (res.ok) {
        router.refresh();
      }
    } catch (error) {
      console.error("Failed to update status:", error);
    } finally {
      setLoading(false);
      setShowMenu(false);
    }
  };

  return (
    <div className="relative flex items-center justify-end gap-2">
      {currentStatus === "PENDING" && (
        <>
          <button
            onClick={() => updateStatus("APPROVED")}
            disabled={loading}
            className="p-1.5 text-green-600 hover:bg-green-50 rounded disabled:opacity-50"
            title="Approve"
          >
            <Check className="h-5 w-5" />
          </button>
          <button
            onClick={() => updateStatus("REJECTED")}
            disabled={loading}
            className="p-1.5 text-red-600 hover:bg-red-50 rounded disabled:opacity-50"
            title="Reject"
          >
            <X className="h-5 w-5" />
          </button>
        </>
      )}

      <div className="relative">
        <button
          onClick={() => setShowMenu(!showMenu)}
          className="p-1.5 text-gray-500 hover:bg-gray-100 rounded"
        >
          <MoreVertical className="h-5 w-5" />
        </button>

        {showMenu && (
          <>
            <div
              className="fixed inset-0 z-10"
              onClick={() => setShowMenu(false)}
            />
            <div className="absolute right-0 mt-1 w-48 bg-white rounded-md shadow-lg border z-20">
              <a
                href={`/products/${productId}`}
                target="_blank"
                className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                <Eye className="h-4 w-4" />
                View Product
              </a>
              <a
                href={`/admin/products/${productId}/edit`}
                className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                <Edit className="h-4 w-4" />
                Edit Product
              </a>
              {currentStatus === "APPROVED" && (
                <button
                  onClick={() => updateStatus("PENDING")}
                  className="w-full flex items-center gap-2 px-4 py-2 text-sm text-yellow-700 hover:bg-yellow-50"
                >
                  <X className="h-4 w-4" />
                  Unpublish
                </button>
              )}
              {currentStatus === "REJECTED" && (
                <button
                  onClick={() => updateStatus("APPROVED")}
                  className="w-full flex items-center gap-2 px-4 py-2 text-sm text-green-700 hover:bg-green-50"
                >
                  <Check className="h-4 w-4" />
                  Approve
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
