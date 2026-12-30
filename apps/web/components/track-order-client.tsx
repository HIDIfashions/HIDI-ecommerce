"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { MapPin, RefreshCw } from "lucide-react";
import { OrderLiveTrackingView } from "@/components/account/order-live-tracking";
import { trackGuestOrder, type OrderTrackingPayload } from "@/lib/account-data";
import styles from "./track-order.module.css";

function formatMilestone(value?: string | null) {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(parsed);
}

export function TrackOrderClient() {
  const [orderNumber, setOrderNumber] = useState("");
  const [contact, setContact] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<OrderTrackingPayload | null>(null);

  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get("order")?.trim();
    if (param) {
      setOrderNumber((current) => current || param.slice(0, 64));
    }
  }, []);

  async function lookup(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (!orderNumber.trim() || !contact.trim()) {
      setError("Enter both your order number and the email or mobile number used at checkout.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const payload = await trackGuestOrder({ orderNumber: orderNumber.trim(), contact: contact.trim() });
      setResult(payload);
    } catch (cause) {
      setResult(null);
      setError(cause instanceof Error ? cause.message : "Unable to load tracking details.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className={`container ${styles.page}`}>
      <header className={styles.header}>
        <p className="eyebrow">HIDI ORDER TRACKING</p>
        <h1>Track your parcel on HIDI.</h1>
        <p>Follow order progress and live courier updates without leaving the site.</p>
      </header>

      <section className={styles.card}>
        <form className={styles.form} onSubmit={(event) => void lookup(event)}>
          <label>
            <span>Order number</span>
            <input
              type="text"
              value={orderNumber}
              onChange={(event) => setOrderNumber(event.target.value)}
              placeholder="e.g. HIDI-2026-1042"
              autoComplete="off"
              required
            />
          </label>
          <label>
            <span>Email or mobile number</span>
            <input
              type="text"
              value={contact}
              onChange={(event) => setContact(event.target.value)}
              placeholder="Email or 10-digit mobile used for the order"
              autoComplete="email"
              required
            />
          </label>
          <button type="submit" disabled={loading}>
            <MapPin size={15} aria-hidden="true" />
            <span>{loading ? "Checking…" : "Track order"}</span>
          </button>
        </form>
        <p className={styles.accountHint}>
          Signed in already? <Link href="/account/orders">View all orders in My HIDI →</Link>
        </p>
        {error && <p className={styles.error} role="alert">{error}</p>}
      </section>

      {result && (
        <section className={styles.resultCard} aria-live="polite">
          <div className={styles.resultHead}>
            <div>
              <p className="eyebrow">ORDER {result.orderNumber}</p>
              <h2>{result.orderStatus.replace(/_/g, " ")}</h2>
              {result.destinationSummary && <p className={styles.destination}>Destination: {result.destinationSummary}</p>}
            </div>
            <button type="button" className={styles.refreshBtn} onClick={() => void lookup()} disabled={loading}>
              <RefreshCw size={13} aria-hidden="true" />
              <span>{loading ? "Refreshing…" : "Refresh"}</span>
            </button>
          </div>

          <ul className={styles.milestones}>
            <li><span>Order placed</span><strong>{formatMilestone(result.milestones.placedAt) ?? "Pending"}</strong></li>
            {result.orderStatus === "CANCELLED" ? (
              <li><span>Cancelled</span><strong>{formatMilestone(result.milestones.cancelledAt) ?? "Cancelled"}</strong></li>
            ) : (
              <>
                <li><span>Confirmed</span><strong>{formatMilestone(result.milestones.confirmedAt) ?? "Pending"}</strong></li>
                <li><span>Packed</span><strong>{formatMilestone(result.milestones.packedAt) ?? "In progress"}</strong></li>
                <li><span>Shipped</span><strong>{formatMilestone(result.milestones.shippedAt) ?? "Awaiting dispatch"}</strong></li>
                <li><span>Delivered</span><strong>{formatMilestone(result.milestones.deliveredAt) ?? "In progress"}</strong></li>
              </>
            )}
          </ul>

          {result.items && result.items.length > 0 && (
            <div className={styles.items}>
              <strong>Pieces in this order</strong>
              <ul>
                {result.items.map((item, idx) => (
                  <li key={`${item.productName}-${idx}`}>
                    {item.productName} · {item.color} · Size {item.size} × {item.quantity}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <OrderLiveTrackingView
            tracking={result}
            onRefresh={() => void lookup()}
            refreshing={loading}
          />
        </section>
      )}
    </main>
  );
}
