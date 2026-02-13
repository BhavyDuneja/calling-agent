import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { cookies } from "next/headers";

// Get or create cart
async function getOrCreateCart(userId?: string) {
  const cookieStore = await cookies();
  let sessionId = cookieStore.get("cart_session")?.value;

  if (userId) {
    // User is logged in, find or create user cart
    let cart = await db.cart.findFirst({
      where: { userId },
      include: {
        items: {
          include: { product: { include: { category: true } } },
        },
      },
    });

    if (!cart) {
      // Check if there's a session cart to merge
      if (sessionId) {
        cart = await db.cart.findUnique({
          where: { sessionId },
          include: {
            items: {
              include: { product: { include: { category: true } } },
            },
          },
        });

        if (cart) {
          // Assign session cart to user
          cart = await db.cart.update({
            where: { id: cart.id },
            data: { userId, sessionId: null },
            include: {
              items: {
                include: { product: { include: { category: true } } },
              },
            },
          });
        }
      }

      if (!cart) {
        cart = await db.cart.create({
          data: { userId },
          include: {
            items: {
              include: { product: { include: { category: true } } },
            },
          },
        });
      }
    }

    return cart;
  } else {
    // Guest user, use session cart
    if (!sessionId) {
      sessionId = crypto.randomUUID();
      cookieStore.set("cart_session", sessionId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 60 * 60 * 24 * 30, // 30 days
      });
    }

    let cart = await db.cart.findUnique({
      where: { sessionId },
      include: {
        items: {
          include: { product: { include: { category: true } } },
        },
      },
    });

    if (!cart) {
      cart = await db.cart.create({
        data: { sessionId },
        include: {
          items: {
            include: { product: { include: { category: true } } },
          },
        },
      });
    }

    return cart;
  }
}

// GET - Get cart
export async function GET() {
  try {
    const session = await auth();
    const cart = await getOrCreateCart(session?.user?.id);

    return NextResponse.json(cart);
  } catch (error) {
    console.error("Get cart error:", error);
    return NextResponse.json({ error: "Failed to get cart" }, { status: 500 });
  }
}

// POST - Add item to cart
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    const { productId, quantity = 1 } = await request.json();

    if (!productId) {
      return NextResponse.json({ error: "Product ID required" }, { status: 400 });
    }

    // Verify product exists
    const product = await db.product.findUnique({
      where: { id: productId },
    });

    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    if (product.status !== "APPROVED") {
      return NextResponse.json(
        { error: "Product is not available for purchase" },
        { status: 400 }
      );
    }

    const cart = await getOrCreateCart(session?.user?.id);

    // Check if item already in cart
    const existingItem = cart.items.find((item) => item.productId === productId);

    if (existingItem) {
      await db.cartItem.update({
        where: { id: existingItem.id },
        data: { quantity: existingItem.quantity + quantity },
      });
    } else {
      await db.cartItem.create({
        data: {
          cartId: cart.id,
          productId,
          quantity,
          price: product.listingPrice,
        },
      });
    }

    // Fetch updated cart
    const updatedCart = await db.cart.findUnique({
      where: { id: cart.id },
      include: {
        items: {
          include: { product: { include: { category: true } } },
        },
      },
    });

    return NextResponse.json(updatedCart);
  } catch (error) {
    console.error("Add to cart error:", error);
    return NextResponse.json({ error: "Failed to add to cart" }, { status: 500 });
  }
}

// PUT - Update cart item quantity
export async function PUT(request: NextRequest) {
  try {
    const session = await auth();
    const { itemId, quantity } = await request.json();

    if (!itemId || quantity === undefined) {
      return NextResponse.json(
        { error: "Item ID and quantity required" },
        { status: 400 }
      );
    }

    const cart = await getOrCreateCart(session?.user?.id);

    // Verify item belongs to this cart
    const item = cart.items.find((i) => i.id === itemId);
    if (!item) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }

    if (quantity <= 0) {
      await db.cartItem.delete({ where: { id: itemId } });
    } else {
      await db.cartItem.update({
        where: { id: itemId },
        data: { quantity },
      });
    }

    // Fetch updated cart
    const updatedCart = await db.cart.findUnique({
      where: { id: cart.id },
      include: {
        items: {
          include: { product: { include: { category: true } } },
        },
      },
    });

    return NextResponse.json(updatedCart);
  } catch (error) {
    console.error("Update cart error:", error);
    return NextResponse.json({ error: "Failed to update cart" }, { status: 500 });
  }
}

// DELETE - Remove item from cart
export async function DELETE(request: NextRequest) {
  try {
    const session = await auth();
    const { itemId } = await request.json();

    if (!itemId) {
      return NextResponse.json({ error: "Item ID required" }, { status: 400 });
    }

    const cart = await getOrCreateCart(session?.user?.id);

    // Verify item belongs to this cart
    const item = cart.items.find((i) => i.id === itemId);
    if (!item) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }

    await db.cartItem.delete({ where: { id: itemId } });

    // Fetch updated cart
    const updatedCart = await db.cart.findUnique({
      where: { id: cart.id },
      include: {
        items: {
          include: { product: { include: { category: true } } },
        },
      },
    });

    return NextResponse.json(updatedCart);
  } catch (error) {
    console.error("Remove from cart error:", error);
    return NextResponse.json(
      { error: "Failed to remove from cart" },
      { status: 500 }
    );
  }
}
