import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { CheckoutClient } from "@/components/checkout-client";

export const metadata: Metadata = {
  title: "Secure Checkout",
  robots: { index: false, follow: false },
};
export default function CheckoutPage() {
  return (
    <div className="container checkout-page">
      <a href="/cart" className="checkout-back-link">← Back to bag</a>
      <header className="collection-header compact checkout-hero-header">
        <div className="checkout-hero-top">
          <div>
            <p className="eyebrow">SECURE CHECKOUT</p>
            <h1>Almost yours.</h1>
          </div>
          <span className="checkout-ssl-pill">
            <ShieldCheck size={15} aria-hidden="true" />
            <span>Encrypted checkout</span>
          </span>
        </div>
        <ol className="checkout-progress-steps" aria-label="Checkout steps">
          <li className="is-active"><span>01</span> Contact</li>
          <li className="is-active"><span>02</span> Delivery</li>
          <li className="is-active"><span>03</span> Payment</li>
        </ol>
      </header>
      <CheckoutClient />
    </div>
  );
}
