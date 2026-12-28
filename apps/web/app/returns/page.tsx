import type { Metadata } from "next";
import Link from "next/link";
import { SHIPPING_COPY, RETURN_COPY, EXCHANGE_COPY } from "@/lib/shopping-guidance";
import styles from "@/components/policy-page.module.css";
export const metadata: Metadata = { title: "Exchange Policy", description: "HIDI 7-day exchange policy for size and colour exchanges. Only exchanges are allowed; returns and refunds are not accepted.", alternates: { canonical: "/returns" } };
const questions = [
  { q: "How do I start an exchange request?", a: "Open your order using the details linked to it, choose the affected item and request an exchange for a different size or colour within 7 days of delivery. Order status and replacement stock availability determine which exchanges are offered." },
  { q: "What is the exchange window?", a: RETURN_COPY },
  { q: "Can I exchange for a different size or colour?", a: EXCHANGE_COPY },
  { q: "Are returns or refunds accepted?", a: "No. Under HIDI’s 7-day exchange policy, only exchanges (for a different size or colour within 7 days of delivery) are allowed. Returns and refunds are not accepted." },
  { q: "What condition should my item be in?", a: "Keep the item unused, unworn and unwashed, with its original tags and packaging. The item is inspected before the exchange is approved." },
  { q: "What happens with a wrong, damaged or missing item?", a: "Keep the packaging, order number and clear photos of the received items, and reach out through Contact & Help for replacement assistance." },
  { q: "What are the pickup charges for exchanges?", a: "Exchange pickups are free of charge within the 7-day exchange window and arranged based on your availability, subject to replacement stock availability." },
  { q: "Can I exchange a promotional item?", a: "Promotional items have their own exchange eligibility conditions. Only exchanges are allowed; returns and refunds are not accepted." },
];
export default function ReturnsPage() { return <div className={styles.page}>
  <div className={styles.breadcrumbs}><a href="/">Home</a> / Exchanges</div>
  <header className={styles.header}><p className={styles.eyebrow}>HIDI AFTERCARE</p><h1>7-Day Exchange Policy</h1><p>Only exchanges are allowed within 7 days of delivery. Returns or refunds are not accepted.</p></header>
  <section className={styles.notice}><strong>7-Day Exchange Policy:</strong> {RETURN_COPY}<p>Customers can exchange products for a different size or colour free of charge, subject to replacement stock availability. HIDI arranges pickup based on your availability. Only exchanges are allowed and returns or refunds are not accepted.</p><Link href="/account/orders">Open my orders →</Link></section>
  <section id="shipping-returns-exchange" className={styles.notice}><strong>Terms &amp; Conditions — Shipping &amp; Exchange Policy</strong><p>{SHIPPING_COPY}</p><p>{EXCHANGE_COPY}</p><Link href="/shipping">Shipping and delivery details →</Link></section>
  <div className={styles.list}>{questions.map(({q,a}) => <details className={styles.item} key={q}><summary><span>{q}</span><span className={styles.plus} aria-hidden="true" /></summary><div className={styles.answer}><p>{a}</p></div></details>)}</div>
  <p className={styles.footerNote}><Link href="/contact">Order help</Link> · <Link href="/offers">Offer conditions</Link> · <Link href="/shipping">Delivery guidance</Link></p>
</div>; }
