"use client";

import { usePathname } from "next/navigation";
import { configuredWhatsAppNumber } from "@/lib/product-sharing";

const FALLBACK_WHATSAPP_NUMBER = "917093709353";

export function WhatsAppFloat() {
  const pathname = usePathname();
  if (pathname.startsWith("/admin") || pathname.startsWith("/checkout")) {
    return null;
  }
  const phone = configuredWhatsAppNumber() ?? FALLBACK_WHATSAPP_NUMBER;
  const href = `https://wa.me/${phone}?text=${encodeURIComponent("Hi HIDI, I would like help choosing a style.")}`;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with HIDI on WhatsApp"
      title="Chat with us on WhatsApp"
      className="hidi-wa-float"
      data-hidi-whatsapp-float="true"
    >
      <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
        <path
          fill="#ffffff"
          fillRule="evenodd"
          clipRule="evenodd"
          d="M16 3C8.82 3 3 8.82 3 16c0 2.49.7 4.82 1.92 6.8L3.4 28.6l5.95-1.56A12.93 12.93 0 0 0 16 29c7.18 0 13-5.82 13-13S23.18 3 16 3Zm7.52 18.42c-.31.88-1.82 1.69-2.51 1.79-.67.1-1.52.14-2.45-.15-.57-.18-1.3-.42-2.23-.82-3.92-1.7-6.48-5.66-6.68-5.92-.2-.26-1.6-2.13-1.6-4.06 0-1.93 1.01-2.88 1.37-3.27.36-.39.79-.49 1.05-.49.26 0 .53 0 .76.01.24.01.57-.09.89.68.33.79 1.12 2.74 1.22 2.94.1.2.17.43.03.69-.14.26-.2.43-.4.66-.2.23-.42.51-.6.69-.2.2-.41.42-.18.82.23.4 1.04 1.72 2.23 2.78 1.53 1.36 2.82 1.79 3.22 1.99.4.2.63.17.86-.1.23-.26 1.01-1.18 1.28-1.58.27-.4.54-.33.9-.2.36.13 2.31 1.09 2.71 1.29.4.2.66.3.76.46.1.17.1.95-.21 1.83Z"
        />
      </svg>
    </a>
  );
}
