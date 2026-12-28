import { AccountAftercareClient } from "@/components/account/account-aftercare-client";
import styles from "./returns.module.css";

export const dynamic = "force-dynamic";

export default function AccountReturnsPage() {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <p className="eyebrow">HIDI AFTERCARE</p>
        <h1>7-day exchanges — clearly tracked.</h1>
        <p>Exchange sizes or colours within 7 days of delivery. Only exchanges are allowed; returns and refunds are not accepted.</p>
      </header>

      <AccountAftercareClient />
    </main>
  );
}
