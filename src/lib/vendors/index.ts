/**
 * Vendor Adapters Registry
 *
 * Central registry for all vendor integrations
 */

import { VendorAdapter } from "./base-adapter";
import { CJDropshippingAdapter, createCJAdapter } from "./cj-adapter";

export type VendorType = "CJ_DROPSHIPPING" | "GLOWROAD" | "ALIEXPRESS" | "PRINTFUL" | "MANUAL";

// Adapter registry
const adapters: Map<VendorType, VendorAdapter> = new Map();

/**
 * Get or create adapter for a vendor type
 */
export function getVendorAdapter(type: VendorType): VendorAdapter | null {
  // Return cached adapter if exists
  if (adapters.has(type)) {
    return adapters.get(type)!;
  }

  // Create new adapter based on type
  let adapter: VendorAdapter | null = null;

  switch (type) {
    case "CJ_DROPSHIPPING":
      try {
        adapter = createCJAdapter();
      } catch {
        console.error("Failed to create CJ adapter - missing credentials");
      }
      break;

    case "GLOWROAD":
      // GlowRoad adapter will be implemented when API access is available
      console.warn("GlowRoad adapter not yet implemented");
      break;

    case "ALIEXPRESS":
      // AliExpress adapter for future implementation
      console.warn("AliExpress adapter not yet implemented");
      break;

    case "MANUAL":
      // Manual vendors don't need an adapter
      break;

    default:
      console.warn(`Unknown vendor type: ${type}`);
  }

  if (adapter) {
    adapters.set(type, adapter);
  }

  return adapter;
}

/**
 * Test connection for all configured adapters
 */
export async function testAllConnections(): Promise<Map<VendorType, boolean>> {
  const results = new Map<VendorType, boolean>();
  const types: VendorType[] = ["CJ_DROPSHIPPING", "GLOWROAD", "ALIEXPRESS"];

  for (const type of types) {
    try {
      const adapter = getVendorAdapter(type);
      if (adapter) {
        results.set(type, await adapter.testConnection());
      } else {
        results.set(type, false);
      }
    } catch {
      results.set(type, false);
    }
  }

  return results;
}

// Re-export types and adapters
export { CJDropshippingAdapter } from "./cj-adapter";
export type {
  VendorAdapter,
  VendorProduct,
  VendorOrderRequest,
  VendorOrderResponse,
  VendorOrderStatus,
  ProductSearchParams,
  ProductSearchResult,
} from "./base-adapter";
