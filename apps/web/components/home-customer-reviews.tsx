import Link from "next/link";
import type { ApiFeaturedReviews } from "@/lib/api";
import { CatalogImage } from "./catalog-image";
import styles from "./home-customer-reviews.module.css";

function formatDate(value: string) {
  try {
    return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(new Date(value));
  } catch {
    return "";
  }
}

export function HomeCustomerReviews({ data }: { data: ApiFeaturedReviews }) {
  if (!data.reviews.length) return null;
  const avg = Number(data.averageRating || 0).toFixed(1);

  return (
    <section
      className={styles.section}
      data-section="customer-reviews"
      aria-labelledby="hidi-home-reviews-heading"
    >
      <div className="container">
        <header className={styles.head}>
          <div>
            <p className={styles.eyebrow}>CUSTOMER REVIEWS</p>
            <h2 id="hidi-home-reviews-heading" className={styles.title}>
              Worn &amp; loved by <em>our customers.</em>
            </h2>
          </div>
          <div className={styles.actions}>
            <div className={styles.summary}>
              <span className={styles.stars} aria-hidden="true">★★★★★</span>
              <span>
                {avg} / 5 · {data.reviewCount} verified review{data.reviewCount === 1 ? "" : "s"}
              </span>
            </div>
            <Link href="/account/orders" className={styles.uploadCta}>
              Upload photo / video review →
            </Link>
          </div>
        </header>

        <div className={styles.grid}>
          {data.reviews.slice(0, 8).map((review) => {
            const rating = Math.max(1, Math.min(5, Math.round(review.rating)));
            return (
              <article key={review.id} className={styles.card}>
                <div>
                  <div className={styles.cardTop}>
                    <span
                      className={styles.stars}
                      role="img"
                      aria-label={`${rating} out of 5 stars`}
                    >
                      {"★".repeat(rating)}{"☆".repeat(5 - rating)}
                    </span>
                    {review.verifiedPurchase && (
                      <span className={styles.badge}>Verified purchase</span>
                    )}
                  </div>
                  {review.title && <h3 className={styles.cardTitle}>{review.title}</h3>}
                  <p className={styles.cardBody}>{review.body}</p>
                  {review.media && review.media.length > 0 && (
                    <div className={styles.mediaStrip}>
                      {review.media.slice(0, 4).map((entry) => (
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
                            <img src={entry.url} alt="Customer review photo" loading="lazy" decoding="async" draggable={false} />
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  {review.product?.slug && (
                    <Link
                      href={`/products/${encodeURIComponent(review.product.slug)}`}
                      className={styles.productLink}
                    >
                      {review.product.imageUrl && (
                        <span className={styles.productThumb} style={{ position: "relative", overflow: "hidden" }}>
                          <CatalogImage
                            src={review.product.imageUrl}
                            alt={review.product.imageAlt || review.product.name}
                            sizes="40px"
                          />
                        </span>
                      )}
                      <span className={styles.productCopy}>
                        <span className={styles.productName}>{review.product.name}</span>
                        <span className={styles.productCta}>View piece →</span>
                      </span>
                    </Link>
                  )}
                  <div className={styles.meta}>
                    <span className={styles.author}>{review.reviewerName}</span>
                    <span>{formatDate(review.createdAt)}</span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
