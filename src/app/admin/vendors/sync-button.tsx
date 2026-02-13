"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";

interface SyncButtonProps {
  vendorId: string;
  vendorName: string;
}

export default function SyncButton({ vendorId, vendorName }: SyncButtonProps) {
  const router = useRouter();
  const [syncing, setSyncing] = useState(false);
  const [result, setResult] = useState<{
    success: boolean;
    message: string;
  } | null>(null);

  const handleSync = async () => {
    setSyncing(true);
    setResult(null);

    try {
      const res = await fetch(`/api/admin/vendors/${vendorId}/sync`, {
        method: "POST",
      });

      const data = await res.json();

      if (res.ok) {
        setResult({
          success: true,
          message: `Synced ${data.added} new products, updated ${data.updated}`,
        });
        router.refresh();
      } else {
        setResult({
          success: false,
          message: data.error || "Sync failed",
        });
      }
    } catch (error) {
      setResult({
        success: false,
        message: "Failed to sync. Please try again.",
      });
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="flex items-center gap-3">
      <button
        onClick={handleSync}
        disabled={syncing}
        className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
      >
        <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
        {syncing ? "Syncing..." : "Sync Now"}
      </button>

      {result && (
        <span
          className={`text-sm ${result.success ? "text-green-600" : "text-red-600"}`}
        >
          {result.message}
        </span>
      )}
    </div>
  );
}
