import Razorpay from "razorpay";
import crypto from "crypto";

// Initialize Razorpay instance
export const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID!,
  key_secret: process.env.RAZORPAY_KEY_SECRET!,
});

export interface CreateOrderOptions {
  amount: number; // Amount in INR (will be converted to paise)
  currency?: string;
  receipt: string;
  notes?: Record<string, string>;
}

export interface RazorpayOrder {
  id: string;
  entity: string;
  amount: number;
  amount_paid: number;
  amount_due: number;
  currency: string;
  receipt: string;
  status: string;
  created_at: number;
}

/**
 * Create a Razorpay order
 */
export async function createRazorpayOrder(
  options: CreateOrderOptions
): Promise<RazorpayOrder> {
  const order = await razorpay.orders.create({
    amount: options.amount * 100, // Convert to paise
    currency: options.currency || "INR",
    receipt: options.receipt,
    notes: options.notes,
  });

  return order as RazorpayOrder;
}

/**
 * Verify Razorpay payment signature
 */
export function verifyPaymentSignature(
  orderId: string,
  paymentId: string,
  signature: string
): boolean {
  const body = orderId + "|" + paymentId;
  const expectedSignature = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET!)
    .update(body)
    .digest("hex");

  return expectedSignature === signature;
}

/**
 * Verify Razorpay webhook signature
 */
export function verifyWebhookSignature(
  body: string,
  signature: string
): boolean {
  const expectedSignature = crypto
    .createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET!)
    .update(body)
    .digest("hex");

  return expectedSignature === signature;
}

/**
 * Fetch payment details
 */
export async function getPaymentDetails(paymentId: string) {
  return razorpay.payments.fetch(paymentId);
}

/**
 * Initiate refund
 */
export async function initiateRefund(
  paymentId: string,
  amount?: number, // Amount in INR for partial refund
  notes?: Record<string, string>
) {
  const refundOptions: { amount?: number; notes?: Record<string, string> } = {};

  if (amount) {
    refundOptions.amount = amount * 100; // Convert to paise
  }

  if (notes) {
    refundOptions.notes = notes;
  }

  return razorpay.payments.refund(paymentId, refundOptions);
}

/**
 * Get Razorpay client-side configuration
 */
export function getRazorpayConfig() {
  return {
    key: process.env.RAZORPAY_KEY_ID!,
    currency: "INR",
    name: process.env.NEXT_PUBLIC_SITE_NAME || "DropShop",
    description: "Complete your purchase",
    image: "/logo.png", // Add your logo
    theme: {
      color: "#2563eb", // Blue-600
    },
  };
}
