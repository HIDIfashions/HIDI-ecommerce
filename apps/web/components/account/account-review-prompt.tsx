"use client";

import { ChangeEvent, useEffect, useRef, useState } from "react";
import { CheckCircle2, ImagePlus, LoaderCircle, Star, X } from "lucide-react";
import { CatalogImage } from "@/components/catalog-image";
import { BROWSER_API_URL } from "@/lib/browser-api";
import { getAccessToken } from "@/lib/supabase-auth";
import type { AccountOrderItem } from "@/lib/account-data";
import {
  MAX_REVIEW_MEDIA_COUNT,
  REVIEW_MEDIA_ACCEPT,
  uploadReviewMediaFile,
  type UploadedReviewMedia,
} from "@/lib/review-media-upload";
import styles from "./account-review-prompt.module.css";
import { focusFirst, trapFocus } from "@/lib/focus-management";

type Props = {
  orderNumber: string;
  item: Pick<AccountOrderItem, "id" | "productName" | "slug" | "image" | "size" | "color" | "quantity" | "review">;
  onSubmitted?: () => Promise<void> | void;
};

export function AccountReviewPrompt({ orderNumber, item, onSubmitted }: Props) {
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(item.review?.rating ?? 5);
  const [title, setTitle] = useState(item.review?.title ?? "");
  const [body, setBody] = useState(item.review?.body ?? "");
  const [media, setMedia] = useState<UploadedReviewMedia[]>(item.review?.media ?? []);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const dialogRef = useRef<HTMLElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  function close(restoreFocus = true) {
    setOpen(false);
    if (restoreFocus) {
      window.requestAnimationFrame(() => openerRef.current?.focus({ preventScroll: true }));
    }
  }

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const timer = window.setTimeout(() => focusFirst(dialogRef.current), 0);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) {
        event.preventDefault();
        close(true);
        return;
      }
      trapFocus(event, dialogRef.current);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, busy]);

  function start(nextRating?: number, opener?: HTMLElement | null) {
    if (item.review) return;
    if (nextRating) setRating(nextRating);
    openerRef.current = opener ?? null;
    setError("");
    setOpen(true);
  }

  async function handleMediaSelect(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!selected.length) return;
    const remainingSlots = MAX_REVIEW_MEDIA_COUNT - media.length;
    if (remainingSlots <= 0) {
      setError(`You can attach up to ${MAX_REVIEW_MEDIA_COUNT} photos or videos.`);
      return;
    }
    const token = await getAccessToken();
    if (!token) {
      setError("Please sign in again before uploading photos or videos.");
      return;
    }
    setUploadingMedia(true);
    setError("");
    try {
      const nextItems: UploadedReviewMedia[] = [];
      for (const file of selected.slice(0, remainingSlots)) {
        nextItems.push(await uploadReviewMediaFile(file, { headers: { Authorization: `Bearer ${token}` } }));
      }
      setMedia((prev) => [...prev, ...nextItems].slice(0, MAX_REVIEW_MEDIA_COUNT));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to upload review photo or video.");
    } finally {
      setUploadingMedia(false);
    }
  }

  async function submit() {
    if (item.review || busy || uploadingMedia) return;
    const reviewBody = body.trim();
    if (reviewBody.length < 10) {
      setError("Tell us a little more — your review should be at least 10 characters.");
      return;
    }

    const token = await getAccessToken();
    if (!token) {
      setError("Please sign in again before publishing your review.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        `${BROWSER_API_URL}/account/orders/${encodeURIComponent(orderNumber)}/items/${encodeURIComponent(item.id)}/review`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ rating, title, body: reviewBody, media }),
        },
      );
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload?.message ?? "Unable to publish your review.");
      setOpen(false);
      await onSubmitted?.();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to publish your review.");
    } finally {
      setBusy(false);
    }
  }

  if (item.review) {
    return (
      <div className={styles.completed}>
        <div>
          <span className={styles.completedLabel}><CheckCircle2 size={14} /> VERIFIED REVIEW</span>
          <div className={styles.completedStars} aria-label={`${item.review.rating} out of 5 stars`}>
            {"★".repeat(item.review.rating)}{"☆".repeat(5 - item.review.rating)}
          </div>
        </div>
        <div className={styles.completedCopy}>
          <strong>{item.review.title || "Your HIDI review"}</strong>
          <p>{item.review.body}</p>
          {item.review.media && item.review.media.length > 0 && (
            <div className={styles.mediaStrip}>
              {item.review.media.map((entry) => (
                <div key={entry.url} className={styles.mediaThumb}>
                  {entry.type === "video" ? (
                    <video
                      src={entry.url}
                      controls
                      muted
                      playsInline
                      preload="metadata"
                      controlsList="nodownload noplaybackrate"
                      disablePictureInPicture
                      onContextMenu={(e) => e.preventDefault()}
                    />
                  ) : (
                    <img src={entry.url} alt={`${item.productName} customer photo`} draggable={false} />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <>
      <div className={styles.prompt}>
        <div>
          <span>HOW DID THIS PIECE FEEL?</span>
          <strong>Your experience can help someone choose with confidence.</strong>
        </div>

        <div className={styles.promptActions}>
          <div className={styles.inlineStars} aria-label="Choose a rating">
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                type="button"
                key={value}
                onClick={(event) => start(value, event.currentTarget)}
                aria-label={`Rate ${item.productName} ${value} star${value === 1 ? "" : "s"}`}
              >
                <Star size={19} strokeWidth={1.5} aria-hidden="true" />
              </button>
            ))}
          </div>
          <button type="button" className={styles.writeButton} onClick={(event) => start(undefined, event.currentTarget)}>
            Write a review
          </button>
        </div>
      </div>

      {open && (
        <div
          className={styles.backdrop}
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !busy) close(true);
          }}
        >
          <section ref={dialogRef} className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby={`review-${item.id}-title`}>
            <button className={styles.close} type="button" onClick={() => close(true)} disabled={busy} aria-label="Close review">
              <X size={20} />
            </button>

            <div className={styles.product}>
              <div className={styles.thumb}>
                <CatalogImage src={item.image} alt={item.productName} sizes="88px" fallbackLabel={`HIDI / ${item.productName}`} />
              </div>
              <div>
                <p>VERIFIED PURCHASE</p>
                <h2 id={`review-${item.id}-title`}>{item.productName}</h2>
                <span>{item.color} · Size {item.size}{item.quantity > 1 ? ` · Qty ${item.quantity}` : ""}</span>
              </div>
            </div>

            <div className={styles.form}>
              <fieldset>
                <legend>How did this piece feel?</legend>
                <div className={styles.rating}>
                  {[1, 2, 3, 4, 5].map((value) => (
                    <button
                      type="button"
                      key={value}
                      className={value <= rating ? styles.starActive : styles.star}
                      onClick={() => setRating(value)}
                      aria-label={`${value} star${value === 1 ? "" : "s"}`}
                      aria-pressed={value === rating}
                    >
                      ★
                    </button>
                  ))}
                </div>
                <small>{rating === 5 ? "Loved it" : rating === 4 ? "Really liked it" : rating === 3 ? "It was good" : rating === 2 ? "Could be better" : "Not for me"}</small>
              </fieldset>

              <label>
                A short title <span>optional</span>
                <input
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  maxLength={120}
                  placeholder="Beautiful fit, lovely fabric…"
                />
              </label>

              <label>
                Your experience
                <textarea
                  value={body}
                  onChange={(event) => setBody(event.target.value)}
                  minLength={10}
                  maxLength={2000}
                  rows={5}
                  placeholder="Tell us about the fit, fabric, colour and how the piece felt to wear."
                />
                <small>{body.trim().length}/2000</small>
              </label>

              <div className={styles.mediaUploader}>
                <div className={styles.mediaUploaderHead}>
                  <span>Photos &amp; videos <span>optional · up to {MAX_REVIEW_MEDIA_COUNT}</span></span>
                  <small>JPG, PNG, WebP, MP4, MOV, WebM</small>
                </div>
                <div className={styles.mediaStrip}>
                  {media.map((entry, idx) => (
                    <div key={entry.url} className={styles.mediaThumb}>
                      {entry.type === "video" ? (
                        <video src={entry.url} muted playsInline preload="metadata" />
                      ) : (
                        <img src={entry.url} alt={`Upload preview ${idx + 1}`} draggable={false} />
                      )}
                      <button
                        type="button"
                        className={styles.mediaRemove}
                        aria-label={`Remove media ${idx + 1}`}
                        disabled={busy || uploadingMedia}
                        onClick={() => setMedia((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        <X size={13} aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                  {media.length < MAX_REVIEW_MEDIA_COUNT && (
                    <label className={styles.mediaAddBtn}>
                      {uploadingMedia ? <LoaderCircle size={18} className={styles.spinIcon} aria-hidden="true" /> : <ImagePlus size={18} aria-hidden="true" />}
                      <span>{uploadingMedia ? "Uploading…" : "Add photo / video"}</span>
                      <input
                        type="file"
                        accept={REVIEW_MEDIA_ACCEPT}
                        multiple
                        disabled={busy || uploadingMedia}
                        onChange={(e) => void handleMediaSelect(e)}
                      />
                    </label>
                  )}
                </div>
              </div>

              <p className={styles.guidance}>Your review is published as a verified HIDI purchase. Please focus on the product and your genuine experience.</p>

              {error && <p className={styles.error} role="alert">{error}</p>}

              <button
                className={styles.submit}
                type="button"
                disabled={busy || uploadingMedia || body.trim().length < 10}
                onClick={() => void submit()}
              >
                {uploadingMedia ? "Uploading media…" : busy ? "Publishing…" : "Publish review"}
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
