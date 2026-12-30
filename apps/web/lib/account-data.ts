import { BROWSER_API_URL } from "@/lib/browser-api";
import type { SilverCoinGift } from "@/lib/silver-coin-gift";
import { getAccessToken } from "@/lib/supabase-auth";

export type AccountCustomer = {
  email?: string | null;
  phone?: string | null;
  firstName?: string | null;
  lastName?: string | null;
};

export type AccountReturnRequest = {
  id: string;
  type: string;
  reason: string;
  quantity: number;
  refundDestination?: string | null;
  requestedSize?: string | null;
  refundPaise: number;
  status: string;
  pickupProvider?: string | null;
  pickupAwb?: string | null;
  pickupTrackingUrl?: string | null;
  refundWalletPaise?: number;
  refundCashPaise?: number;
  refundStatus?: string | null;
  replacementProvider?: string | null;
  replacementAwb?: string | null;
  replacementTrackingUrl?: string | null;
  rejectionReason?: string | null;
  completedAt?: string | null;
  createdAt: string;
};

export type AccountOrderItem = {
  id: string;
  productName: string;
  slug: string;
  image?: string | null;
  size: string;
  color: string;
  quantity: number;
  returnableQuantity: number;
  unitPricePaise?: number;
  discountPaise?: number;
  totalPaise: number;
  exchangeSizes: string[];
  review?: {
    id: string;
    rating: number;
    title?: string | null;
    body: string;
    media?: Array<{ url: string; type: "image" | "video" }>;
    createdAt: string;
  } | null;
  returnRequests: AccountReturnRequest[];
};

export type AccountOrder = {
  orderNumber: string;
  status: string;
  afterSales?: { id: string; type: string; status: string; createdAt: string } | null;
  createdAt: string;
  confirmedAt?: string | null;
  packedAt?: string | null;
  shippedAt?: string | null;
  deliveredAt?: string | null;
  cancelledAt?: string | null;
  estimatedDeliveryStart?: string | null;
  estimatedDeliveryEnd?: string | null;
  canCancel?: boolean;
  returnWindowEndsAt?: string | null;
  canReturnOrExchange?: boolean;
  subtotalPaise?: number;
  discountPaise?: number;
  shippingPaise?: number;
  silverCoinGift?: SilverCoinGift | null;
  taxPaise?: number;
  totalPaise: number;
  walletAppliedPaise?: number;
  cashPayablePaise?: number;
  paymentStatus?: string | null;
  shippingAddress?: Record<string, unknown> | null;
  shipment?: {
    provider?: string | null;
    awb?: string | null;
    trackingUrl?: string | null;
    status?: string | null;
    createdAt?: string | null;
    shippedAt?: string | null;
    deliveredAt?: string | null;
  } | null;
  itemCount: number;
  items: AccountOrderItem[];
};

export type AccountOrdersPayload = {
  customer: AccountCustomer;
  orders: AccountOrder[];
};

async function authenticatedJson(path: string) {
  const token = await getAccessToken();
  if (!token) throw new Error("Please sign in to view your HIDI account.");
  const response = await fetch(`${BROWSER_API_URL}${path}`, {
    cache: "no-store",
    headers: { Authorization: `Bearer ${token}` },
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw new Error(payload?.message ?? "Unable to load your HIDI account.");
  return payload;
}

export async function fetchAccountOrders(): Promise<AccountOrdersPayload> {
  return authenticatedJson("/account/orders");
}

export async function fetchAccountOrder(orderNumber: string): Promise<{ customer: AccountCustomer; order: AccountOrder }> {
  return authenticatedJson(`/account/orders/${encodeURIComponent(orderNumber)}`);
}

export type OrderTrackingScan = {
  status: string;
  statusType: string | null;
  dateTime: string | null;
  location: string | null;
  instructions: string | null;
};

export type OrderTrackingPayload = {
  orderNumber: string;
  orderStatus: string;
  shipmentKind: "FORWARD" | "PICKUP" | "REPLACEMENT";
  provider: string | null;
  awb: string | null;
  shipmentStatus: string | null;
  liveAvailable: boolean;
  message: string | null;
  destinationSummary: string | null;
  milestones: {
    placedAt: string | null;
    confirmedAt: string | null;
    packedAt: string | null;
    shippedAt: string | null;
    deliveredAt: string | null;
    cancelledAt: string | null;
  };
  live: {
    status: string | null;
    statusType: string | null;
    statusDateTime: string | null;
    statusLocation: string | null;
    instructions: string | null;
    origin: string | null;
    destination: string | null;
    expectedDeliveryDate: string | null;
    pickedUpAt: string | null;
    scans: OrderTrackingScan[];
  } | null;
  items?: Array<{ productName: string; color: string; size: string; quantity: number }>;
};

export async function fetchOrderTracking(orderNumber: string, awb?: string | null): Promise<OrderTrackingPayload> {
  const query = awb ? `?awb=${encodeURIComponent(awb)}` : "";
  return authenticatedJson(`/account/orders/${encodeURIComponent(orderNumber)}/tracking${query}`);
}

export async function trackGuestOrder(input: { orderNumber: string; contact: string; awb?: string }): Promise<OrderTrackingPayload> {
  const response = await fetch(`${BROWSER_API_URL}/account/track-order`, {
    method: "POST",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw new Error(payload?.message ?? "Unable to load tracking details.");
  return payload as OrderTrackingPayload;
}

export async function cancelAccountOrder(
  orderNumber: string,
  reason?: string,
): Promise<{ customer: AccountCustomer; order: AccountOrder }> {
  const token = await getAccessToken();
  if (!token) throw new Error("Please sign in to cancel your HIDI order.");
  const response = await fetch(`${BROWSER_API_URL}/account/orders/${encodeURIComponent(orderNumber)}/cancel`, {
    method: "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(reason?.trim() ? { reason: reason.trim() } : {}),
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw new Error(payload?.message ?? "Unable to cancel this order.");
  return payload;
}

export function accountTitleCase(value?: string | null) {
  if (!value) return "Pending";
  return value.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}
