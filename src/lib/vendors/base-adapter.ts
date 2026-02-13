/**
 * Base Vendor Adapter Interface
 *
 * All vendor integrations (CJDropshipping, GlowRoad, etc.) must implement this interface.
 */

export interface VendorProduct {
  vendorSku: string;
  vendorProductId: string;
  name: string;
  description: string;
  price: number; // Price in INR
  stock: number;
  images: string[];
  category: string;
  specifications: Record<string, string>;
}

export interface VendorOrderRequest {
  vendorProductId: string;
  vendorSku: string;
  quantity: number;
  shippingAddress: {
    fullName: string;
    phone: string;
    addressLine1: string;
    addressLine2?: string;
    city: string;
    state: string;
    pincode: string;
    country: string;
  };
  internalOrderId: string;
}

export interface VendorOrderResponse {
  success: boolean;
  vendorOrderId?: string;
  trackingNumber?: string;
  trackingUrl?: string;
  estimatedDelivery?: Date;
  error?: string;
}

export interface VendorOrderStatus {
  vendorOrderId: string;
  status: "pending" | "processing" | "shipped" | "delivered" | "cancelled";
  trackingNumber?: string;
  trackingUrl?: string;
  lastUpdate: Date;
}

export interface ProductSearchParams {
  keyword?: string;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  page?: number;
  pageSize?: number;
}

export interface ProductSearchResult {
  products: VendorProduct[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

/**
 * Base Vendor Adapter Interface
 */
export interface VendorAdapter {
  /** Vendor identifier */
  readonly vendorType: string;
  readonly vendorName: string;

  /** Test API connection */
  testConnection(): Promise<boolean>;

  /** Search/fetch products from vendor */
  searchProducts(params: ProductSearchParams): Promise<ProductSearchResult>;

  /** Get product details */
  getProductDetails(vendorProductId: string): Promise<VendorProduct | null>;

  /** Check stock availability */
  checkStock(vendorProductIds: string[]): Promise<Map<string, number>>;

  /** Place order with vendor */
  placeOrder(order: VendorOrderRequest): Promise<VendorOrderResponse>;

  /** Get order status */
  getOrderStatus(vendorOrderId: string): Promise<VendorOrderStatus | null>;

  /** Get tracking information */
  getTrackingInfo(
    vendorOrderId: string
  ): Promise<{ trackingNumber: string; trackingUrl: string } | null>;
}

/**
 * Base class with common utilities
 */
export abstract class BaseVendorAdapter implements VendorAdapter {
  abstract readonly vendorType: string;
  abstract readonly vendorName: string;

  protected apiKey: string;
  protected apiEndpoint: string;

  constructor(apiKey: string, apiEndpoint: string) {
    this.apiKey = apiKey;
    this.apiEndpoint = apiEndpoint;
  }

  abstract testConnection(): Promise<boolean>;
  abstract searchProducts(params: ProductSearchParams): Promise<ProductSearchResult>;
  abstract getProductDetails(vendorProductId: string): Promise<VendorProduct | null>;
  abstract checkStock(vendorProductIds: string[]): Promise<Map<string, number>>;
  abstract placeOrder(order: VendorOrderRequest): Promise<VendorOrderResponse>;
  abstract getOrderStatus(vendorOrderId: string): Promise<VendorOrderStatus | null>;
  abstract getTrackingInfo(
    vendorOrderId: string
  ): Promise<{ trackingNumber: string; trackingUrl: string } | null>;

  /**
   * Make HTTP request with error handling and timeout
   */
  protected async makeRequest<T>(
    endpoint: string,
    options: RequestInit = {},
    timeoutMs: number = 30000
  ): Promise<T> {
    const url = `${this.apiEndpoint}${endpoint}`;

    // Create abort controller for timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          ...options.headers,
        },
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const error = await response.text();
        throw new Error(`API request failed: ${response.status} - ${error}`);
      }

      return response.json();
    } catch (error: any) {
      clearTimeout(timeoutId);
      if (error.name === "AbortError") {
        throw new Error(`Request timeout after ${timeoutMs / 1000} seconds`);
      }
      throw error;
    }
  }

  /**
   * Convert USD to INR (approximate rate)
   */
  protected convertUsdToInr(usdAmount: number, rate: number = 83): number {
    return Math.ceil(usdAmount * rate);
  }
}
