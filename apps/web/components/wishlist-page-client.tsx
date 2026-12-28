"use client";

import { useEffect, useMemo, useState } from "react";
import type { ApiProduct } from "@/lib/api";
import { BROWSER_API_URL } from "@/lib/browser-api";
import { getWishlistItems, type WishlistItem, WISHLIST_EVENT } from "@/lib/wishlist";
import { ProductCard } from "./product-card";
import styles from "./wishlist-page.module.css";

function normalizeSlug(slug: string) {
  const trimmed = slug.trim();
  try {
    return decodeURIComponent(trimmed);
  } catch {
    return trimmed;
  }
}

/** Reuse the same card; the previous extra select/Add button would duplicate controls. */
export function WishlistPageClient({ products }: { products: ApiProduct[] }) {
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [catalog, setCatalog] = useState<ApiProduct[]>(products);
  const [ready, setReady] = useState(false);
  const [resolving, setResolving] = useState(false);

  useEffect(() => {
    setCatalog(products);
  }, [products]);

  useEffect(() => {
    const sync = () => {
      setItems(getWishlistItems());
      setReady(true);
    };
    const storage = (event: StorageEvent) => {
      if (event.key === null || event.key === "hidi_wishlist") sync();
    };
    sync();
    window.addEventListener(WISHLIST_EVENT, sync);
    window.addEventListener("storage", storage);
    window.addEventListener("focus", sync);
    window.addEventListener("pageshow", sync);
    return () => {
      window.removeEventListener(WISHLIST_EVENT, sync);
      window.removeEventListener("storage", storage);
      window.removeEventListener("focus", sync);
      window.removeEventListener("pageshow", sync);
    };
  }, []);

  const catalogBySlug = useMemo(() => {
    const map = new Map<string, ApiProduct>();
    for (const product of catalog) {
      map.set(product.slug, product);
      map.set(normalizeSlug(product.slug), product);
      map.set(normalizeSlug(product.slug).toLowerCase(), product);
    }
    return map;
  }, [catalog]);

  useEffect(() => {
    if (!ready || !items.length) return;
    const missing = items.filter((item) => {
      const norm = normalizeSlug(item.slug);
      return !catalogBySlug.has(item.slug) && !catalogBySlug.has(norm) && !catalogBySlug.has(norm.toLowerCase());
    });
    if (!missing.length) return;

    let cancelled = false;
    setResolving(true);
    void (async () => {
      try {
        const listRes = await fetch(`${BROWSER_API_URL}/products`, { cache: "no-store" });
        const nextProducts: ApiProduct[] = listRes.ok ? await listRes.json().catch(() => []) : [];
        const merged = [...catalog];
        const seen = new Set(merged.map((p) => p.slug));
        if (Array.isArray(nextProducts)) {
          for (const product of nextProducts) {
            if (product?.slug && !seen.has(product.slug)) {
              seen.add(product.slug);
              merged.push(product);
            }
          }
        }
        const stillMissing = missing.filter((item) => !seen.has(item.slug) && !seen.has(normalizeSlug(item.slug)));
        if (stillMissing.length) {
          const singleResults = await Promise.all(
            stillMissing.slice(0, 12).map(async (item) => {
              const res = await fetch(`${BROWSER_API_URL}/products/${encodeURIComponent(normalizeSlug(item.slug))}`, { cache: "no-store" });
              return res.ok ? ((await res.json().catch(() => null)) as ApiProduct | null) : null;
            }),
          );
          for (const product of singleResults) {
            if (product?.slug && !seen.has(product.slug)) {
              seen.add(product.slug);
              merged.push(product);
            }
          }
        }
        if (!cancelled) setCatalog(merged);
      } catch {
        // Keep current catalog if fallback fetch fails.
      } finally {
        if (!cancelled) setResolving(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [ready, items, catalogBySlug, catalog]);

  if (!ready || resolving) return <p role="status">Loading your saved pieces…</p>;

  const seenProducts = new Set<string>();
  const resolvedEntries: Array<{ product: ApiProduct; item: WishlistItem }> = [];
  for (const item of items) {
    const norm = normalizeSlug(item.slug);
    const product =
      catalogBySlug.get(item.slug) ??
      catalogBySlug.get(norm) ??
      catalogBySlug.get(norm.toLowerCase());
    if (product && !seenProducts.has(product.id)) {
      seenProducts.add(product.id);
      resolvedEntries.push({ product, item });
    }
  }

  if (!resolvedEntries.length) {
    return (
      <div className="catalog-empty">
        <h2>{items.length ? "Your saved pieces are not currently listed." : "Your wishlist is empty."}</h2>
        <p>{items.length ? "Your wishlist is still saved in this browser. Browse the collection for more styles."
          : "Tap a heart beneath any product to keep it here."}</p>
      </div>
    );
  }

  return (
    <div className={styles.grid}>
      {resolvedEntries.map(({ product, item }) => (
        <ProductCard key={product.id} product={product} initialVariantId={item.variantId} />
      ))}
    </div>
  );
}
