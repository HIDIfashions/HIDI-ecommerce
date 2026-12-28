const WISHLIST_KEY = "hidi_wishlist";
export const WISHLIST_EVENT = "hidi-wishlist-updated";

export type WishlistItem = {
  slug: string;
  variantId?: string;
  size?: string;
  color?: string;
};

function normalizeWishlistItem(value: unknown): WishlistItem | null {
  if (typeof value === "string") return { slug: value };
  if (!value || typeof value !== "object") return null;

  const item = value as Record<string, unknown>;
  if (typeof item.slug !== "string" || !item.slug) return null;

  return {
    slug: item.slug,
    variantId: typeof item.variantId === "string" ? item.variantId : undefined,
    size: typeof item.size === "string" ? item.size : undefined,
    color: typeof item.color === "string" ? item.color : undefined,
  };
}

let cachedRaw: string | null | undefined;
let cachedItems: WishlistItem[] = [];
const subscribers = new Set<() => void>();
let listening = false;

function notifySubscribers() {
  for (const listener of subscribers) listener();
}

function startListening() {
  if (listening || typeof window === "undefined") return;
  listening = true;
  const onUpdate = () => notifySubscribers();
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === WISHLIST_KEY) {
      cachedRaw = undefined;
      notifySubscribers();
    }
  };
  window.addEventListener(WISHLIST_EVENT, onUpdate);
  window.addEventListener("storage", onStorage);
}

export function subscribeWishlist(listener: () => void): () => void {
  subscribers.add(listener);
  startListening();
  return () => {
    subscribers.delete(listener);
  };
}

export function getWishlistItems(): WishlistItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(WISHLIST_KEY);
    if (raw === cachedRaw) return cachedItems;
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) {
      cachedRaw = raw;
      cachedItems = [];
      return cachedItems;
    }

    const bySlug = new Map<string, WishlistItem>();
    for (const value of parsed) {
      const item = normalizeWishlistItem(value);
      if (item) bySlug.set(item.slug, item);
    }
    cachedRaw = raw;
    cachedItems = Array.from(bySlug.values());
    return cachedItems;
  } catch {
    return [];
  }
}

export function getWishlistSlugs(): string[] {
  return getWishlistItems().map((item) => item.slug);
}

export function setWishlistItems(items: WishlistItem[]) {
  if (typeof window === "undefined") return;
  const bySlug = new Map<string, WishlistItem>();
  for (const item of items) bySlug.set(item.slug, item);
  const unique = Array.from(bySlug.values());
  const raw = JSON.stringify(unique);
  window.localStorage.setItem(WISHLIST_KEY, raw);
  cachedRaw = raw;
  cachedItems = unique;
  window.dispatchEvent(new CustomEvent(WISHLIST_EVENT, { detail: unique }));
}

export function setWishlistSlugs(slugs: string[]) {
  const current = new Map(getWishlistItems().map((item) => [item.slug, item]));
  setWishlistItems(slugs.map((slug) => current.get(slug) ?? { slug }));
}

export function saveWishlistItem(item: WishlistItem) {
  const current = getWishlistItems().filter((saved) => saved.slug !== item.slug);
  setWishlistItems([...current, item]);
  return true;
}

export function removeWishlistSlug(slug: string) {
  setWishlistItems(getWishlistItems().filter((item) => item.slug !== slug));
  return false;
}

export function toggleWishlistSlug(slug: string) {
  const current = getWishlistItems();
  const exists = current.some((item) => item.slug === slug);
  if (exists) return removeWishlistSlug(slug);
  return saveWishlistItem({ slug });
}
