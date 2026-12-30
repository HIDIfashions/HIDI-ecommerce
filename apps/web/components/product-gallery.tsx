"use client";

import Image from "next/image";
import { canOptimizeProductImage, productImageSource } from "@/lib/product-image";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Minus, Play, Plus, X } from "lucide-react";
import { isProductVideoUrl } from "@/lib/product-card-media-utils";
import { CatalogImage } from "./catalog-image";
import styles from "./product-gallery.module.css";
import { reviewedPortraitPhoto } from "@/lib/product-photo-framing.mjs";
import { focusFirst, trapFocus } from "@/lib/focus-management";
import { useImageZoom } from "./use-image-zoom";

type GalleryImage = {
  id?: string;
  url: string;
  alt: string;
  position?: number;
};

type ProductGalleryProps = {
  productName: string;
  images: GalleryImage[];
};

export function ProductGallery({ productName, images }: ProductGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [videoBuffering, setVideoBuffering] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [videoAttempt, setVideoAttempt] = useState(0);
  const { zoom, pan, dragging, reset: resetView, zoomIn, zoomOut, handlers } = useImageZoom(direction => direction === 1 ? next() : previous());
  const galleryRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<HTMLButtonElement | null>(null);
  const stageVideoRef = useRef<HTMLVideoElement | null>(null);

  const selected = selectedIndex === null ? null : images[selectedIndex];
  const firstPhotoUrl = images.find((image) => image.url && !isProductVideoUrl(image.url))?.url;
  const activeIsVideo = isProductVideoUrl(images[activeIndex]?.url);
  const selectedIsVideo = selected ? isProductVideoUrl(selected.url) : false;

  function open(index: number, opener?: HTMLButtonElement | null) {
    if (!images[index]?.url) return;
    openerRef.current = opener ?? null;
    setSelectedIndex(index);
    resetView();
  }

  function close() {
    setSelectedIndex(null);
    resetView();
    window.requestAnimationFrame(() => openerRef.current?.focus({ preventScroll: true }));
  }

  function previous() {
    setSelectedIndex((current) => {
      if (current === null) return null;
      let candidate = current;
      for (let step = 0; step < images.length; step += 1) {
        candidate = (candidate - 1 + images.length) % images.length;
        if (images[candidate]?.url) return candidate;
      }
      return current;
    });
    resetView();
  }

  function next() {
    setSelectedIndex((current) => {
      if (current === null) return null;
      let candidate = current;
      for (let step = 0; step < images.length; step += 1) {
        candidate = (candidate + 1) % images.length;
        if (images[candidate]?.url) return candidate;
      }
      return current;
    });
    resetView();
  }

  useEffect(() => {
    setVideoBuffering(false);
    setVideoError(false);
    if (!activeIsVideo) return;
    const video = stageVideoRef.current;
    if (!video) return;
    video.muted = true;
    video.defaultMuted = true;
    video.loop = true;
    video.playsInline = true;
    video.preload = "auto";
    if (video.readyState === 0) video.load();
    void video.play().catch(() => {});
  }, [activeIndex, activeIsVideo]);

  useEffect(() => {
    if (selectedIndex === null) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const timer = window.setTimeout(() => focusFirst(dialogRef.current), 0);

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
        return;
      }
      if (event.key === "ArrowLeft") previous();
      if (event.key === "ArrowRight") next();
      if (!selectedIsVideo && (event.key === "+" || event.key === "=")) zoomIn();
      if (!selectedIsVideo && event.key === "-") zoomOut();
      trapFocus(event, dialogRef.current);
    }

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [selectedIndex, images.length]);

  useEffect(() => {
    const gallery = galleryRef.current;
    if (!gallery) return;
    const header = document.querySelector(".site-header");
    let frame = 0, lastTop = -1;
    const measure = () => {
      frame = 0;
      const top = Math.max(0, header?.getBoundingClientRect().bottom ?? 128) + 16;
      if (top !== lastTop) { gallery.style.setProperty("--pdp-gallery-top", `${top}px`); lastTop = top; }
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(measure); };
    const observer = new ResizeObserver(schedule);
    if (header) observer.observe(header);
    measure();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); window.removeEventListener("scroll", schedule); window.removeEventListener("resize", schedule); };
  }, []);

  return (
    <>
      <div ref={galleryRef} className={styles.galleryLayout}>
      <div className={styles.thumbnails} role="group" aria-label="Product photographs and videos">
        {images.map((image, index) => {
          const isVideo = isProductVideoUrl(image.url);
          return <button key={image.id ?? index} type="button" aria-label={isVideo ? `View product video ${index + 1}` : `View product image ${index + 1}`} aria-pressed={activeIndex === index} onClick={() => setActiveIndex(index)}>
            {isVideo ? (
              <span className={styles.videoThumb}>
                {firstPhotoUrl ? (
                  <CatalogImage src={firstPhotoUrl} alt={`${productName} video thumbnail`} sizes="72px" />
                ) : (
                  <video src={image.url} muted playsInline preload="metadata" controlsList="nodownload noplaybackrate" disablePictureInPicture aria-hidden="true" />
                )}
                <span className={styles.videoThumbPlay} aria-hidden="true"><Play size={14} fill="currentColor" /></span>
              </span>
            ) : (
              <CatalogImage src={image.url} alt={image.alt || productName} sizes="72px" />
            )}
          </button>;
        })}
      </div>
      <div className={`pdp-gallery ${styles.gallery}`}>
        {images.map((image, index) => isProductVideoUrl(image.url) ? (
          <div
            key={image.id ?? `${image.url}-${index}`}
            className={`pdp-image product-art ${styles.videoStage} ${index === activeIndex ? styles.activeImage : styles.hiddenImage}`}
            style={{
              position: "relative",
              background: "var(--hidi-page-bg, #fbf6f2)",
              padding: 0,
              margin: 0,
              width: "100%",
              overflow: "hidden",
            }}
          >
            <video
              key={`${image.url}-${videoAttempt}`}
              ref={index === activeIndex ? stageVideoRef : undefined}
              src={index === activeIndex ? image.url : undefined}
              poster={firstPhotoUrl}
              controlsList="nodownload noplaybackrate noremoteplayback"
              disablePictureInPicture
              disableRemotePlayback
              draggable={false}
              autoPlay
              muted
              playsInline
              loop
              preload={index === activeIndex ? "auto" : "none"}
              onWaiting={() => { setVideoBuffering(true); setVideoError(false); }}
              onStalled={() => setVideoBuffering(true)}
              onCanPlay={(e) => {
                setVideoBuffering(false);
                setVideoError(false);
                if (index === activeIndex && e.currentTarget.paused) {
                  void e.currentTarget.play().catch(() => {});
                }
              }}
              onPlaying={() => { setVideoBuffering(false); setVideoError(false); }}
              onPause={(e) => {
                if (index === activeIndex && !document.hidden) {
                  void e.currentTarget.play().catch(() => {});
                }
              }}
              onError={() => { setVideoBuffering(false); setVideoError(true); }}
              onContextMenu={(e) => e.preventDefault()}
              aria-label={image.alt || `${productName} video ${index + 1}`}
              className={styles.stageVideo}
            />
            {index === activeIndex && videoBuffering && !videoError && (
              <span className={styles.videoStatusPill} role="status">Loading video…</span>
            )}
            {index === activeIndex && videoError && (
              <button
                type="button"
                className={styles.videoRetryButton}
                onClick={() => { setVideoError(false); setVideoBuffering(true); setVideoAttempt((n) => n + 1); }}
              >
                Video could not load · Retry
              </button>
            )}
            <span
              className={styles.galleryCounter}
              aria-hidden="true"
              style={{
                position: "absolute",
                left: 14,
                top: 14,
                zIndex: 3,
                padding: "6px 8px",
                background: "var(--hidi-page-bg, #fbf6f2)",
                color: "#42352c",
                fontSize: 9,
                letterSpacing: ".12em",
                textTransform: "uppercase",
              }}
            >
              {String(index + 1).padStart(2, "0")} / {String(images.length).padStart(2, "0")}
            </span>
            <button
              type="button"
              onClick={(event) => open(index, event.currentTarget)}
              aria-label={`Expand ${image.alt || `${productName} video ${index + 1}`}`}
              title="Expand video"
              style={{
                position: "absolute",
                right: 14,
                top: 14,
                zIndex: 3,
                width: 38,
                height: 38,
                borderRadius: "50%",
                border: 0,
                display: "grid",
                placeItems: "center",
                cursor: "pointer",
                background: "var(--hidi-page-bg, #fbf6f2)",
                color: "#4a1719",
                boxShadow: "0 2px 12px rgba(0,0,0,.18)",
              }}
            >
              <Plus size={18} />
            </button>
          </div>
        ) : (
          <button
            key={image.id ?? `${image.url}-${index}`}
            type="button"
            className={`pdp-image product-art ${index === activeIndex ? styles.activeImage : styles.hiddenImage} ${index === 0 && reviewedPortraitPhoto(image.url) ? styles.portraitFrame : ""}`}
            data-hidi-portrait={index === 0 && reviewedPortraitPhoto(image.url) ? "true" : undefined}
            onClick={(event) => open(index, event.currentTarget)}
            aria-label={`Inspect ${image.alt || `${productName} image ${index + 1}`}`}
            title="Click to inspect stitching and details"
            style={{
              position: "relative",
              background: "var(--hidi-page-bg, #fbf6f2)",
              border: 0,
              padding: 0,
              margin: 0,
              width: "100%",
              display: "block",
              cursor: image.url ? "zoom-in" : "default",
              overflow: "hidden",
              font: "inherit",
            }}
          >
            <CatalogImage
              src={image.url}
              alt={image.alt || `${productName} image ${index + 1}`}
              sizes="(max-width: 760px) 100vw, 52vw"
              priority={index === 0}
              fallbackLabel={`Image ${index + 1} · HIDI product photography`}
            />
            <span
              className={styles.galleryCounter}
              aria-hidden="true"
              style={{
                position: "absolute",
                left: 14,
                top: 14,
                zIndex: 3,
                padding: "6px 8px",
                background: "var(--hidi-page-bg, #fbf6f2)",
                color: "#42352c",
                fontSize: 9,
                letterSpacing: ".12em",
                textTransform: "uppercase",
              }}
            >
              {String(index + 1).padStart(2, "0")} / {String(images.length).padStart(2, "0")}
            </span>
            {image.url ? (
              <span
                aria-hidden="true"
                style={{
                  position: "absolute",
                  right: 14,
                  bottom: 14,
                  zIndex: 3,
                  width: 38,
                  height: 38,
                  borderRadius: "50%",
                  display: "grid",
                  placeItems: "center",
                  background: "var(--hidi-page-bg, #fbf6f2)",
                  color: "#4a1719",
                  fontSize: 17,
                  boxShadow: "0 2px 12px rgba(0,0,0,.12)",
                }}
              >
                <Plus size={18} />
              </span>
            ) : null}
          </button>
        ))}
      </div>
      <p className={styles.galleryHint}>{activeIndex + 1} / {images.length} <span>{activeIsVideo ? "Playing automatically · Tap + to expand" : "Tap image to zoom"}</span></p>
      </div>

      {selected && selectedIndex !== null ? (
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          tabIndex={-1}
          aria-label={selectedIsVideo ? `${productName} video viewer` : `${productName} detailed image viewer`}
          className={styles.dialog}
          onClick={(event) => {
            if (event.target === event.currentTarget) close();
          }}
        >
          {!selectedIsVideo && (
            <div className={styles.topBar}>
              <button type="button" className={styles.zoomButton} onClick={zoomOut} disabled={zoom <= 1} aria-label="Zoom out">
                <Minus size={18} />
              </button>
              <span className={styles.zoomLabel}>{Math.round(zoom * 100)}%</span>
              <button type="button" className={styles.zoomButton} onClick={zoomIn} disabled={zoom >= 4.2} aria-label="Zoom in">
                <Plus size={18} />
              </button>
            </div>
          )}

          {selectedIsVideo ? (
            <div className={styles.videoModalViewport}>
              <video
                key={`${selected.url}-${videoAttempt}`}
                src={selected.url}
                poster={firstPhotoUrl}
                controlsList="nodownload noplaybackrate noremoteplayback"
                disablePictureInPicture
                disableRemotePlayback
                draggable={false}
                autoPlay
                preload="auto"
                muted
                playsInline
                loop
                onPause={(e) => {
                  if (!document.hidden) void e.currentTarget.play().catch(() => {});
                }}
                onContextMenu={(e) => e.preventDefault()}
                className={styles.videoModal}
                aria-label={selected.alt || `${productName} video`}
              />
            </div>
          ) : (
            <div
              className={`${styles.viewport} ${dragging ? styles.viewportDragging : ""}`}
              {...handlers}
              title={zoom > 1 ? "Drag to inspect stitching details" : "Double-click or use + to zoom"}
            >
              <div
                className={styles.zoomLayer}
                style={{ transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})` }}
              >
                <Image
                  src={productImageSource(selected.url)}
                  unoptimized={!canOptimizeProductImage(productImageSource(selected.url))}
                  alt={selected.alt || `${productName} enlarged image`}
                  fill
                  priority
                  sizes="100vw"
                  className={styles.image}
                />
              </div>
            </div>
          )}

          <div className={styles.controls} aria-label="Image controls">
            <button type="button" className={styles.navButton} onClick={previous} aria-label="Previous product media">
              <ChevronLeft size={23} />
            </button>
            <button type="button" className={styles.closeButton} onClick={close} aria-label="Close media viewer">
              <X size={24} />
            </button>
            <button type="button" className={styles.navButton} onClick={next} aria-label="Next product media">
              <ChevronRight size={23} />
            </button>
          </div>

          <div className={styles.counter}>
            {selectedIndex + 1} / {images.length}
          </div>
          <div className={styles.hint}>
            {selectedIsVideo ? "Playing automatically · Arrow keys for next/previous" : "Scroll / + to zoom · Drag to inspect · Double-click to reset"}
          </div>
        </div>
      ) : null}
    </>
  );
}
