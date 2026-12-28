"use client";

import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { AUTH_PROMPT_EVENT, type AuthPromptRequest } from "@/lib/auth-prompt";
import { trapFocus } from "@/lib/focus-management";
import {
  authChannelLabel,
  authConfigured,
  loadAuthConfig,
  maskedPhone,
  sendPhoneOtp,
  verifyPhoneOtp,
} from "@/lib/supabase-auth";
import styles from "./login-prompt-modal.module.css";

function localPhoneDigits(value: string) {
  const digits = value.replace(/\D/g, "");
  const local = digits.startsWith("91") && digits.length > 10 ? digits.slice(2) : digits;
  return local.slice(0, 10);
}

export function LoginPromptModal() {
  const [request, setRequest] = useState<AuthPromptRequest | null>(null);
  const [channelLabel, setChannelLabel] = useState(authChannelLabel);
  const [otpConfigured, setOtpConfigured] = useState(authConfigured);
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [retryAt, setRetryAt] = useState(0);
  const [now, setNow] = useState(0);
  const dialogRef = useRef<HTMLElement>(null);
  const requestRef = useRef<AuthPromptRequest | null>(null);
  requestRef.current = request;

  useEffect(() => {
    const onPrompt = (event: Event) => {
      const detail = (event as CustomEvent<AuthPromptRequest>).detail;
      if (!detail || typeof detail.resolve !== "function") return;
      if (requestRef.current && requestRef.current !== detail) {
        requestRef.current.resolve(false);
      }
      setStep("phone");
      setOtp("");
      setError("");
      setMessage("");
      setRequest(detail);
      void loadAuthConfig()
        .then(() => {
          setChannelLabel(authChannelLabel());
          setOtpConfigured(authConfigured());
        })
        .catch(() => {
          setOtpConfigured(authConfigured());
        });
    };
    window.addEventListener(AUTH_PROMPT_EVENT, onPrompt);
    return () => window.removeEventListener(AUTH_PROMPT_EVENT, onPrompt);
  }, []);

  useEffect(() => {
    if (!retryAt) return;
    setNow(Date.now());
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= retryAt) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [retryAt]);

  useEffect(() => {
    if (!request) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) {
        event.preventDefault();
        close(false);
        return;
      }
      trapFocus(event, dialogRef.current);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [request, busy]);

  function close(authenticated: boolean) {
    const current = requestRef.current;
    setRequest(null);
    setBusy(false);
    setError("");
    setMessage("");
    current?.resolve(authenticated);
  }

  async function requestOtp(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (busy) return;
    const entered = phone.trim();
    if (!entered) {
      setError("Enter your 10-digit mobile number.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const normalized = await sendPhoneOtp(entered);
      const label = authChannelLabel();
      setChannelLabel(label);
      setPhone(localPhoneDigits(normalized));
      setOtp("");
      setStep("otp");
      setRetryAt(Date.now() + 60_000);
      setNow(Date.now());
      setMessage(`We sent a 6-digit HIDI sign-in code by ${label} to ${maskedPhone(normalized)}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to send the verification code.");
    } finally {
      setBusy(false);
    }
  }

  async function verifyOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await verifyPhoneOtp(phone, otp);
      close(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "That code is invalid or has expired.");
      setBusy(false);
    }
  }

  if (!request) return null;
  const resendSeconds = Math.max(0, Math.ceil((retryAt - now) / 1000));
  const heading = request.reason === "wishlist"
    ? "Sign in to save to your Wishlist"
    : "Sign in to continue to Buy Now";
  const description = request.reason === "wishlist"
    ? `${request.productName ? `${request.productName} will be saved as soon as you sign in.` : "Sign in to save pieces to your wishlist and keep them handy."}`
    : `${request.productName ? `Sign in quickly to continue ordering ${request.productName}.` : "Sign in quickly with your mobile number before checkout."}`;

  return (
    <div
      className={styles.backdrop}
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) close(false);
      }}
    >
      <section
        ref={dialogRef}
        className={styles.dialog}
        data-hidi-login-modal="true"
        role="dialog"
        aria-modal="true"
        aria-labelledby="hidi-login-prompt-title"
      >
        <button
          type="button"
          className={styles.close}
          aria-label="Close sign-in dialog"
          disabled={busy}
          onClick={() => close(false)}
        >
          <X size={18} aria-hidden="true" />
        </button>

        <p className={styles.eyebrow}>MY HIDI SIGN IN</p>
        <h2 id="hidi-login-prompt-title" className={styles.title}>{heading}</h2>
        <p className={styles.subtitle}>{description}</p>

        {otpConfigured ? (
          step === "phone" ? (
            <form onSubmit={requestOtp} className={styles.form}>
              <label className={styles.label}>
                Mobile number (10 digits)
                <input
                  className={styles.input}
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  placeholder="9876543210"
                  value={phone}
                  onChange={(event) => setPhone(localPhoneDigits(event.target.value))}
                  autoFocus
                  required
                />
              </label>
              {error && <p className={styles.error} role="alert">{error}</p>}
              {message && <p className={styles.status} role="status">{message}</p>}
              <button type="submit" className={styles.primaryButton} disabled={busy}>
                {busy ? "Sending code…" : `Send ${channelLabel} OTP`}
              </button>
              <div className={styles.actionsRow}>
                <Link href="/account" className={styles.accountLink} onClick={() => close(false)}>
                  Go to login page →
                </Link>
                <button type="button" className={styles.secondaryButton} disabled={busy} onClick={() => close(false)}>
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={verifyOtp} className={styles.form}>
              <label className={styles.label}>
                6-digit {channelLabel} code
                <input
                  className={styles.input}
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="Enter 6-digit code"
                  value={otp}
                  onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))}
                  autoFocus
                  required
                />
              </label>
              {error && <p className={styles.error} role="alert">{error}</p>}
              {message && <p className={styles.status} role="status">{message}</p>}
              <button type="submit" className={styles.primaryButton} disabled={busy || otp.length < 4}>
                {busy ? "Verifying…" : "Verify & continue"}
              </button>
              <div className={styles.actionsRow}>
                <button
                  type="button"
                  className={styles.secondaryButton}
                  disabled={busy || resendSeconds > 0}
                  onClick={() => void requestOtp()}
                >
                  {resendSeconds > 0 ? `Resend in ${resendSeconds}s` : "Resend OTP"}
                </button>
                <button
                  type="button"
                  className={styles.secondaryButton}
                  disabled={busy}
                  onClick={() => { setStep("phone"); setOtp(""); setError(""); setMessage(""); }}
                >
                  Change number
                </button>
              </div>
            </form>
          )
        ) : (
          <div className={styles.form}>
            <Link href="/account" className={styles.primaryButton} style={{ textAlign: "center", display: "grid", placeItems: "center", textDecoration: "none" }} onClick={() => close(false)}>
              Continue to Login Page →
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}
