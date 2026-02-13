/**
 * Shipping cost calculation
 *
 * Rules:
 * - FREE shipping on orders ₹499 and above
 * - Flat ₹49 shipping for orders below ₹499
 * - Premium express shipping: ₹99 (optional)
 */

export interface ShippingOption {
  id: string;
  name: string;
  description: string;
  cost: number;
  estimatedDays: string;
}

export const FREE_SHIPPING_THRESHOLD = 499; // INR
export const STANDARD_SHIPPING_COST = 49; // INR
export const EXPRESS_SHIPPING_COST = 99; // INR

/**
 * Calculate shipping cost based on subtotal
 */
export function calculateShippingCost(subtotal: number, shippingMethod: string = "standard"): number {
  if (shippingMethod === "express") {
    return EXPRESS_SHIPPING_COST;
  }

  // Free shipping for orders above threshold
  if (subtotal >= FREE_SHIPPING_THRESHOLD) {
    return 0;
  }

  return STANDARD_SHIPPING_COST;
}

/**
 * Get available shipping options for an order
 */
export function getShippingOptions(subtotal: number): ShippingOption[] {
  const options: ShippingOption[] = [];

  // Standard shipping
  const standardCost = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING_COST;
  options.push({
    id: "standard",
    name: standardCost === 0 ? "Free Shipping" : "Standard Shipping",
    description: standardCost === 0
      ? "Free delivery on orders above ₹499"
      : "Regular delivery",
    cost: standardCost,
    estimatedDays: "5-7 business days",
  });

  // Express shipping (always available)
  options.push({
    id: "express",
    name: "Express Shipping",
    description: "Faster delivery",
    cost: EXPRESS_SHIPPING_COST,
    estimatedDays: "2-3 business days",
  });

  return options;
}

/**
 * Get how much more needed for free shipping
 */
export function getAmountForFreeShipping(subtotal: number): number {
  if (subtotal >= FREE_SHIPPING_THRESHOLD) {
    return 0;
  }
  return FREE_SHIPPING_THRESHOLD - subtotal;
}
