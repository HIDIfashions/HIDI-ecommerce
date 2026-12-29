"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { getWishlistItems, subscribeWishlist } from "@/lib/wishlist";
import iconStyles from "./header-icons.module.css";

export function useWishlistCount() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const sync = () => setCount(getWishlistItems().length);
    sync();
    return subscribeWishlist(sync);
  }, []);

  return count;
}

export function WishlistLink({ className = "" }: { className?: string }) {
  const count = useWishlistCount();

  return (
    <Link
      prefetch={false}
      href="/wishlist"
      className={`${iconStyles.iconLink}${className ? ` ${className}` : ""}`}
      aria-label={count > 0 ? `Wishlist with ${count} item${count === 1 ? "" : "s"}` : "Wishlist"}
      title="Wishlist"
    >
      <Heart className={iconStyles.icon} aria-hidden="true" />
      {count > 0 && <span className={iconStyles.count}>{count}</span>}
    </Link>
  );
}
