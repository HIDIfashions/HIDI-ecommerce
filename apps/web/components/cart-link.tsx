"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ShoppingBag } from "lucide-react";
import { getCartSession } from "@/lib/cart-session";
import { optionalAuthHeaders } from "@/lib/supabase-auth";
import iconStyles from "./header-icons.module.css";

import { BROWSER_API_URL } from "@/lib/browser-api";
const API = BROWSER_API_URL;

export function CartLink() {
  const pathname = usePathname();
  const [count, setCount] = useState(0);
  const fetchedSessionRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    const sessionId = getCartSession();
    const isCheckoutRoute = pathname === "/checkout";
    const shouldRefreshRoute = pathname === "/cart" || pathname.startsWith("/order-confirmed");

    const loadCartCount = (force = false) => {
      if (isCheckoutRoute) return;
      const currentSession = getCartSession();
      if (!force && fetchedSessionRef.current === currentSession) return;
      fetchedSessionRef.current = currentSession;
      optionalAuthHeaders()
        .then((headers) => fetch(`${API}/carts/${currentSession}`, { cache: "no-store", headers }))
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (active && data) setCount(data.itemCount ?? 0);
        })
        .catch(() => undefined);
    };

    if (!isCheckoutRoute) {
      loadCartCount(shouldRefreshRoute || fetchedSessionRef.current !== sessionId);
    }

    const handler = (event: Event) => {
      const detail = (event as CustomEvent<number>).detail;
      if (typeof detail === "number") setCount(detail);
    };
    const onStorage = (event: StorageEvent) => {
      if (!isCheckoutRoute && (event.key === null || event.key === "hidi_cart_session")) loadCartCount(true);
    };

    window.addEventListener("hidi-cart-updated", handler);
    window.addEventListener("storage", onStorage);
    return () => {
      active = false;
      window.removeEventListener("hidi-cart-updated", handler);
      window.removeEventListener("storage", onStorage);
    };
  }, [pathname]);

  return (
    <Link
      href="/cart"
      prefetch={false}
      className={iconStyles.iconLink}
      aria-label={`Bag with ${count} item${count === 1 ? "" : "s"}`}
      title="Bag"
    >
      <ShoppingBag className={iconStyles.icon} aria-hidden="true" />
      {count > 0 && <span className={iconStyles.count}>{count}</span>}
    </Link>
  );
}
