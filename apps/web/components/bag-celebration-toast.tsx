"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Check, Sparkles, X } from "lucide-react";
import { type SilverCoinGift } from "@/lib/silver-coin-gift";

export type BagAddedEventDetail = {
  itemCount?: number;
  subtotalPaise?: number | null;
  silverCoinGift?: SilverCoinGift | null;
};

export function BagCelebrationToast() {
  const [toast, setToast] = useState<{
    id: number;
    itemCount?: number;
    silverCoinGift?: SilverCoinGift | null;
  } | null>(null);
  const timerRef = useRef<number | null>(null);
  const counterRef = useRef(0);

  useEffect(() => {
    function onAdded(event: Event) {
      const detail = ((event as CustomEvent<BagAddedEventDetail>).detail ?? {}) as BagAddedEventDetail;
      const nextId = ++counterRef.current;
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      setToast({
        id: nextId,
        itemCount: detail.itemCount,
        silverCoinGift: detail.silverCoinGift ?? null,
      });
      timerRef.current = window.setTimeout(() => {
        setToast((current) => (current?.id === nextId ? null : current));
        timerRef.current = null;
      }, 3600);
    }
    window.addEventListener("hidi-bag-added", onAdded);
    return () => {
      window.removeEventListener("hidi-bag-added", onAdded);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  if (!toast) return null;

  return (
    <div key={toast.id} className="hidi-bag-toast" role="status" aria-live="polite">
      <span className="hidi-celebration-sparkles" aria-hidden="true">
        <i /><i /><i /><i /><i /><i /><i /><i />
      </span>
      <span className="hidi-bag-toast-badge" aria-hidden="true">
        <Check size={16} strokeWidth={2.5} />
      </span>
      <div className="hidi-bag-toast-copy">
        <strong>
          <Sparkles size={14} aria-hidden="true" />
          {toast.silverCoinGift ? `Successfully added · ${toast.silverCoinGift.label} unlocked!` : "Successfully added to your bag!"}
        </strong>
        <span>
          {toast.silverCoinGift
            ? `Free ${toast.silverCoinGift.label} is included automatically.`
            : typeof toast.itemCount === "number"
              ? `${toast.itemCount} item${toast.itemCount === 1 ? "" : "s"} in your shopping bag`
              : "Ready in your shopping bag"}
        </span>
      </div>
      <Link href="/cart" className="hidi-bag-toast-link" onClick={() => setToast(null)}>
        View bag →
      </Link>
      <button
        type="button"
        className="hidi-bag-toast-close"
        aria-label="Dismiss bag notification"
        onClick={() => setToast(null)}
      >
        <X size={15} aria-hidden="true" />
      </button>
    </div>
  );
}
