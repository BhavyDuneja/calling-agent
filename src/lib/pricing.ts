/**
 * Pricing Engine for Dropshipping Platform
 *
 * Pricing Rules:
 * - If vendor price < 500 INR: listing_price = vendor_price + 100 INR
 * - If vendor price >= 500 INR: listing_price = vendor_price + 20%
 */

export interface PricingResult {
  vendorPrice: number;
  listingPrice: number;
  margin: number;
  marginPercent: number;
}

/**
 * Calculate the listing price based on vendor price
 * @param vendorPrice - The price from the vendor in INR
 * @returns The calculated listing price in INR
 */
export function calculateListingPrice(vendorPrice: number): number {
  if (vendorPrice < 500) {
    // Fixed markup of 100 INR for items under 500
    return Math.ceil(vendorPrice + 100);
  }
  // 20% markup for items 500 and above
  return Math.ceil(vendorPrice * 1.20);
}

/**
 * Calculate full pricing details
 * @param vendorPrice - The price from the vendor in INR
 * @returns Complete pricing breakdown
 */
export function calculatePricing(vendorPrice: number): PricingResult {
  const listingPrice = calculateListingPrice(vendorPrice);
  const margin = listingPrice - vendorPrice;
  const marginPercent = (margin / vendorPrice) * 100;

  return {
    vendorPrice,
    listingPrice,
    margin,
    marginPercent: Math.round(marginPercent * 100) / 100, // Round to 2 decimal places
  };
}

/**
 * Calculate compare-at price (original price before discount)
 * Shows a "discount" by inflating the compare-at price
 * @param listingPrice - The actual listing price
 * @param discountPercent - Percentage to inflate (default 15%)
 * @returns The compare-at price
 */
export function calculateCompareAtPrice(
  listingPrice: number,
  discountPercent: number = 15
): number {
  return Math.ceil(listingPrice / (1 - discountPercent / 100));
}

/**
 * Format price for display in INR
 * @param price - Price in INR
 * @returns Formatted price string
 */
export function formatPrice(price: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(price);
}

/**
 * Calculate order totals
 */
export interface OrderTotals {
  subtotal: number;
  tax: number;
  shipping: number;
  discount: number;
  total: number;
}

export function calculateOrderTotals(
  items: { price: number; quantity: number }[],
  shippingAmount: number = 0,
  discountAmount: number = 0,
  taxRate: number = 0 // GST rate if applicable
): OrderTotals {
  const subtotal = items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );
  const tax = Math.ceil(subtotal * (taxRate / 100));
  const total = subtotal + tax + shippingAmount - discountAmount;

  return {
    subtotal,
    tax,
    shipping: shippingAmount,
    discount: discountAmount,
    total: Math.max(0, total),
  };
}
