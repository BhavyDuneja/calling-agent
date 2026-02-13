import type {
  Product,
  Category,
  Vendor,
  Order,
  OrderItem,
  Article,
  User,
} from "@prisma/client";

// Product with relations
export type ProductWithRelations = Product & {
  vendor: Vendor;
  category: Category;
};

// Order with relations
export type OrderWithRelations = Order & {
  items: (OrderItem & {
    product: Product;
    vendor: Vendor;
  })[];
  user: Pick<User, "id" | "name" | "email">;
};

// Category with children
export type CategoryWithChildren = Category & {
  children: Category[];
  parent?: Category | null;
};

// Article with products
export type ArticleWithProducts = Article & {
  relatedProducts: {
    product: Product;
  }[];
};

// API Response types
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

// Cart types (client-side)
export interface CartItem {
  productId: string;
  product: Product;
  quantity: number;
}

export interface Cart {
  items: CartItem[];
  subtotal: number;
  total: number;
}

// Address type for forms
export interface AddressInput {
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  pincode: string;
  country?: string;
}

// Search/Filter types
export interface ProductFilters {
  categoryId?: string;
  minPrice?: number;
  maxPrice?: number;
  search?: string;
  sortBy?: "price_asc" | "price_desc" | "newest" | "popular";
  page?: number;
  pageSize?: number;
}

// Dashboard stats
export interface DashboardStats {
  totalOrders: number;
  totalRevenue: number;
  pendingOrders: number;
  totalProducts: number;
  pendingProducts: number;
  totalCustomers: number;
}

// Vendor sync result
export interface VendorSyncResult {
  vendorId: string;
  vendorName: string;
  productsAdded: number;
  productsUpdated: number;
  productsRemoved: number;
  errors: string[];
  duration: number;
}
