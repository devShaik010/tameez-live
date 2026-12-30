export const BACKEND_UNAVAILABLE = "This feature will be available when the backend is connected.";

export function money(paise: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(paise / 100);
}
export function errorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
}
export type AccountUser = {
  id: string;
  email: string;
  name: string;
};
export type Address = {
  id: string;
  name: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefault: boolean;
};
export type Order = {
  id: string;
  orderNumber: string;
  userId: string;
  status: string;
  paymentStatus: string;
  subtotalPaise: number;
  shippingPaise: number;
  totalPaise: number;
  shippingAddress: Omit<Address, "id" | "isDefault">;
  customerNote: string;
  trackingNumber: string;
  carrier: string;
  createdAt: string;
  updatedAt: string;
  items: {
    id: string;
    productId: string;
    variantId: string;
    name: string;
    sku: string;
    size: string;
    color: string;
    image: string;
    quantity: number;
    unitPricePaise: number;
    totalPaise: number;
  }[];
  events: { id: string; status: string; note: string; createdAt: string }[];
};
export type PageData<T> = {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
};
