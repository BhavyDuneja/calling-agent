/**
 * CJDropshipping Vendor Adapter
 *
 * API Documentation: https://developers.cjdropshipping.com/
 */

import {
  BaseVendorAdapter,
  VendorProduct,
  VendorOrderRequest,
  VendorOrderResponse,
  VendorOrderStatus,
  ProductSearchParams,
  ProductSearchResult,
} from "./base-adapter";
import { db } from "@/lib/db";

interface CJAuthResponse {
  code: number;
  result: boolean;
  message: string;
  data: {
    accessToken: string;
    accessTokenExpiryDate: string;
    refreshToken: string;
    refreshTokenExpiryDate: string;
  };
}

interface CJProductResponse {
  code: number;
  result: boolean;
  message: string;
  data: {
    list: CJProduct[];
    total: number;
    pageNum: number;
    pageSize: number;
  };
}

interface CJProduct {
  pid: string;
  productNameEn: string;
  productSku: string;
  productImage: string;
  productWeight: number;
  productType: string;
  sellPrice: number;
  categoryId: string;
  categoryName: string;
  description: string;
  variants: CJVariant[];
}

interface CJVariant {
  vid: string;
  variantSku: string;
  variantNameEn: string;
  variantImage: string;
  variantSellPrice: number;
  variantStock: number;
}

const RATE_LIMIT_MS = 300000; // 5 minutes (300 seconds)
const RATE_LIMIT_KEY = "cj_api_last_request";

export class CJDropshippingAdapter extends BaseVendorAdapter {
  readonly vendorType = "CJ_DROPSHIPPING";
  readonly vendorName = "CJDropshipping";

  private accessToken: string | null = null;
  private tokenExpiry: Date | null = null;
  private email: string;

  constructor(apiKey: string, email: string) {
    super(apiKey, "https://developers.cjdropshipping.com/api2.0/v1");
    this.email = email;
  }

  /**
   * Get last request time from database (persists across serverless invocations)
   */
  private async getLastRequestTime(): Promise<number> {
    try {
      const setting = await db.setting.findUnique({
        where: { key: RATE_LIMIT_KEY },
      });
      if (setting && typeof setting.value === "object" && setting.value !== null) {
        const value = setting.value as { timestamp?: number };
        return value.timestamp || 0;
      }
      return 0;
    } catch {
      return 0;
    }
  }

  /**
   * Save last request time to database
   */
  private async setLastRequestTime(timestamp: number): Promise<void> {
    try {
      await db.setting.upsert({
        where: { key: RATE_LIMIT_KEY },
        update: { value: { timestamp } },
        create: { key: RATE_LIMIT_KEY, value: { timestamp } },
      });
    } catch (error) {
      console.error("Failed to save rate limit timestamp:", error);
    }
  }

  /**
   * Check if rate limited (async - reads from DB)
   */
  private async checkRateLimit(): Promise<void> {
    const lastRequestTime = await this.getLastRequestTime();
    const now = Date.now();
    const timeSinceLastRequest = now - lastRequestTime;

    if (lastRequestTime > 0 && timeSinceLastRequest < RATE_LIMIT_MS) {
      const waitSeconds = Math.ceil((RATE_LIMIT_MS - timeSinceLastRequest) / 1000);
      throw new Error(`CJ API rate limit: Please wait ${waitSeconds} seconds before making another request`);
    }
  }

  /**
   * Get remaining cooldown time in seconds (static method for UI)
   */
  static async getRateLimitCooldown(): Promise<number> {
    try {
      const setting = await db.setting.findUnique({
        where: { key: RATE_LIMIT_KEY },
      });
      if (setting && typeof setting.value === "object" && setting.value !== null) {
        const value = setting.value as { timestamp?: number };
        const lastRequestTime = value.timestamp || 0;
        const now = Date.now();
        const timeSinceLastRequest = now - lastRequestTime;

        if (timeSinceLastRequest >= RATE_LIMIT_MS) {
          return 0;
        }
        return Math.ceil((RATE_LIMIT_MS - timeSinceLastRequest) / 1000);
      }
      return 0;
    } catch {
      return 0;
    }
  }

  /**
   * Get or refresh access token
   */
  private async getAccessToken(): Promise<string> {
    // Return existing token if still valid
    if (this.accessToken && this.tokenExpiry && this.tokenExpiry > new Date()) {
      return this.accessToken;
    }

    // Request new token
    const response = await this.makeRequest<CJAuthResponse>(
      "/authentication/getAccessToken",
      {
        method: "POST",
        body: JSON.stringify({
          email: this.email,
          password: this.apiKey, // CJ uses API key as password
        }),
      }
    );

    if (!response.result) {
      throw new Error(`CJ Authentication failed: ${response.message}`);
    }

    this.accessToken = response.data.accessToken;
    this.tokenExpiry = new Date(response.data.accessTokenExpiryDate);

    return this.accessToken;
  }

  /**
   * Make authenticated request with rate limit tracking
   */
  private async makeAuthenticatedRequest<T>(
    endpoint: string,
    options: RequestInit = {},
    skipRateLimit: boolean = false
  ): Promise<T> {
    // Check rate limit (skip for auth requests)
    if (!skipRateLimit) {
      await this.checkRateLimit();
    }

    const token = await this.getAccessToken();

    // Track request time in database (persists across serverless invocations)
    await this.setLastRequestTime(Date.now());

    return this.makeRequest<T>(endpoint, {
      ...options,
      headers: {
        ...options.headers,
        "CJ-Access-Token": token,
      },
    });
  }

  async testConnection(): Promise<boolean> {
    try {
      await this.getAccessToken();
      return true;
    } catch {
      return false;
    }
  }

  async searchProducts(params: ProductSearchParams): Promise<ProductSearchResult> {
    // Build query parameters
    const queryParams = new URLSearchParams();
    if (params.keyword) queryParams.set("productNameEn", params.keyword);
    if (params.category) queryParams.set("categoryId", params.category);
    queryParams.set("pageNum", String(params.page || 1));
    queryParams.set("pageSize", String(params.pageSize || 20));

    const response = await this.makeAuthenticatedRequest<CJProductResponse>(
      `/product/list?${queryParams.toString()}`,
      { method: "GET" }
    );

    if (!response.result) {
      throw new Error(`CJ Product search failed: ${response.message}`);
    }

    const products: VendorProduct[] = (response.data?.list || []).map((p) =>
      this.mapToVendorProduct(p)
    );

    return {
      products,
      total: response.data?.total || 0,
      page: response.data?.pageNum || 1,
      pageSize: response.data?.pageSize || 20,
      hasMore: (response.data?.pageNum || 1) * (response.data?.pageSize || 20) < (response.data?.total || 0),
    };
  }

  async getProductDetails(vendorProductId: string): Promise<VendorProduct | null> {
    try {
      const response = await this.makeAuthenticatedRequest<{
        code: number;
        result: boolean;
        data: CJProduct;
      }>(`/product/query?pid=${vendorProductId}`, {
        method: "GET",
      });

      if (!response.result || !response.data) {
        return null;
      }

      return this.mapToVendorProduct(response.data);
    } catch {
      return null;
    }
  }

  async checkStock(vendorProductIds: string[]): Promise<Map<string, number>> {
    const stockMap = new Map<string, number>();

    // CJ doesn't have a bulk stock check, so we fetch each product
    for (const pid of vendorProductIds) {
      const product = await this.getProductDetails(pid);
      if (product) {
        stockMap.set(pid, product.stock);
      }
    }

    return stockMap;
  }

  async placeOrder(order: VendorOrderRequest): Promise<VendorOrderResponse> {
    try {
      const response = await this.makeAuthenticatedRequest<{
        code: number;
        result: boolean;
        message: string;
        data: {
          orderId: string;
          orderNumber: string;
        };
      }>("/shopping/order/createOrder", {
        method: "POST",
        body: JSON.stringify({
          orderNumber: order.internalOrderId,
          shippingZip: order.shippingAddress.pincode,
          shippingCountry: "IN", // India country code
          shippingProvince: order.shippingAddress.state,
          shippingCity: order.shippingAddress.city,
          shippingAddress: order.shippingAddress.addressLine1,
          shippingCustomerName: order.shippingAddress.fullName,
          shippingPhone: order.shippingAddress.phone,
          products: [
            {
              vid: order.vendorProductId,
              quantity: order.quantity,
            },
          ],
        }),
      });

      if (!response.result) {
        return {
          success: false,
          error: response.message,
        };
      }

      return {
        success: true,
        vendorOrderId: response.data.orderId,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : "Order placement failed",
      };
    }
  }

  async getOrderStatus(vendorOrderId: string): Promise<VendorOrderStatus | null> {
    try {
      const response = await this.makeAuthenticatedRequest<{
        code: number;
        result: boolean;
        data: {
          orderId: string;
          orderStatus: string;
          trackingNumber: string;
          logisticsStatus: string;
        };
      }>("/shopping/order/getOrderDetail", {
        method: "POST",
        body: JSON.stringify({ orderId: vendorOrderId }),
      });

      if (!response.result || !response.data) {
        return null;
      }

      return {
        vendorOrderId: response.data.orderId,
        status: this.mapOrderStatus(response.data.orderStatus),
        trackingNumber: response.data.trackingNumber,
        lastUpdate: new Date(),
      };
    } catch {
      return null;
    }
  }

  async getTrackingInfo(
    vendorOrderId: string
  ): Promise<{ trackingNumber: string; trackingUrl: string } | null> {
    const status = await this.getOrderStatus(vendorOrderId);

    if (!status?.trackingNumber) {
      return null;
    }

    return {
      trackingNumber: status.trackingNumber,
      trackingUrl: `https://t.17track.net/en#nums=${status.trackingNumber}`,
    };
  }

  /**
   * Map CJ product to standard VendorProduct
   */
  private mapToVendorProduct(cjProduct: CJProduct): VendorProduct {
    const mainVariant = cjProduct.variants?.[0];

    // CJ API often doesn't return stock data in list responses
    // For dropshipping, assume stock is available unless explicitly 0
    // The vendor handles actual inventory - we just need to show it's purchasable
    const variantStock = mainVariant?.variantStock;
    const stock = typeof variantStock === "number" && variantStock >= 0
      ? variantStock
      : 100; // Default stock for dropshipping products

    return {
      vendorSku: cjProduct.productSku,
      vendorProductId: cjProduct.pid,
      name: cjProduct.productNameEn,
      description: cjProduct.description || "",
      price: this.convertUsdToInr(mainVariant?.variantSellPrice || cjProduct.sellPrice),
      stock,
      images: [cjProduct.productImage].filter(Boolean),
      category: cjProduct.categoryName,
      specifications: {
        weight: `${cjProduct.productWeight}g`,
        type: cjProduct.productType,
      },
    };
  }

  /**
   * Map CJ order status to standard status
   */
  private mapOrderStatus(
    cjStatus: string
  ): "pending" | "processing" | "shipped" | "delivered" | "cancelled" {
    const statusMap: Record<string, "pending" | "processing" | "shipped" | "delivered" | "cancelled"> = {
      CREATED: "pending",
      ORDERED: "processing",
      IN_CART: "pending",
      UNPAID: "pending",
      UNSHIPPED: "processing",
      SHIPPED: "shipped",
      DELIVERED: "delivered",
      CANCELLED: "cancelled",
    };

    return statusMap[cjStatus] || "pending";
  }
}

/**
 * Create CJDropshipping adapter instance
 */
export function createCJAdapter(): CJDropshippingAdapter {
  const apiKey = process.env.CJ_API_KEY;
  const email = process.env.CJ_EMAIL;

  if (!apiKey || !email) {
    throw new Error("CJ_API_KEY and CJ_EMAIL environment variables are required");
  }

  return new CJDropshippingAdapter(apiKey, email);
}
