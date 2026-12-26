"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";

const POPUP_DURATION_MS = 5000;
const POPUP_SEEN_KEY = "hidi_offer_popup_seen_v1";

export function OfferPopup() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [seconds, setSeconds] = useState(5);

  useEffect(() => {
    if (pathname.startsWith("/admin") || pathname.startsWith("/checkout")) return;

    let isReload = false;
    try {
      const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
      isReload = nav?.type === "reload";
    } catch {
      // Ignore environments without navigation timing
    }

    let seen = false;
    try {
      seen = sessionStorage.getItem(POPUP_SEEN_KEY) === "1";
    } catch {
      // Ignore storage access failures
    }

    if (seen && !(pathname === "/" && isReload)) return;
    try {
      sessionStorage.setItem(POPUP_SEEN_KEY, "1");
    } catch {
      // Ignore storage access failures
    }

    let tickId: number | undefined;
    let closeId: number | undefined;
    const openId = window.setTimeout(() => {
      setSeconds(5);
      setOpen(true);
      tickId = window.setInterval(() => {
        setSeconds((s) => (s > 0 ? s - 1 : 0));
      }, 1000);
      closeId = window.setTimeout(() => {
        setOpen(false);
      }, POPUP_DURATION_MS);
    }, 250);

    return () => {
      window.clearTimeout(openId);
      if (tickId !== undefined) window.clearInterval(tickId);
      if (closeId !== undefined) window.clearTimeout(closeId);
    };
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="hidi-offer-modal is-open"
      data-hidi-offer-popup="true"
      role="dialog"
      aria-modal="false"
      aria-labelledby="hidi-offer-popup-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) setOpen(false);
      }}
    >
      <div className="hidi-offer-modal__card">
        <button
          type="button"
          className="hidi-offer-modal__close"
          aria-label="Close offers popup"
          onClick={() => setOpen(false)}
        >
          ×
        </button>
        <p className="hidi-offer-modal__eyebrow">HIDI EXCLUSIVE OFFERS</p>
        <h2 id="hidi-offer-popup-title" className="hidi-offer-modal__title">
          Special <em>Privileges</em> Waiting for You
        </h2>
        <ul className="hidi-offer-modal__list">
          <li className="hidi-offer-modal__item">
            <span className="hidi-offer-modal__gem" aria-hidden="true">✦</span>
            <div>
              <strong>Flat ₹250 OFF Your First Order</strong>
              <span>Shop ₹1,499+ · Use Code: <strong>WELCOME250</strong></span>
            </div>
          </li>
          <li className="hidi-offer-modal__item">
            <span className="hidi-offer-modal__gem" aria-hidden="true">✦</span>
            <div>
              <strong>Free Silver Coin Rewards</strong>
              <span>2g on ₹5,000+ · 5g on ₹10,000+ · 10g on ₹15,000+</span>
            </div>
          </li>
          <li className="hidi-offer-modal__item">
            <span className="hidi-offer-modal__gem" aria-hidden="true">✦</span>
            <div>
              <strong>Earn Rewards &amp; Free Shipping</strong>
              <span>2 Points per ₹100 (1 Point = ₹1) · Free delivery above ₹3,000</span>
            </div>
          </li>
        </ul>
        <div className="hidi-offer-modal__foot">
          <Link
            href="/collections/all"
            className="hidi-offer-modal__cta"
            onClick={() => setOpen(false)}
          >
            Shop Now →
          </Link>
          <span className="hidi-offer-modal__timer" aria-live="polite">
            Closing in <strong>{seconds}</strong>s
          </span>
        </div>
        <div className="hidi-offer-modal__progress" aria-hidden="true">
          <div className="hidi-offer-modal__bar" />
        </div>
      </div>
    </div>
  );
}
