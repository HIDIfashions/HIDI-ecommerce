"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Truck } from "lucide-react";
import { fetchOrderTracking, type OrderTrackingPayload } from "@/lib/account-data";
import styles from "./account-order-detail.module.css";

function formatScanDate(value?: string | null) {
  if (!value) return null;
  const parsed = new Date(
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?$/.test(value) ? `${value}+05:30` : value,
  );
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
}

export function OrderLiveTrackingView({
  tracking,
  onRefresh,
  refreshing,
}: {
  tracking: OrderTrackingPayload;
  onRefresh?: () => void;
  refreshing?: boolean;
}) {
  const live = tracking.live;
  const expected = formatScanDate(live?.expectedDeliveryDate);
  const updated = formatScanDate(live?.statusDateTime);
  const routeLabel = [live?.origin, live?.destination ?? tracking.destinationSummary].filter(Boolean).join(" → ");

  return (
    <div className={styles.liveBox}>
      <div className={styles.liveHeader}>
        <div className={styles.liveTitle}>
          <Truck size={15} aria-hidden="true" />
          <strong>
            {live?.status || tracking.shipmentStatus || tracking.orderStatus.replace(/_/g, " ")}
          </strong>
          {tracking.shipmentKind !== "FORWARD" && (
            <span className={styles.liveKind}>
              {tracking.shipmentKind === "PICKUP" ? "Return pickup" : "Replacement"}
            </span>
          )}
        </div>
        {onRefresh && (
          <button
            type="button"
            className={styles.refreshTrackButton}
            onClick={onRefresh}
            disabled={refreshing}
          >
            <RefreshCw size={13} aria-hidden="true" />
            <span>{refreshing ? "Refreshing…" : "Refresh"}</span>
          </button>
        )}
      </div>

      <div className={styles.liveMeta}>
        {tracking.provider && <span>Courier: {tracking.provider}</span>}
        {tracking.awb && <span>AWB: {tracking.awb}</span>}
        {routeLabel && <span>Route: {routeLabel}</span>}
        {expected && <span>Expected delivery: {expected}</span>}
        {updated && <span>Updated: {updated}</span>}
      </div>

      {live?.statusLocation && (
        <p className={styles.liveSummary}>
          Current location: <strong>{live.statusLocation}</strong>
          {live.instructions ? ` — ${live.instructions}` : ""}
        </p>
      )}

      {tracking.message && <p className={styles.liveNote}>{tracking.message}</p>}

      {live?.scans && live.scans.length > 0 && (
        <ol className={styles.scanTimeline} aria-label="Shipment scan history">
          {live.scans.map((scan, index) => {
            const scanTime = formatScanDate(scan.dateTime);
            return (
              <li
                key={`${scan.dateTime ?? "scan"}-${index}`}
                className={index === 0 ? styles.scanLatest : styles.scanItem}
              >
                <span className={styles.scanDot} aria-hidden="true" />
                <div className={styles.scanBody}>
                  <div className={styles.scanTop}>
                    <strong>{scan.status}</strong>
                    {scanTime && <time>{scanTime}</time>}
                  </div>
                  {(scan.location || scan.instructions) && (
                    <p>
                      {[scan.location, scan.instructions].filter(Boolean).join(" · ")}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

export function OrderLiveTracking({
  orderNumber,
  awb,
}: {
  orderNumber: string;
  awb?: string | null;
}) {
  const [tracking, setTracking] = useState<OrderTrackingPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchOrderTracking(orderNumber, awb);
      setTracking(data);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load live tracking right now.");
    } finally {
      setLoading(false);
    }
  }, [orderNumber, awb]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading && !tracking) {
    return <p className={styles.liveNote} role="status">Fetching live Delhivery tracking updates…</p>;
  }
  if (error && !tracking) {
    return (
      <div className={styles.liveBox}>
        <p className={styles.liveNote}>{error}</p>
        <button type="button" className={styles.refreshTrackButton} onClick={() => void load()}>
          <RefreshCw size={13} aria-hidden="true" />
          <span>Try again</span>
        </button>
      </div>
    );
  }
  if (!tracking) return null;

  return <OrderLiveTrackingView tracking={tracking} onRefresh={() => void load()} refreshing={loading} />;
}
