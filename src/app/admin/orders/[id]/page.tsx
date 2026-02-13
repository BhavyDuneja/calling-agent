import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { ArrowLeft, Package, Truck, User, CreditCard } from "lucide-react";
import OrderStatusBadge from "../order-status-badge";
import UpdateOrderStatus from "./update-status";

async function getOrder(id: string) {
  return db.order.findUnique({
    where: { id },
    include: {
      user: true,
      items: {
        include: {
          product: { include: { vendor: true } },
        },
      },
      payments: true,
    },
  });
}

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const order = await getOrder(id);

  if (!order) {
    notFound();
  }

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(price);
  };

  const formatDate = (date: Date) => {
    return new Intl.DateTimeFormat("en-IN", {
      dateStyle: "full",
      timeStyle: "short",
    }).format(new Date(date));
  };

  const shippingAddress = order.shippingAddress as any;

  return (
    <div>
      <Link
        href="/admin/orders"
        className="inline-flex items-center gap-1 text-gray-600 hover:text-gray-900 mb-6"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Orders
      </Link>

      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Order #{order.orderNumber}
          </h1>
          <p className="text-gray-500 mt-1">{formatDate(order.createdAt)}</p>
        </div>
        <OrderStatusBadge status={order.status} />
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Order Items */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-lg shadow-sm p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
              <Package className="h-5 w-5 text-blue-600" />
              Order Items
            </h2>

            <div className="space-y-4">
              {order.items.map((item) => (
                <div
                  key={item.id}
                  className="flex gap-4 pb-4 border-b last:border-0 last:pb-0"
                >
                  <div className="w-16 h-16 bg-gray-100 rounded flex-shrink-0">
                    {(item.product.images as string[])?.[0] && (
                      <img
                        src={(item.product.images as string[])[0]}
                        alt={item.product.name}
                        className="w-full h-full object-cover rounded"
                      />
                    )}
                  </div>
                  <div className="flex-1">
                    <p className="font-medium text-gray-900">{item.product.name}</p>
                    <p className="text-sm text-gray-500">
                      Vendor: {item.product.vendor?.name || "N/A"}
                    </p>
                    <p className="text-sm text-gray-500">Qty: {item.quantity}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium text-gray-900">
                      {formatPrice(item.price.toNumber() * item.quantity)}
                    </p>
                    <p className="text-sm text-gray-500">
                      {formatPrice(item.price.toNumber())} each
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Totals */}
            <div className="mt-6 pt-4 border-t space-y-2">
              <div className="flex justify-between text-gray-600">
                <span>Subtotal</span>
                <span>{formatPrice(order.subtotal.toNumber())}</span>
              </div>
              <div className="flex justify-between text-gray-600">
                <span>Shipping</span>
                <span>
                  {order.shippingCost.toNumber() === 0
                    ? "FREE"
                    : formatPrice(order.shippingCost.toNumber())}
                </span>
              </div>
              <div className="flex justify-between text-lg font-bold text-gray-900 pt-2 border-t">
                <span>Total</span>
                <span>{formatPrice(order.total.toNumber())}</span>
              </div>
            </div>
          </div>

          {/* Update Status */}
          <div className="bg-white rounded-lg shadow-sm p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
              <Truck className="h-5 w-5 text-blue-600" />
              Update Order Status
            </h2>
            <UpdateOrderStatus orderId={order.id} currentStatus={order.status} />
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Customer */}
          <div className="bg-white rounded-lg shadow-sm p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
              <User className="h-5 w-5 text-blue-600" />
              Customer
            </h2>
            <div className="space-y-2 text-sm">
              <p className="font-medium text-gray-900">
                {order.user?.name || shippingAddress?.name}
              </p>
              <p className="text-gray-500">{order.user?.email}</p>
              <p className="text-gray-500">{shippingAddress?.phone}</p>
            </div>
          </div>

          {/* Shipping Address */}
          <div className="bg-white rounded-lg shadow-sm p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
              <Truck className="h-5 w-5 text-blue-600" />
              Shipping Address
            </h2>
            <div className="text-sm text-gray-600">
              <p className="font-medium text-gray-900">{shippingAddress?.name}</p>
              <p>{shippingAddress?.address}</p>
              <p>
                {shippingAddress?.city}, {shippingAddress?.state}
              </p>
              <p>{shippingAddress?.pincode}</p>
              <p className="mt-2">Phone: {shippingAddress?.phone}</p>
            </div>
          </div>

          {/* Payment */}
          <div className="bg-white rounded-lg shadow-sm p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-blue-600" />
              Payment
            </h2>
            {order.payments.length > 0 ? (
              <div className="text-sm">
                <p className="text-gray-600">
                  Status:{" "}
                  <span
                    className={`font-medium ${
                      order.payments[0].status === "COMPLETED"
                        ? "text-green-600"
                        : "text-yellow-600"
                    }`}
                  >
                    {order.payments[0].status}
                  </span>
                </p>
                <p className="text-gray-600 mt-1">
                  Method: {order.payments[0].provider}
                </p>
                {order.payments[0].transactionId && (
                  <p className="text-gray-500 mt-1 text-xs">
                    Txn: {order.payments[0].transactionId}
                  </p>
                )}
              </div>
            ) : (
              <p className="text-sm text-gray-500">No payment recorded</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
