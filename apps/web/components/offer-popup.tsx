"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

const POPUP_DURATION_MS = 20000;
const POPUP_SEEN_KEY = "hidi_offer_popup_seen_v1";

function countdownParts() {
  const now = Date.now();
  const istOffset = 19800000;
  const istNow = new Date(now + istOffset);
  const end = Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), istNow.getUTCDate() + 1, 0, 0, 0) - istOffset;
  const rem = Math.max(100, end - now);
  const h = Math.floor(rem / 3600000);
  const m = Math.floor((rem % 3600000) / 60000);
  const s = Math.floor((rem % 60000) / 1000);
  const t = Math.floor((rem % 1000) / 100);
  const pad = (n: number) => String(n).padStart(2, "0");
  return [pad(h), pad(m), pad(s), String(t)];
}

function StampSeal() {
  return (
    <svg className="hidi-offer-modal__stamp" viewBox="0 0 64 64" width={54} height={54} aria-hidden="true">
      <circle cx="32" cy="32" r="28" fill="none" stroke="currentColor" strokeWidth="1.6" strokeDasharray="4 2" />
      <circle cx="32" cy="32" r="22" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <line x1="12" y1="24" x2="52" y2="24" stroke="currentColor" strokeWidth="1" opacity="0.6" />
      <line x1="12" y1="40" x2="52" y2="40" stroke="currentColor" strokeWidth="1" opacity="0.6" />
      <text x="32" y="35" textAnchor="middle" fontSize="10.5" fontWeight="700" fontFamily="system-ui,sans-serif" fill="currentColor" transform="rotate(-14 32 32)">
        Active
      </text>
    </svg>
  );
}

export function OfferPopup() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [clock, setClock] = useState<string[]>(["23", "59", "59", "9"]);
  const autoTimerRef = useRef<number | undefined>(undefined);

  function pauseAutoClose() {
    if (autoTimerRef.current !== undefined) {
      window.clearTimeout(autoTimerRef.current);
      autoTimerRef.current = undefined;
    }
  }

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

    const openId = window.setTimeout(() => {
      setClock(countdownParts());
      setOpen(true);
    }, 250);

    return () => {
      window.clearTimeout(openId);
    };
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const tickId = window.setInterval(() => {
      setClock(countdownParts());
    }, 100);
    autoTimerRef.current = window.setTimeout(() => {
      setOpen(false);
    }, POPUP_DURATION_MS);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearInterval(tickId);
      pauseAutoClose();
      window.removeEventListener("keydown", onKeyDown);
    };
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
      <div
        className="hidi-offer-modal__card"
        onPointerDown={pauseAutoClose}
        onTouchStart={pauseAutoClose}
        onWheel={pauseAutoClose}
      >
        <div className="hidi-offer-modal__crown" aria-hidden="true">
          <svg viewBox="0 0 72 44" width={66} height={40} fill="none">
            <path d="M12 18L15 11L18 18L25 21L18 24L15 31L12 24L5 21L12 18Z" fill="#e5c279" />
            <circle cx="59" cy="14" r="2.2" fill="#e5c279" />
            <rect x="24" y="18" width="24" height="19" rx="3" fill="#7a272b" stroke="#f6d992" strokeWidth="1.5" />
            <rect x="22" y="14" width="28" height="6" rx="2" fill="#591d20" stroke="#f6d992" strokeWidth="1.5" />
            <rect x="33.5" y="14" width="5" height="23" fill="#e5c279" />
            <path d="M36 14C32 9 27 9 27 12.5C27 14 31 14 36 14ZM36 14C40 9 45 9 45 12.5C45 14 41 14 36 14Z" fill="#f6d992" />
          </svg>
        </div>
        <button
          type="button"
          className="hidi-offer-modal__close"
          aria-label="Close offers popup"
          onClick={() => setOpen(false)}
        >
          ×
        </button>
        <div className="hidi-offer-modal__top" id="hidi-offer-popup-title">
          <p className="hidi-offer-modal__eyebrow">LIMITED-TIME OFFERS · ENDS IN</p>
          <div className="hidi-offer-modal__clock" aria-live="off">
            <div className="hidi-offer-modal__unit">
              <span className="hidi-offer-modal__tile">{clock[0]}</span>
              <span className="hidi-offer-modal__unitLabel">HRS</span>
            </div>
            <span className="hidi-offer-modal__colon">:</span>
            <div className="hidi-offer-modal__unit">
              <span className="hidi-offer-modal__tile">{clock[1]}</span>
              <span className="hidi-offer-modal__unitLabel">MIN</span>
            </div>
            <span className="hidi-offer-modal__colon">:</span>
            <div className="hidi-offer-modal__unit">
              <span className="hidi-offer-modal__tile">{clock[2]}</span>
              <span className="hidi-offer-modal__unitLabel">SEC</span>
            </div>
            <span className="hidi-offer-modal__colon">:</span>
            <div className="hidi-offer-modal__unit">
              <span className="hidi-offer-modal__tile">{clock[3]}</span>
              <span className="hidi-offer-modal__unitLabel">MS</span>
            </div>
          </div>
        </div>
        <ul className="hidi-offer-modal__list">
          <li className="hidi-offer-modal__coupon">
            <div className="hidi-offer-modal__cHead">
              <div>
                <div className="hidi-offer-modal__big">15% <small>off</small></div>
                <p className="hidi-offer-modal__sub">All Storefront Styles</p>
              </div>
              <div className="hidi-offer-modal__meta">
                <StampSeal />
                <span className="hidi-offer-modal__badge">Sitewide</span>
              </div>
            </div>
            <ul className="hidi-offer-modal__bullets">
              <li>15% off MRP applied automatically</li>
              <li>Kurta Sets, Co-ords &amp; Anarkalis</li>
            </ul>
          </li>
          <li className="hidi-offer-modal__coupon">
            <div className="hidi-offer-modal__cHead">
              <div>
                <div className="hidi-offer-modal__big">₹250 <small>off</small></div>
                <p className="hidi-offer-modal__sub">Orders Over ₹1,499</p>
              </div>
              <div className="hidi-offer-modal__meta">
                <StampSeal />
                <span className="hidi-offer-modal__badge">First order</span>
              </div>
            </div>
            <ul className="hidi-offer-modal__bullets">
              <li>Use code WELCOME250 at checkout</li>
              <li>Prepaid &amp; COD eligible</li>
            </ul>
          </li>
          <li className="hidi-offer-modal__coupon">
            <div className="hidi-offer-modal__cHead">
              <div>
                <div className="hidi-offer-modal__big">2g · 5g · 10g <small>Silver</small></div>
                <p className="hidi-offer-modal__sub">Orders Over ₹5,000</p>
              </div>
              <div className="hidi-offer-modal__meta">
                <StampSeal />
                <span className="hidi-offer-modal__badge">Auto-included</span>
              </div>
            </div>
            <ul className="hidi-offer-modal__bullets">
              <li>2g on ₹5k+ · 5g on ₹10k+ · 10g on ₹15k+</li>
              <li>999 Pure Silver Coin gift</li>
            </ul>
          </li>
          <li className="hidi-offer-modal__coupon">
            <div className="hidi-offer-modal__cHead">
              <div>
                <div className="hidi-offer-modal__big">Free Ship <small>+ Points</small></div>
                <p className="hidi-offer-modal__sub">Orders Over ₹3,000</p>
              </div>
              <div className="hidi-offer-modal__meta">
                <StampSeal />
                <span className="hidi-offer-modal__badge">Storewide</span>
              </div>
            </div>
            <ul className="hidi-offer-modal__bullets">
              <li>Earn 2 Points per ₹100 (1 Point = ₹1)</li>
              <li>Complimentary shipping above ₹3,000</li>
            </ul>
          </li>
        </ul>
        <div className="hidi-offer-modal__foot">
          <svg className="hidi-offer-modal__waveSvg" viewBox="0 0 360 44" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id="hidiOfferWaveGrad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#591d20" />
                <stop offset="55%" stopColor="#762529" />
                <stop offset="100%" stopColor="#591d20" />
              </linearGradient>
            </defs>
            <path d="M0,10 Q180,38 360,10 L360,44 L0,44 Z" fill="url(#hidiOfferWaveGrad)" />
          </svg>
          <div className="hidi-offer-modal__footBar">
            <button type="button" className="hidi-offer-modal__ok" onClick={() => setOpen(false)}>
              OK
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
