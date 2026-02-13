"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface UpdateOrderStatusProps {
  orderId: string;
  currentStatus: string;
}

const statuses = [
  { value: "PENDING", label: "Pending", color: "yellow" },
  { value: "PROCESSING", label: "Processing", color: "blue" },
  { value: "SHIPPED", label: "Shipped", color: "purple" },
  { value: "DELIVERED", label: "Delivered", color: "green" },
  { value: "CANCELLED", label: "Cancelled", color: "red" },
];

export default function UpdateOrderStatus({
  orderId,
  currentStatus,
}: UpdateOrderStatusProps) {
  const router = useRouter();
  const [status, setStatus] = useState(currentStatus);
  const [trackingNumber, setTrackingNumber] = useState("");
  const [loading, setLoading] = useState(false);

  const handleUpdate = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/status`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, trackingNumber }),
      });

      if (res.ok) {
        router.refresh();
      }
    } catch (error) {
      console.error("Failed to update order:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Order Status
        </label>
        <div className="flex flex-wrap gap-2">
          {statuses.map((s) => (
            <button
              key={s.value}
              onClick={() => setStatus(s.value)}
              className={`px-4 py-2 rounded-full text-sm font-medium transition ${
                status === s.value
                  ? s.color === "yellow"
                    ? "bg-yellow-600 text-white"
                    : s.color === "blue"
                      ? "bg-blue-600 text-white"
                      : s.color === "purple"
                        ? "bg-purple-600 text-white"
                        : s.color === "green"
                          ? "bg-green-600 text-white"
                          : "bg-red-600 text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {status === "SHIPPED" && (
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Tracking Number (Optional)
          </label>
          <input
            type="text"
            value={trackingNumber}
            onChange={(e) => setTrackingNumber(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="Enter tracking number"
          />
        </div>
      )}

      <button
        onClick={handleUpdate}
        disabled={loading || status === currentStatus}
        className="px-6 py-2 bg-blue-600 text-white rounded-md font-medium hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
      >
        {loading ? "Updating..." : "Update Status"}
      </button>
    </div>
  );
}
