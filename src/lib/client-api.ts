let refreshInFlight: Promise<boolean> | null = null;
export function refreshSession(): Promise<boolean> {
  if (!refreshInFlight)
    refreshInFlight = fetch("/api/auth/refresh", {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
    })
      .then((r) => r.ok)
      .catch(() => false)
      .finally(() => {
        refreshInFlight = null;
      });
  return refreshInFlight;
}
export class ClientError extends Error {
  constructor(
    message: string,
    public status = 500,
    public code?: string,
  ) {
    super(message);
  }
}
export async function api<T>(
  path: string,
  init: RequestInit = {},
  retry = true,
): Promise<T> {
  const response = await fetch(path, {
    ...init,
    credentials: "same-origin",
    headers: {
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...init.headers,
    },
    cache: "no-store",
  });
  if (response.status === 401 && retry && !path.startsWith("/api/auth/")) {
    if (await refreshSession()) return api<T>(path, init, false);
  }
  const payload = await response
    .json()
    .catch(() => ({ error: "The server could not complete this request." }));
  if (!response.ok)
    throw new ClientError(
      payload.error || "Something went wrong. Please try again.",
      response.status,
      payload.code,
    );
  return payload.data as T;
}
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
export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: "customer" | "admin";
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
