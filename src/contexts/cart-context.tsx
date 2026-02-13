"use client";

import { createContext, useContext, useEffect, useState, useCallback } from "react";

export interface CartItem {
  id: string;
  productId: string;
  name: string;
  price: number;
  image: string;
  quantity: number;
}

interface CartContextType {
  items: CartItem[];
  isLoading: boolean;
  addItem: (productId: string, quantity?: number) => Promise<void>;
  removeItem: (itemId: string) => Promise<void>;
  updateQuantity: (itemId: string, quantity: number) => Promise<void>;
  clearCart: () => Promise<void>;
  refreshCart: () => Promise<void>;
  totalItems: number;
  totalPrice: number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

interface ApiCartItem {
  id: string;
  productId: string;
  quantity: number;
  price: number;
  product: {
    id: string;
    name: string;
    images: string[];
    listingPrice: number;
  };
}

interface ApiCart {
  id: string;
  items: ApiCartItem[];
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Transform API cart to context cart items
  const transformCart = (apiCart: ApiCart): CartItem[] => {
    return (apiCart.items || []).map((item) => ({
      id: item.id,
      productId: item.productId,
      name: item.product?.name || "Unknown Product",
      price: item.product?.listingPrice || item.price,
      image: item.product?.images?.[0] || "/placeholder.png",
      quantity: item.quantity,
    }));
  };

  // Fetch cart from API
  const refreshCart = useCallback(async () => {
    try {
      const res = await fetch("/api/cart");
      if (res.ok) {
        const cart = await res.json();
        setItems(transformCart(cart));
      }
    } catch (error) {
      console.error("Failed to fetch cart:", error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Load cart on mount
  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  // Add item to cart
  const addItem = useCallback(async (productId: string, quantity: number = 1) => {
    try {
      const res = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, quantity }),
      });

      if (res.ok) {
        const cart = await res.json();
        setItems(transformCart(cart));
      } else {
        const error = await res.json();
        throw new Error(error.error || "Failed to add to cart");
      }
    } catch (error) {
      console.error("Add to cart error:", error);
      throw error;
    }
  }, []);

  // Remove item from cart
  const removeItem = useCallback(async (itemId: string) => {
    try {
      const res = await fetch("/api/cart", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId }),
      });

      if (res.ok) {
        const cart = await res.json();
        setItems(transformCart(cart));
      }
    } catch (error) {
      console.error("Remove from cart error:", error);
      throw error;
    }
  }, []);

  // Update item quantity
  const updateQuantity = useCallback(async (itemId: string, quantity: number) => {
    try {
      const res = await fetch("/api/cart", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId, quantity }),
      });

      if (res.ok) {
        const cart = await res.json();
        setItems(transformCart(cart));
      }
    } catch (error) {
      console.error("Update quantity error:", error);
      throw error;
    }
  }, []);

  // Clear entire cart
  const clearCart = useCallback(async () => {
    try {
      // Delete all items one by one (API doesn't have bulk delete)
      for (const item of items) {
        await fetch("/api/cart", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ itemId: item.id }),
        });
      }
      setItems([]);
    } catch (error) {
      console.error("Clear cart error:", error);
      throw error;
    }
  }, [items]);

  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
  const totalPrice = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        isLoading,
        addItem,
        removeItem,
        updateQuantity,
        clearCart,
        refreshCart,
        totalItems,
        totalPrice,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
}
