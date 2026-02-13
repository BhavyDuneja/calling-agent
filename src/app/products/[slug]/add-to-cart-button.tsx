"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShoppingCart, Minus, Plus, Check, Loader2 } from "lucide-react";
import { useCart } from "@/contexts/cart-context";

interface AddToCartButtonProps {
  productId: string;
  productName: string;
  price: number;
  image: string;
  inStock: boolean;
}

export default function AddToCartButton({
  productId,
  productName,
  price,
  image,
  inStock,
}: AddToCartButtonProps) {
  const router = useRouter();
  const [quantity, setQuantity] = useState(1);
  const [isAdding, setIsAdding] = useState(false);
  const [isAdded, setIsAdded] = useState(false);
  const [isBuying, setIsBuying] = useState(false);
  const { addItem } = useCart();

  const handleAddToCart = async () => {
    if (!inStock || isAdding) return;

    setIsAdding(true);
    try {
      await addItem(productId, quantity);
      setIsAdded(true);
      setTimeout(() => setIsAdded(false), 2000);
    } catch (error) {
      console.error("Failed to add to cart:", error);
    } finally {
      setIsAdding(false);
    }
  };

  const handleBuyNow = async () => {
    if (!inStock || isBuying) return;

    setIsBuying(true);
    try {
      await addItem(productId, quantity);
      router.push("/checkout");
    } catch (error) {
      console.error("Failed to add to cart:", error);
      setIsBuying(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Quantity Selector */}
      <div className="flex items-center gap-4">
        <span className="text-sm font-medium text-gray-700">Quantity:</span>
        <div className="flex items-center border border-gray-300 rounded-lg bg-white">
          <button
            onClick={() => setQuantity(Math.max(1, quantity - 1))}
            className="p-3 text-gray-600 hover:bg-gray-100 hover:text-gray-900 disabled:opacity-50 disabled:cursor-not-allowed rounded-l-lg transition"
            disabled={quantity <= 1}
          >
            <Minus className="h-4 w-4" />
          </button>
          <span className="px-5 py-2 font-semibold text-gray-900 min-w-12 text-center border-x border-gray-300">
            {quantity}
          </span>
          <button
            onClick={() => setQuantity(quantity + 1)}
            className="p-3 text-gray-600 hover:bg-gray-100 hover:text-gray-900 rounded-r-lg transition"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Add to Cart Button */}
      <button
        onClick={handleAddToCart}
        disabled={!inStock || isAdding}
        className={`w-full flex items-center justify-center gap-2 py-3 px-6 rounded-lg font-medium transition ${
          isAdded
            ? "bg-green-600 text-white"
            : inStock && !isAdding
              ? "bg-linear-to-r from-indigo-600 to-purple-600 text-white hover:opacity-90"
              : "bg-gray-300 text-gray-500 cursor-not-allowed"
        }`}
      >
        {isAdding ? (
          <>
            <Loader2 className="h-5 w-5 animate-spin" />
            Adding...
          </>
        ) : isAdded ? (
          <>
            <Check className="h-5 w-5" />
            Added to Cart
          </>
        ) : (
          <>
            <ShoppingCart className="h-5 w-5" />
            {inStock ? "Add to Cart" : "Out of Stock"}
          </>
        )}
      </button>

      {/* Buy Now */}
      {inStock && (
        <button
          onClick={handleBuyNow}
          disabled={isBuying}
          className="block w-full text-center py-3 px-6 border-2 border-indigo-600 text-indigo-600 rounded-lg font-medium hover:bg-indigo-50 transition disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isBuying ? (
            <span className="flex items-center justify-center gap-2">
              <Loader2 className="h-5 w-5 animate-spin" />
              Processing...
            </span>
          ) : (
            "Buy Now"
          )}
        </button>
      )}
    </div>
  );
}
