import { db } from "@/lib/db";
import { formatPrice } from "@/lib/pricing";
import {
  Package,
  ShoppingCart,
  Users,
  DollarSign,
  Clock,
  TrendingUp,
} from "lucide-react";

async function getDashboardStats() {
  const [
    totalProducts,
    pendingProducts,
    totalOrders,
    pendingOrders,
    totalCustomers,
    revenueResult,
  ] = await Promise.all([
    db.product.count({ where: { status: "APPROVED" } }),
    db.product.count({ where: { status: "PENDING" } }),
    db.order.count(),
    db.order.count({ where: { status: "PENDING" } }),
    db.user.count({ where: { role: "CUSTOMER" } }),
    db.order.aggregate({
      where: { status: { in: ["CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED"] } },
      _sum: { totalAmount: true },
    }),
  ]);

  return {
    totalProducts,
    pendingProducts,
    totalOrders,
    pendingOrders,
    totalCustomers,
    totalRevenue: revenueResult._sum.totalAmount?.toNumber() || 0,
  };
}

async function getRecentOrders() {
  return db.order.findMany({
    take: 5,
    orderBy: { createdAt: "desc" },
    include: {
      user: { select: { name: true, email: true } },
    },
  });
}

async function getPendingProducts() {
  return db.product.findMany({
    where: { status: "PENDING" },
    take: 5,
    orderBy: { createdAt: "desc" },
    include: {
      vendor: { select: { name: true } },
      category: { select: { name: true } },
    },
  });
}

export default async function AdminDashboard() {
  const [stats, recentOrders, pendingProducts] = await Promise.all([
    getDashboardStats(),
    getRecentOrders(),
    getPendingProducts(),
  ]);

  const statCards = [
    {
      name: "Total Revenue",
      value: formatPrice(stats.totalRevenue),
      icon: DollarSign,
      color: "bg-green-500",
    },
    {
      name: "Total Orders",
      value: stats.totalOrders.toString(),
      icon: ShoppingCart,
      color: "bg-blue-500",
    },
    {
      name: "Active Products",
      value: stats.totalProducts.toString(),
      icon: Package,
      color: "bg-purple-500",
    },
    {
      name: "Customers",
      value: stats.totalCustomers.toString(),
      icon: Users,
      color: "bg-orange-500",
    },
    {
      name: "Pending Orders",
      value: stats.pendingOrders.toString(),
      icon: Clock,
      color: "bg-yellow-500",
    },
    {
      name: "Pending Products",
      value: stats.pendingProducts.toString(),
      icon: TrendingUp,
      color: "bg-pink-500",
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-500">Welcome to your dropshipping admin panel</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {statCards.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.name}
              className="bg-white rounded-lg shadow p-6 flex items-center gap-4"
            >
              <div className={`${stat.color} p-3 rounded-lg`}>
                <Icon className="h-6 w-6 text-white" />
              </div>
              <div>
                <p className="text-sm text-gray-500">{stat.name}</p>
                <p className="text-2xl font-bold text-gray-900">{stat.value}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Two column layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Recent Orders */}
        <div className="bg-white rounded-lg shadow">
          <div className="p-6 border-b">
            <h2 className="text-lg font-semibold text-gray-900">Recent Orders</h2>
          </div>
          <div className="p-6">
            {recentOrders.length === 0 ? (
              <p className="text-gray-500 text-center py-4">No orders yet</p>
            ) : (
              <div className="space-y-4">
                {recentOrders.map((order) => (
                  <div
                    key={order.id}
                    className="flex items-center justify-between py-2 border-b last:border-0"
                  >
                    <div>
                      <p className="font-medium text-gray-900">
                        {order.orderNumber}
                      </p>
                      <p className="text-sm text-gray-500">
                        {order.user.name || order.user.email}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-medium text-gray-900">
                        {formatPrice(order.totalAmount.toNumber())}
                      </p>
                      <span
                        className={`inline-flex px-2 py-1 text-xs rounded-full ${
                          order.status === "DELIVERED"
                            ? "bg-green-100 text-green-800"
                            : order.status === "PENDING"
                            ? "bg-yellow-100 text-yellow-800"
                            : "bg-blue-100 text-blue-800"
                        }`}
                      >
                        {order.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Pending Products */}
        <div className="bg-white rounded-lg shadow">
          <div className="p-6 border-b">
            <h2 className="text-lg font-semibold text-gray-900">
              Products Awaiting Approval
            </h2>
          </div>
          <div className="p-6">
            {pendingProducts.length === 0 ? (
              <p className="text-gray-500 text-center py-4">
                No products pending approval
              </p>
            ) : (
              <div className="space-y-4">
                {pendingProducts.map((product) => (
                  <div
                    key={product.id}
                    className="flex items-center justify-between py-2 border-b last:border-0"
                  >
                    <div>
                      <p className="font-medium text-gray-900 truncate max-w-[200px]">
                        {product.name}
                      </p>
                      <p className="text-sm text-gray-500">
                        {product.vendor.name} • {product.category.name}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm text-gray-500">Vendor Price</p>
                      <p className="font-medium text-gray-900">
                        {formatPrice(product.vendorPrice.toNumber())}
                      </p>
                      <p className="text-sm text-green-600">
                        List: {formatPrice(product.listingPrice.toNumber())}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
