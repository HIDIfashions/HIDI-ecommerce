"use client";

import Link from "next/link";
import Script from "next/script";
import { FormEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { adoptCartSession, getCartSession, newCheckoutToken, startNewCartSession } from "@/lib/cart-session";
import { getAccessToken, getStoredSession } from "@/lib/supabase-auth";
import { useWalletSummary } from "@/components/wallet-balance";
import { CatalogImage } from "@/components/catalog-image";
import { checkoutFingerprint, formatWalletPaise, parsePreparedCheckout, walletAccountId, walletAmountPaise, walletEnabled, WALLET_UPDATED_EVENT, type PreparedCheckout } from "@/lib/wallet-client";
import { qualifyingSilverCoinGift, SILVER_COIN_TIERS, silverCoinProgress, type SilverCoinGift } from "@/lib/silver-coin-gift";
import walletStyles from "./wallet.module.css";
import { sanitizeCheckoutPhone } from "@/lib/checkout-phone";
import { observeCheckoutPin } from "@/lib/checkout-pin";

import { BROWSER_API_URL } from "@/lib/browser-api";
const API = BROWSER_API_URL;

declare global {
  interface Window { Razorpay?: new (options: any) => { open: () => void; close?: () => void; on: (event: string, cb: (payload: any) => void) => void } }
}

function SilverCoinMark({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true" focusable="false">
      <circle cx="20" cy="20" r="17.5" stroke="#85909e" strokeWidth="1.2" />
      <circle cx="20" cy="20" r="14.5" stroke="#85909e" strokeWidth="0.9" strokeDasharray="1.8 1.6" />
      <path d="M20 10.6l1.3 2.7 2.9.4-2.1 2.1.5 2.9-2.6-1.4-2.6 1.4.5-2.9-2.1-2.1 2.9-.4L20 10.6Z" fill="#591d20" fillOpacity="0.85" />
      <text x="20" y="27.2" textAnchor="middle" fill="#461416" fontSize="6.4" fontWeight="700" letterSpacing="0.7" fontFamily="Georgia, serif">999</text>
    </svg>
  );
}

type CheckoutCart = {
  subtotalPaise: number;
  totalPaise?: number;
  shippingPaise?: number;
  silverCoinGift?: SilverCoinGift | null;
  itemCount: number;
  items: Array<{
    id: string;
    quantity: number;
    lineTotalPaise: number;
    product: { slug: string; name: string; image?: string | null };
    variant: { id: string; size: string; color: string };
  }>;
};
type Attempt = { fingerprint: string; token: string; walletPaise: number };

type DeliveryCheck =
  | { status: "idle" }
  | { status: "checking"; pin: string }
  | { status: "serviceable"; pin: string; cod?: boolean; city?: string | null; district?: string | null; stateCode?: string | null }
  | { status: "alternate"; pin: string; cod?: boolean; city?: string | null; district?: string | null; stateCode?: string | null }
  | { status: "unavailable"; pin: string };

function formatShippingPaise(paise: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(paise / 100);
}
function cartSignature(cart: CheckoutCart) {
  return JSON.stringify([cart.subtotalPaise, cart.totalPaise, cart.shippingPaise, cart.items.map((item) => [item.id, item.variant?.id, item.quantity, item.lineTotalPaise])]);
}

export function CheckoutClient() {
  const [guestConfirmed, setGuestConfirmed] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<"RAZORPAY" | "COD">("RAZORPAY");
  const [codEnabled, setCodEnabled] = useState(false);
  const router = useRouter();
  const wallet = useWalletSummary();
  const [cart, setCart] = useState<CheckoutCart | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [signedInEmail, setSignedInEmail] = useState("");
  const [signedInPhone, setSignedInPhone] = useState("");
  const [accountId, setAccountId] = useState<string | null>(null);
  const [useWallet, setUseWallet] = useState(false);
  const [walletInput, setWalletInput] = useState("");
  const [prepared, setPrepared] = useState<PreparedCheckout | null>(null);
  const [reloadCart, setReloadCart] = useState(0);
  const [showAddressDetail, setShowAddressDetail] = useState(false);
  const [deliveryCheck, setDeliveryCheck] = useState<DeliveryCheck>({ status: "idle" });
  const deliveryController = useRef<AbortController | null>(null);
  const attempt = useRef<Attempt | null>(null);
  const lock = useRef(false);
  const lifecycle = useRef({ active: false, revision: 0, userId: null as string | null, cartSignature: "" });
  const request = useRef<AbortController | null>(null);
  const payment = useRef<InstanceType<NonNullable<Window["Razorpay"]>> | null>(null);

  function invalidate(resetChoice: boolean) {
    lifecycle.current.revision += 1;
    request.current?.abort();
    payment.current?.close?.();
    payment.current = null;
    attempt.current = null;
    lock.current = false;
    setBusy(false); setPrepared(null);
    if (resetChoice) { setUseWallet(false); setWalletInput(""); }
  }

  useEffect(() => {
    const stopPin = observeCheckoutPin(checkDeliveryPin, () => {
      deliveryController.current?.abort();
      setPaymentMethod("RAZORPAY");
      setDeliveryCheck({ status: "idle" });
      invalidate(false);
      setError("");
    });
    const controller = new AbortController();
    fetch(`${API}/checkout/payment-options`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => { const value = await response.json(); if (!controller.signal.aborted) setCodEnabled(response.ok && value.cod === true); })
      .catch(() => undefined);
    return () => { controller.abort(); stopPin(); };
  }, []);

  useEffect(() => {
    lifecycle.current.active = true;
    function syncAuth() {
      const nextUserId = walletAccountId();
      if (nextUserId !== lifecycle.current.userId) {
        invalidate(true);
        lifecycle.current.userId = nextUserId;
        setAccountId(nextUserId);
      }
      try {
        const session = getStoredSession();
        setSignedInEmail(session?.user?.email ?? "");
        setSignedInPhone(session?.user?.phone ?? "");
      } catch {
        setSignedInEmail("");
        setSignedInPhone("");
      }
    }
    function onStorage(event: StorageEvent) {
      if (event.key === null || event.key === "hidi_supabase_session") syncAuth();
      if (event.key === null || event.key === "hidi_cart_session") { invalidate(true); setReloadCart((value) => value + 1); }
    }
    const refreshCart = () => { setReloadCart((value) => value + 1); };
    syncAuth();
    window.addEventListener("hidi-auth-updated", syncAuth);
    window.addEventListener("storage", onStorage);
    window.addEventListener("hidi-cart-updated", refreshCart);
    return () => {
      lifecycle.current.active = false;
      lifecycle.current.revision += 1;
      request.current?.abort();
      deliveryController.current?.abort();
      payment.current?.close?.();
      window.removeEventListener("hidi-auth-updated", syncAuth);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("hidi-cart-updated", refreshCart);
    };
  }, []);

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const whatsappCart = query.get("waCart");
    if (!whatsappCart) return;
    if (!adoptCartSession(whatsappCart)) {
      setError("This WhatsApp checkout link is invalid or has expired.");
      return;
    }
    window.history.replaceState({}, "", window.location.pathname);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const sessionId = getCartSession();
    fetch(`${API}/carts/${sessionId}`, { cache: "no-store", signal: controller.signal }).then(async (response) => {
      const data = await response.json();
      if (!response.ok) throw new Error(data?.message ?? "Unable to load bag");
      if (!Array.isArray(data.items) || !Number.isSafeInteger(data.subtotalPaise) || data.subtotalPaise < 0) throw new Error("Your bag is temporarily unavailable.");
      if (data.shippingPaise !== undefined && (!Number.isSafeInteger(data.shippingPaise) || data.shippingPaise < 0 || !Number.isSafeInteger(data.totalPaise) || data.totalPaise !== data.subtotalPaise + data.shippingPaise)) throw new Error("Your shipping total could not be confirmed. Please refresh your bag.");
      if (controller.signal.aborted || getCartSession() !== sessionId) return;
      const signature = cartSignature(data);
      if (lifecycle.current.cartSignature && signature !== lifecycle.current.cartSignature) invalidate(true);
      lifecycle.current.cartSignature = signature;
      setCart(data);
    }).catch((cause) => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Unable to load bag"); });
    return () => controller.abort();
  }, [reloadCart]);

  async function checkDeliveryPin(pinValue: string, form: HTMLFormElement | null) {
    const pin = pinValue.replace(/\D/g, "").slice(0, 6);
    deliveryController.current?.abort();

    if (!/^[1-9][0-9]{5}$/.test(pin)) {
      setDeliveryCheck({ status: "idle" });
      return;
    }

    const controller = new AbortController();
    deliveryController.current = controller;
    setDeliveryCheck({ status: "checking", pin });

    try {
      const response = await fetch(`${API}/checkout/delivery-serviceability?pin=${encodeURIComponent(pin)}`, {
        cache: "no-store",
        signal: controller.signal,
      });
      const payload = await response.json().catch(() => ({}));
      if (controller.signal.aborted || (form && (form.elements.namedItem("postalCode") as HTMLInputElement | null)?.value !== pin)) return;

      if (!response.ok || typeof payload?.serviceable !== "boolean") {
        setDeliveryCheck({ status: "unavailable", pin });
        return;
      }

      const next = {
        pin,
        cod: payload.cod === true,
        city: typeof payload.city === "string" ? payload.city : null,
        district: typeof payload.district === "string" ? payload.district : null,
        stateCode: typeof payload.stateCode === "string" ? payload.stateCode : null,
      };

      if (form) {
        if (next.city) {
          const cityField = form.elements.namedItem("city");
          if (cityField instanceof HTMLInputElement && !cityField.value.trim()) {
            cityField.value = next.city;
          }
        }
        if (next.stateCode && next.stateCode.length > 2) {
          const stateField = form.elements.namedItem("state");
          if (stateField instanceof HTMLInputElement && !stateField.value.trim()) {
            stateField.value = next.stateCode;
          }
        }
      }

      setDeliveryCheck(payload.serviceable
        ? { status: "serviceable", ...next }
        : { status: "alternate", ...next });
    } catch {
      if (!controller.signal.aborted && (!form || (form.elements.namedItem("postalCode") as HTMLInputElement | null)?.value === pin)) setDeliveryCheck({ status: "unavailable", pin });
    }
  }

  function focusCheckoutProblem(message: string) {
    const form = document.querySelector<HTMLFormElement>(".checkout-form");
    if (!form) return;

    const lower = message.toLowerCase();
    const fieldName =
      lower.includes("email") ? "email" :
      lower.includes("mobile") || lower.includes("phone") ? "phone" :
      lower.includes("pin") || lower.includes("delivery address") ? "postalCode" :
      lower.includes("address") ? "line1" :
      null;

    if (!fieldName) return;
    const field = form.elements.namedItem(fieldName);
    if (field instanceof HTMLElement) {
      field.focus();
      field.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current || !cart) return;
    if ((cart.shippingPaise === undefined || cart.totalPaise !== cart.subtotalPaise + cart.shippingPaise)) { setError("Shipping could not be confirmed. Please refresh your bag before paying."); return; }
    const expectedUserId = walletAccountId();
    if (expectedUserId !== lifecycle.current.userId) { invalidate(true); setError("Your sign-in changed. Please reload checkout before paying."); return; }
    const requestedWallet = useWallet && walletEnabled ? walletAmountPaise(walletInput, cart.totalPaise ?? cart.subtotalPaise, cart.totalPaise ?? cart.subtotalPaise) : 0;
    if (requestedWallet === null || (useWallet && !expectedUserId)) { setError("Enter a valid rewards amount and sign in to use your wallet."); return; }
    const expectedCash = (cart.totalPaise ?? cart.subtotalPaise) - requestedWallet;
    lock.current = true; setBusy(true); setError("");
    const data = new FormData(event.currentTarget);
    const details = Object.fromEntries(["email", "phone", "firstName", "lastName", "line1", "line2", "postalCode", "city", "state"].map((key) => [key, String(data.get(key) ?? "")]));
    if (paymentMethod === "COD" && (!codEnabled || !("cod" in deliveryCheck) || !deliveryCheck.cod || deliveryCheck.pin !== details.postalCode)) {
      lock.current = false; setBusy(false); setError("Confirm cash on delivery availability for your PIN code before placing the order."); return;
    }
    const sessionId = getCartSession();
    const fingerprint = checkoutFingerprint({ userId: expectedUserId, sessionId, cartSignature: cartSignature(cart), walletPaise: requestedWallet, details: { ...details, paymentMethod } });
    const retrying = attempt.current?.fingerprint === fingerprint;
    if (paymentMethod !== "COD" && expectedCash > 0 && !window.Razorpay && !retrying) {
      lock.current = false; setBusy(false); setError("Secure payment is still loading. Please try again."); return;
    }
    const controller = new AbortController();
    request.current?.abort(); request.current = controller;
    const revision = lifecycle.current.revision;
    const current = () => lifecycle.current.active && !controller.signal.aborted && lifecycle.current.revision === revision && walletAccountId() === expectedUserId && getCartSession() === sessionId;
    const release = () => { if (current()) { lock.current = false; setBusy(false); } };

    try {
      if (requestedWallet > 0 && expectedUserId) {
        const latest = await wallet.refresh();
        if (!current()) return;
        if (!latest?.enabled) throw new Error("Wallet redemption is currently unavailable. Turn off rewards to continue.");
        // A retry may already own a reservation excluded from availablePaise.
        // The original idempotency key lets the server reuse that exact reservation.
        if (!retrying && requestedWallet > latest.availablePaise) throw new Error(`Your available rewards changed to ${formatWalletPaise(latest.availablePaise)}. Please review the amount before continuing.`);
      }
      const accessToken = expectedUserId ? await getAccessToken() : null;
      if (!current()) return;
      if (expectedUserId && !accessToken) throw new Error("Please sign in again before completing your order.");
      if (!retrying) attempt.current = { fingerprint, token: newCheckoutToken(), walletPaise: requestedWallet };
      const response = await fetch(`${API}/checkout/prepare`, {
        method: "POST", signal: controller.signal,
        headers: { "Content-Type": "application/json", ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) },
        body: JSON.stringify({
          sessionId, checkoutToken: attempt.current!.token, paymentMethod, walletPaise: requestedWallet, expectedTotalPaise: cart.subtotalPaise, expectedPayableTotalPaise: cart.totalPaise ?? cart.subtotalPaise,
          customerEmail: details.email, customerPhone: details.phone,
          shippingAddress: { firstName: details.firstName, lastName: details.lastName, phone: details.phone, line1: details.line1, line2: details.line2, postalCode: details.postalCode, city: details.city, state: details.state, countryCode: "IN" },
        }),
      });
      const payload = await response.json();
      if (!current()) return;
      if (!response.ok) {
        if (response.status === 409) setReloadCart((value) => value + 1);
        if (payload?.message === "This checkout attempt has ended. Please retry payment." || payload?.message === "Checkout identity or wallet amount changed. Start a new checkout attempt.") {
          attempt.current = null;
          setPrepared(null);
        }
        throw new Error(typeof payload?.message === "string" ? payload.message : "Unable to prepare checkout");
      }
      const result = parsePreparedCheckout(payload);
      if (!result.captured && result.totalPaise !== (cart.totalPaise ?? cart.subtotalPaise)) throw new Error("Your shipping or order total changed. Refresh your bag and review the total before paying.");
      setPrepared(result);
      if (result.captured || (result.provider === "COD" && result.confirmed)) {
        window.dispatchEvent(new CustomEvent(WALLET_UPDATED_EVENT));
        window.dispatchEvent(new CustomEvent("hidi-cart-updated"));
        router.push(`/order-confirmed?order=${encodeURIComponent(result.orderNumber)}&status=${encodeURIComponent(result.status)}`);
        return;
      }
      const RazorpayCheckout = window.Razorpay;
      if (!RazorpayCheckout) throw new Error("Your checkout is reserved, but secure payment is still loading. Please retry this checkout; do not start a new order.");
      const rzp = new RazorpayCheckout({
        key: result.razorpayKeyId, amount: result.amountPaise, currency: result.currency,
        name: "HIDI", description: `Order ${result.orderNumber}`, order_id: result.providerOrderId,
        prefill: { name: `${details.firstName} ${details.lastName}`.trim(), email: details.email, contact: details.phone },
        notes: { hidi_order_number: result.orderNumber }, theme: { color: "#591d20" },
        handler: async (paymentResult: any) => {
          if (!current()) return;
          try {
            const verify = await fetch(`${API}/payments/razorpay/verify`, { method: "POST", signal: controller.signal, headers: { "Content-Type": "application/json" }, body: JSON.stringify(paymentResult) });
            const confirmed = await verify.json();
            if (!current()) return;
            if (!verify.ok) throw new Error(confirmed?.message ?? "Payment verification failed");
            window.dispatchEvent(new CustomEvent(WALLET_UPDATED_EVENT));
            router.push(`/order-confirmed?order=${encodeURIComponent(confirmed.orderNumber)}&status=${encodeURIComponent(confirmed.status)}`);
          } catch (cause) {
            if (current()) setError(`${cause instanceof Error ? cause.message : "Payment verification failed"}. If money was debited, do not pay again; HIDI will reconcile the payment automatically.`);
            release();
          }
        },
        modal: { ondismiss: () => { release(); if (current()) window.dispatchEvent(new CustomEvent(WALLET_UPDATED_EVENT)); } },
      });
      payment.current = rzp;
      rzp.on("payment.failed", (failure: any) => {
        if (current()) setError(failure?.error?.description ?? "Payment did not complete. Please retry this checkout.");
        release();
      });
      rzp.open();
    } catch (cause) {
      if (current()) {
        const message = cause instanceof Error ? cause.message : "Unable to start payment";
        setError(message);
        focusCheckoutProblem(message);
      }
      // Preserve the key on ambiguous failure: a server-side reservation may exist.
      release();
    }
  }

  if (!cart) return <div className="checkout-loading-card"><p className="muted">Preparing secure checkout…</p>{error && <p className="form-error" role="alert">{error}</p>}</div>;
  if (cart.items.length === 0) return (
    <div className="empty-state checkout-empty-card">
      <h2>Your HIDI bag is empty.</h2>
      <p>Discover handcrafted kurta sets and festive edits before checking out.</p>
      <div className="checkout-empty-actions">
        <Link href="/collections/all" className="button button-dark">Explore collections</Link>
        <Link href="/cart" className="button button-light">View shopping bag</Link>
      </div>
    </div>
  );
  const gross = cart.totalPaise ?? cart.subtotalPaise;
  const maxWallet = Math.min(wallet.summary?.enabled ? wallet.summary.availablePaise : 0, gross);
  const previewWallet = useWallet ? (walletAmountPaise(walletInput, gross, gross) ?? 0) : 0;
  const applied = prepared?.walletAppliedPaise ?? previewWallet;
  const payable = prepared?.amountPaise ?? Math.max(0, gross - previewWallet);
  const complimentaryShipping = cart.shippingPaise === 0;
  const shippingPaise = prepared?.shippingPaise ?? cart.shippingPaise;
  const shippingLabel = shippingPaise === 0
    ? "Free (Above ₹3,000)"
    : shippingPaise !== undefined ? formatShippingPaise(shippingPaise) : "Confirming shipping…";
  const freeShippingRemaining = cart.subtotalPaise <= 300_000 ? 300_100 - cart.subtotalPaise : 0;
  const silverCoinGift = prepared ? (prepared.silverCoinGift ?? null) : qualifyingSilverCoinGift(cart.subtotalPaise);
  const silverProgress = silverCoinProgress(cart.subtotalPaise);
  const silverPercent = Math.min(100, Math.round((Math.max(0, cart.subtotalPaise) / 1_500_000) * 100));
  const coinMilestones = [...SILVER_COIN_TIERS].reverse();
  const silverGiftCopy = silverCoinGift && silverProgress.nextTier
    ? <>{silverCoinGift.label} included automatically. Add <strong>{formatWalletPaise(silverProgress.remainingPaise)}</strong> more to upgrade to {silverProgress.nextTier.label}.</>
    : silverCoinGift
      ? <>Top tier unlocked — your {silverCoinGift.label} ships automatically at <strong>₹0</strong>.</>
      : silverProgress.nextTier
        ? <>Add <strong>{formatWalletPaise(silverProgress.remainingPaise)}</strong> more to unlock a free {silverProgress.nextTier.label} (<strong>₹5k</strong> → 2g, <strong>₹10k</strong> → 5g, <strong>₹15k</strong> → 10g).</>
        : null;

  return <>
    <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" />

    <details className="checkout-mobile-summary" open={!complimentaryShipping}>
      <summary>
        <span><b>Order summary</b><small>{cart.itemCount} item{cart.itemCount === 1 ? "" : "s"}</small></span>
        <strong>{formatWalletPaise(prepared?.totalPaise ?? gross)}</strong>
      </summary>
      <div className="checkout-mobile-summary-body">
        {cart.items.map((item) => (
          <Link key={item.id} href={`/products/${item.product.slug}`} className="checkout-mobile-summary-item">
            <span className="checkout-mobile-summary-thumb">
              <CatalogImage
                src={item.product.image}
                alt={item.product.name}
                sizes="56px"
                fallbackLabel={`HIDI / ${item.product.name}`}
              />
            </span>
            <span>
              <b>{item.product.name}</b>
              <small>{item.variant.color} · {item.variant.size} · Qty {item.quantity}</small>
            </span>
            <strong>{formatWalletPaise(item.lineTotalPaise)}</strong>
          </Link>
        ))}
        {silverCoinGift && (
          <div key={silverCoinGift.code} className="checkout-mobile-summary-item checkout-silver-gift-card is-compact is-celebrating" aria-label={`Free ${silverCoinGift.label} gift`}>
            <span className="checkout-silver-medallion" aria-hidden="true">
              <SilverCoinMark size={32} />
            </span>
            <span>
              <b>Free {silverCoinGift.label}</b>
              <small>✓ Successfully added · 999 Pure Silver</small>
            </span>
            <strong className="silver-coin-free-pill">FREE · ₹0</strong>
          </div>
        )}
        <div className="checkout-mobile-shipping-row"><span>Shipping</span><strong>{shippingLabel}</strong></div>
        <div className="checkout-shipping-tier-note is-mobile" role="status">
          {freeShippingRemaining === 0
            ? <><span className="checkout-shipping-tier-check" aria-hidden="true">✓</span><span>Free Delivery unlocked (orders above <strong>₹3,000</strong>)!</span></>
            : <span>Free delivery above <strong>₹3,000</strong> · Add <strong>{formatWalletPaise(freeShippingRemaining)}</strong> more for Free Delivery</span>}
        </div>
        {silverCoinGift && <div className="checkout-mobile-shipping-row silver-coin-gift-row"><span>Silver coin gift</span><strong>{silverCoinGift.label} · ₹0</strong></div>}
        <div className="checkout-mobile-total-row"><span>Amount to pay</span><strong>{formatWalletPaise(payable)}</strong></div>
        {!prepared && (silverCoinGift || silverProgress.nextTier) && (
          <div className={`checkout-silver-meter is-mobile ${silverCoinGift ? "is-celebrating" : ""}`}>
            <div className="checkout-silver-meter-head">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/></svg>
              <strong>{silverCoinGift ? `${silverCoinGift.label} Unlocked` : "Free Silver Coin Rewards"}</strong>
              {silverProgress.nextTier && <span className="checkout-silver-next-tag">Next: {silverProgress.nextTier.grams}g</span>}
            </div>
            {silverCoinGift && (
              <div key={silverCoinGift.code} className="silver-coin-celebration" role="status" aria-live="polite">
                <span className="hidi-celebration-sparkles" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /><i /></span>
                <strong>✓ {silverCoinGift.label} successfully added!</strong>
                <span>Free gift included at ₹0</span>
              </div>
            )}
            <div className="silver-coin-tiers" role="list" aria-label="Silver coin gift tiers">
              {coinMilestones.map((tier) => {
                const unlockedTier = cart.subtotalPaise >= tier.minSubtotalPaise;
                const currentTier = silverCoinGift?.code === tier.code;
                return (
                  <div key={tier.code} role="listitem" className={`silver-coin-tier ${unlockedTier ? "is-unlocked" : ""} ${currentTier ? "is-current" : ""}`}>
                    <strong>{unlockedTier ? "✓ " : ""}{tier.grams}g Coin</strong>
                    <span><strong>₹{tier.minSubtotalPaise / 100000 === 5 ? "5,000" : tier.minSubtotalPaise / 100000 === 10 ? "10,000" : "15,000"}+</strong></span>
                  </div>
                );
              })}
            </div>
            <div className="checkout-silver-bar" aria-hidden="true">
              <span style={{ width: `${silverPercent}%` }} />
            </div>
            <p className="silver-coin-notice">{silverGiftCopy}</p>
            {silverProgress.nextTier && <Link href="/collections/new-arrivals" className="checkout-silver-cta">Add more to unlock {silverProgress.nextTier.label} →</Link>}
          </div>
        )}
        <Link href="/cart" className="checkout-edit-bag">Edit bag</Link>
      </div>
    </details>

    <div className="checkout-grid">
      <form id="hidi-checkout-form" className="checkout-form" onSubmit={submit} onChange={() => { if (!lock.current) { invalidate(false); setError(""); } }}>
        <fieldset disabled={busy} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
          <section>
            <div className="checkout-section-heading">
              <span className="checkout-step">01</span>
              <div>
                <h2>Contact</h2>
                <p>{accountId ? "We’ll use these details for your order." : "Checkout as guest — no account required."}</p>
              </div>
            </div>

            <label className="checkout-field">
              <span>Email address</span>
              <input
                key={`${accountId ?? "guest"}:${signedInEmail}`}
                name="email"
                aria-label="Email address"
                placeholder="you@example.com"
                type="email"
                autoComplete="email"
                defaultValue={signedInEmail}
                required
              />
            </label>

            {accountId && signedInPhone ? <>
              <input type="hidden" name="phone" value={signedInPhone} />
              <div className="checkout-verified-phone" aria-label="Verified mobile number" title="Verified mobile number used to sign in">
                <span>
                  <small>Mobile number</small>
                  <strong>{signedInPhone.replace(/^\+91/, "+91 ")}</strong>
                </span>
                <b>Verified</b>
              </div>
            </> : (
              <label className="checkout-field">
                <span>Mobile number</span>
                <input
                  name="phone"
                  aria-label="Mobile number"
                  placeholder="+91"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  pattern="\+?[0-9]{8,15}"
                  title="Enter 8–15 digits, with an optional leading + for the country code"
                  onInput={(event) => { event.currentTarget.value = sanitizeCheckoutPhone(event.currentTarget.value); }}
                  required
                />
                <small>Required for delivery and order updates.</small>
              </label>
            )}
          </section>

          <section>
            <div className="checkout-section-heading">
              <span className="checkout-step">02</span>
              <div>
                <h2>Delivery address</h2>
                <p>Where should we send your HIDI order?</p>
              </div>
            </div>

            <div className="two-col">
              <label className="checkout-field">
                <span>First name</span>
                <input name="firstName" aria-label="First name" autoComplete="shipping given-name" autoCapitalize="words" required />
              </label>
              <label className="checkout-field">
                <span>Last name <small>Optional</small></span>
                <input name="lastName" aria-label="Last name" autoComplete="shipping family-name" autoCapitalize="words" />
              </label>
            </div>

            <label className="checkout-field">
              <span>House / building / street</span>
              <input name="line1" aria-label="House, building and street address" autoComplete="shipping address-line1" autoCapitalize="words" required />
            </label>

            <button
              type="button"
              className="checkout-optional-toggle"
              aria-expanded={showAddressDetail}
              aria-controls="checkout-address-detail"
              onClick={() => setShowAddressDetail((value) => !value)}
            >
              {showAddressDetail ? "Remove apartment / landmark" : "+ Add apartment / landmark"}
              <span>Optional</span>
            </button>

            {showAddressDetail && (
              <label className="checkout-field" id="checkout-address-detail">
                <span>Apartment, floor or landmark <small>Optional</small></span>
                <input name="line2" aria-label="Apartment, floor or landmark" autoComplete="shipping address-line2" autoCapitalize="words" />
              </label>
            )}

            <div className="two-col">
              <label className="checkout-field">
                <span>PIN code</span>
                <input
                  name="postalCode"
                  aria-label="PIN code"
                  aria-describedby="checkout-pin-status"
                  inputMode="numeric"
                  autoComplete="shipping postal-code"
                  maxLength={6}
                  pattern="[1-9][0-9]{5}"
                  title="Enter a 6-digit PIN code"
                  onInput={(event) => {
                    event.currentTarget.value = event.currentTarget.value.replace(/\D/g, "").slice(0, 6);
                    if (deliveryCheck.status !== "idle" && deliveryCheck.pin !== event.currentTarget.value) {
                      deliveryController.current?.abort();
                      setPaymentMethod("RAZORPAY");
                      const form = event.currentTarget.form;
                      if (form && "city" in deliveryCheck && deliveryCheck.city) {
                        const cityField = form.elements.namedItem("city");
                        if (cityField instanceof HTMLInputElement && cityField.value === deliveryCheck.city) cityField.value = "";
                      }
                      if (form && "stateCode" in deliveryCheck && deliveryCheck.stateCode && deliveryCheck.stateCode.length > 2) {
                        const stateField = form.elements.namedItem("state");
                        if (stateField instanceof HTMLInputElement && stateField.value === deliveryCheck.stateCode) stateField.value = "";
                      }
                      setDeliveryCheck({ status: "idle" });
                    }
                  }}
                  required
                />
              </label>
              <label className="checkout-field">
                <span>City</span>
                <input name="city" aria-label="City" autoComplete="shipping address-level2" autoCapitalize="words" required />
              </label>
            </div>

            <div
              id="checkout-pin-status"
              className={`checkout-delivery-status checkout-delivery-${deliveryCheck.status}`}
              aria-live="polite"
            >
              {deliveryCheck.status === "checking" && <span>Checking delivery availability…</span>}
              {deliveryCheck.status === "serviceable" && (
                <span><strong>Delivery available</strong>{deliveryCheck.city ? ` to ${deliveryCheck.city}` : ""}. Prepaid delivery is supported for this PIN code.</span>
              )}
              {deliveryCheck.status === "alternate" && (
                <span><strong>We’ll confirm the best carrier for this PIN.</strong>{deliveryCheck.city ? ` ${deliveryCheck.city} is recognised` : ""}; you can continue checkout.</span>
              )}
              {deliveryCheck.status === "unavailable" && (
                <span>Live delivery check is temporarily unavailable. You can continue checkout; HIDI will verify delivery before dispatch.</span>
              )}
            </div>

            <div className="two-col">
              <label className="checkout-field">
                <span>State</span>
                <input name="state" aria-label="State" autoComplete="shipping address-level1" autoCapitalize="words" required />
              </label>
              <label className="checkout-field">
                <span>Country</span>
                <input aria-label="Country" autoComplete="shipping country-name" value="India" disabled readOnly />
              </label>
            </div>
          </section>

          <section>
            <div className="checkout-section-heading">
              <span className="checkout-step">03</span>
              <div>
                <h2>Payment</h2>
                <p>Choose how you’d like to pay.</p>
              </div>
            </div>
            {!accountId && !guestConfirmed && <div className="checkout-signin-card">
              <h3>Use your HIDI Rewards</h3>
              <p>Sign in to redeem your rewards.</p>
              <Link href="/account?returnTo=%2Fcheckout" className="button button-dark checkout-signin-button">Sign In</Link>
              <button type="button" className="checkout-guest-link" onClick={() => { setGuestConfirmed(true); document.querySelector<HTMLButtonElement>(".checkout-pay-button")?.focus({ preventScroll: true }); }}>Continue as Guest</button>
            </div>}
            {!accountId && guestConfirmed && <p className="checkout-guest-status" role="status">Continuing as guest. <Link href="/account?returnTo=%2Fcheckout">Sign in for HIDI rewards</Link></p>}
            <div className="checkout-payment-methods" role="group" aria-label="Payment method">
              <label className="checkout-method-card"><input type="radio" name="paymentMethod" value="RAZORPAY" checked={paymentMethod === "RAZORPAY"} onChange={() => { invalidate(true); setPaymentMethod("RAZORPAY"); }} /><span><span className="checkout-method-title"><strong>Pay online</strong><b className="checkout-method-pill">Instant · Zero fee</b></span><small>UPI (GPay, PhonePe), Credit/Debit cards, Net banking &amp; Wallets</small></span></label>
              <label className="checkout-method-card"><input type="radio" name="paymentMethod" value="COD" checked={paymentMethod === "COD"} disabled={!codEnabled || !("cod" in deliveryCheck) || !deliveryCheck.cod} onChange={() => { invalidate(true); setPaymentMethod("COD"); }} /><span><span className="checkout-method-title"><strong>Cash on delivery</strong><b className="checkout-method-pill">Doorstep</b></span><small>{!codEnabled ? "Temporarily unavailable" : "cod" in deliveryCheck ? deliveryCheck.cod ? "Pay the full amount when your order arrives" : "Unavailable for this PIN code" : "Enter your PIN code to check availability"}</small></span></label>
            </div>
            {walletEnabled && accountId && paymentMethod === "RAZORPAY" && <div className={walletStyles.checkoutWallet}>
              {wallet.loading && !wallet.summary ? <p role="status">Loading your rewards…</p>
                : wallet.error ? <div><p className={walletStyles.warning} role="alert">{wallet.error}</p><button className={walletStyles.textButton} type="button" onClick={() => { void wallet.refresh().catch(() => undefined); }}>Try loading rewards again</button></div>
                : wallet.unavailable ? <p className={walletStyles.note}>Wallet redemption is temporarily unavailable. You can pay securely without rewards.</p>
                : wallet.summary ? <>
                  <label className={walletStyles.toggle}><input type="checkbox" checked={useWallet} disabled={busy || wallet.loading || (maxWallet <= 0 && !useWallet)} onChange={(event) => { setUseWallet(event.target.checked); setWalletInput(event.target.checked ? (maxWallet / 100).toFixed(2) : ""); }} />Use HIDI rewards</label>
                  <p className={walletStyles.note}>{formatWalletPaise(wallet.summary.availablePaise)} available · {formatWalletPaise(wallet.summary.pendingPaise)} pending</p>
                  {useWallet && <label className={walletStyles.amount}>Rewards to use (₹)<input type="number" inputMode="decimal" min="0.01" step="0.01" max={Math.min(gross, Math.max(maxWallet, attempt.current?.walletPaise ?? 0)) / 100} value={walletInput} required aria-describedby="wallet-checkout-note" onChange={(event) => setWalletInput(event.target.value)} /><span id="wallet-checkout-note" className={walletStyles.note}>Use any amount up to your available rewards and order total. Your balance is checked again before payment.</span></label>}
                </> : null}
              {useWallet && (wallet.error || wallet.unavailable) && <button className={walletStyles.textButton} type="button" onClick={() => { invalidate(false); setUseWallet(false); setWalletInput(""); setError(""); }}>Continue without rewards</button>}
            </div>}
            {paymentMethod === "COD" ? <div className="payment-placeholder checkout-payment-trust"><div><strong>Pay on delivery</strong><span>{formatWalletPaise(payable)} due when your order arrives. No online payment required.</span></div><p>Sign in before ordering to earn eligible rewards after delivery. Rewards redemption is available with online payment.</p></div> : payable > 0 ? (
              <div className="payment-placeholder checkout-payment-trust">
                <div>
                  <strong>Secure payments powered by Razorpay</strong>
                  <span>UPI · Cards · Net banking · Wallets</span>
                </div>
                <ul>
                  <li>Payment details are handled by Razorpay.</li>
                  <li>Your selected stock is reserved while payment is prepared.</li>
                </ul>
              </div>
            ) : (
              <div className="payment-placeholder checkout-payment-trust">
                <div>
                  <strong>Pay with HIDI rewards</strong>
                  <span>No cash payment needed if the final amount is fully covered.</span>
                </div>
              </div>
            )}
            {paymentMethod !== "COD" && <details className="checkout-reservation-details"><summary>About your checkout reservation</summary><p className="fine-print left">{walletEnabled && useWallet ? "Stock and selected rewards are" : "Stock is"} reserved for 15 minutes when checkout is prepared. Closing payment does not immediately release a reservation; retry the same checkout or wait for it to expire.</p></details>}
          </section>
        </fieldset>
        {error && <p className="form-error" role="alert">{error}</p>}
        {error === "This bag belongs to another account" && <div><p className={walletStyles.note}>Sign in to the account that owns this bag, or start a new bag. The original bag will not be deleted.</p><button className={walletStyles.textButton} type="button" onClick={() => { invalidate(true); startNewCartSession(); router.push("/collections/new-arrivals"); }}>Start a new bag</button></div>}
      </form>
      <aside className="checkout-summary">
        <div className="checkout-summary-head">
          <p>Order summary</p>
          <Link href="/cart" className="checkout-edit-bag">Edit bag</Link>
        </div>
        <strong>{formatWalletPaise(prepared?.totalPaise ?? gross)}</strong>
        <span>{cart.itemCount} item(s)</span>

        <div className="checkout-summary-items">
          {cart.items.map((item) => (
            <Link key={item.id} href={`/products/${item.product.slug}`} className="checkout-summary-item">
              <span className="checkout-summary-thumb">
                <CatalogImage
                  src={item.product.image}
                  alt={item.product.name}
                  sizes="72px"
                  fallbackLabel={`HIDI / ${item.product.name}`}
                />
              </span>
              <span className="checkout-summary-copy">
                <b>{item.product.name}</b>
                <small>{item.variant.color} · Size {item.variant.size}</small>
                <small>Qty {item.quantity} · {formatWalletPaise(item.lineTotalPaise)}</small>
              </span>
            </Link>
          ))}
          {silverCoinGift && (
            <div key={silverCoinGift.code} className="checkout-summary-item checkout-silver-gift-card is-celebrating" aria-label={`Free ${silverCoinGift.label} gift`}>
              <span className="checkout-silver-medallion" aria-hidden="true">
                <SilverCoinMark size={36} />
              </span>
              <span className="checkout-summary-copy">
                <b>Free {silverCoinGift.label}</b>
                <small>✓ Successfully added · 999 Pure Silver</small>
                <small className="silver-coin-free-pill">FREE · ₹0</small>
              </span>
            </div>
          )}
        </div>

        <div className={walletStyles.summaryRows} aria-live="polite"><div><span>Subtotal</span><strong>{formatWalletPaise(prepared?.subtotalPaise ?? cart.subtotalPaise)}</strong></div><div><span>Shipping</span><strong>{shippingLabel}</strong></div>{silverCoinGift && <div className="silver-coin-gift-row"><span>Silver coin gift</span><strong>{silverCoinGift.label} · ₹0</strong></div>}{walletEnabled && <div><span>HIDI rewards{prepared ? " applied" : " selected"}</span><strong>−{formatWalletPaise(applied)}</strong></div>}<div className={walletStyles.payable}><span>Amount to pay</span><strong>{formatWalletPaise(payable)}</strong></div></div>
        <div className="checkout-shipping-tier-note" role="status">
          {freeShippingRemaining === 0
            ? <><span className="checkout-shipping-tier-check" aria-hidden="true">✓</span><span>Free Delivery unlocked (orders above <strong>₹3,000</strong>)!</span></>
            : <span>Free delivery above <strong>₹3,000</strong> · Add <strong>{formatWalletPaise(freeShippingRemaining)}</strong> more for Free Delivery</span>}
        </div>
        {!prepared && (silverCoinGift || silverProgress.nextTier) && (
          <div className={`checkout-silver-meter ${silverCoinGift ? "is-celebrating" : ""}`}>
            <div className="checkout-silver-meter-head">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/></svg>
              <strong>{silverCoinGift ? `${silverCoinGift.label} Unlocked` : "Free Silver Coin Rewards"}</strong>
              {silverProgress.nextTier && <span className="checkout-silver-next-tag">Next: {silverProgress.nextTier.grams}g</span>}
            </div>
            {silverCoinGift && (
              <div key={silverCoinGift.code} className="silver-coin-celebration" role="status" aria-live="polite">
                <span className="hidi-celebration-sparkles" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /><i /></span>
                <strong>✓ {silverCoinGift.label} successfully added!</strong>
                <span>Free gift included at ₹0</span>
              </div>
            )}
            <div className="silver-coin-tiers" role="list" aria-label="Silver coin gift tiers">
              {coinMilestones.map((tier) => {
                const unlockedTier = cart.subtotalPaise >= tier.minSubtotalPaise;
                const currentTier = silverCoinGift?.code === tier.code;
                return (
                  <div key={tier.code} role="listitem" className={`silver-coin-tier ${unlockedTier ? "is-unlocked" : ""} ${currentTier ? "is-current" : ""}`}>
                    <strong>{unlockedTier ? "✓ " : ""}{tier.grams}g Coin</strong>
                    <span><strong>₹{tier.minSubtotalPaise / 100000 === 5 ? "5,000" : tier.minSubtotalPaise / 100000 === 10 ? "10,000" : "15,000"}+</strong></span>
                  </div>
                );
              })}
            </div>
            <div className="checkout-silver-bar" aria-hidden="true">
              <span style={{ width: `${silverPercent}%` }} />
            </div>
            <p className="silver-coin-notice">{silverGiftCopy}</p>
            {silverProgress.nextTier && <Link href="/collections/new-arrivals" className="checkout-silver-cta">Add {formatWalletPaise(silverProgress.remainingPaise)} more for {silverProgress.nextTier.label} →</Link>}
          </div>
        )}
        {useWallet && !prepared && <p className={walletStyles.note}>Rewards are applied only after server confirmation.</p>}
        {!!prepared?.walletAppliedPaise && prepared.provider === "RAZORPAY" && <p className={walletStyles.note}>{formatWalletPaise(prepared.walletAppliedPaise)} is reserved for this checkout while the remaining payment is completed.</p>}
        <div className="checkout-payment-action">
          <span className="checkout-action-label">Total to pay</span>
          <strong className="checkout-action-total">{formatWalletPaise(payable)}</strong>
          <button className="button checkout-pay-button" form="hidi-checkout-form" type="submit" disabled={busy || (useWallet && (wallet.loading || !wallet.summary?.enabled || !!wallet.error))}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
            <span>{busy ? "Preparing your order…" : paymentMethod === "COD" ? "Place cash on delivery order" : payable === 0 ? "Place order with rewards" : "Pay securely"}</span>
            <strong className="checkout-mobile-pay-amount">{formatWalletPaise(payable)}</strong>
          </button>
          <p className="checkout-action-note"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg> Free insured shipping · Easy 7-day exchanges</p>
        </div>
      </aside>
    </div>
  </>;
}
