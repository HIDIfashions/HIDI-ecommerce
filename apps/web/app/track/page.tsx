import type { Metadata } from "next";
import { TrackOrderClient } from "@/components/track-order-client";

export const metadata: Metadata = {
  title: "Track Your Order",
  description: "Check live order status and Delhivery shipment tracking updates directly on HIDI.",
  alternates: { canonical: "/track" },
};

export default function TrackOrderPage() {
  return <TrackOrderClient />;
}
