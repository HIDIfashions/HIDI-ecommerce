"use client";

import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { canOptimizeProductImage, productImageSource } from "@/lib/product-image";
import type { PointerEvent as ReactPointerEvent } from "react";
import { ChevronLeft, ChevronRight, Expand, Minus, Plus, Play, X } from "lucide-react";
import { buildCardMedia, swipeStep, wrapMediaIndex } from "@/lib/product-card-media-utils";
import type { CardImage, CardMedia, CardVideo } from "@/lib/product-card-media-utils";
import styles from "./product-card-media.module.css";
import { useImageZoom } from "./use-image-zoom";

const VIDEO_PLAY_EVENT = "hidi-card-video-play";
const EMPTY_VIDEOS: readonly CardVideo[] = [];
const DEFAULT_INTERVAL = 1400;

type MediaEnvironment = {
  reduceMotion: boolean;
  saveData: boolean;
  pageVisible: boolean;
};

const SERVER_MEDIA_ENVIRONMENT: MediaEnvironment = {
  reduceMotion: true,
  saveData: false,
  pageVisible: true,
};

let mediaEnvironment: MediaEnvironment = SERVER_MEDIA_ENVIRONMENT;
const mediaEnvironmentSubscribers = new Set<() => void>();
let stopMediaEnvironment: (() => void) | null = null;

function startMediaEnvironment() {
  if (typeof window === "undefined" || stopMediaEnvironment) return;

  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const connection = (navigator as Navigator & {
    connection?: EventTarget & { saveData?: boolean };
  }).connection;

  const sync = () => {
    const next: MediaEnvironment = {
      reduceMotion: motion.matches,
      saveData: Boolean(connection?.saveData),
      pageVisible: !document.hidden,
    };

    if (
      next.reduceMotion === mediaEnvironment.reduceMotion
      && next.saveData === mediaEnvironment.saveData
      && next.pageVisible === mediaEnvironment.pageVisible
    ) return;

    mediaEnvironment = next;
    for (const notify of mediaEnvironmentSubscribers) notify();
  };

  motion.addEventListener("change", sync);
  connection?.addEventListener("change", sync);
  document.addEventListener("visibilitychange", sync);
  sync();

  stopMediaEnvironment = () => {
    motion.removeEventListener("change", sync);
    connection?.removeEventListener("change", sync);
    document.removeEventListener("visibilitychange", sync);
    stopMediaEnvironment = null;
  };
}

function subscribeMediaEnvironment(notify: () => void) {
  mediaEnvironmentSubscribers.add(notify);
  startMediaEnvironment();

  return () => {
    mediaEnvironmentSubscribers.delete(notify);
    if (!mediaEnvironmentSubscribers.size) stopMediaEnvironment?.();
  };
}

function useMediaEnvironment() {
  return useSyncExternalStore(
    subscribeMediaEnvironment,
    () => mediaEnvironment,
    () => SERVER_MEDIA_ENVIRONMENT,
  );
}

const cardVisibilityCallbacks = new Map<Element, (visible: boolean) => void>();
let cardVisibilityObserver: IntersectionObserver | null = null;

function observeCardVisibility(node: Element, update: (visible: boolean) => void) {
  if (typeof IntersectionObserver === "undefined") {
    update(true);
    return () => undefined;
  }

  if (!cardVisibilityObserver) {
    cardVisibilityObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        cardVisibilityCallbacks.get(entry.target)?.(
          entry.isIntersecting && entry.intersectionRatio >= 0.15,
        );
      }
    }, { threshold: [0, 0.15] });
  }

  cardVisibilityCallbacks.set(node, update);
  cardVisibilityObserver.observe(node);

  return () => {
    cardVisibilityCallbacks.delete(node);
    cardVisibilityObserver?.unobserve(node);
    if (!cardVisibilityCallbacks.size) {
      cardVisibilityObserver?.disconnect();
      cardVisibilityObserver = null;
    }
  };
}

type Props = {
  name: string;
  images: readonly CardImage[];
  videos?: readonly CardVideo[];
  soldOut?: boolean;
  intervalMs?: number;
  href: string;
  priority?: boolean;
  sizes?: string;
  showExpand?: boolean;
};

/**
 * Minimal HIDI collection-card gallery.
 * - Desktop: only the product under the cursor loops through its photos.
 * - Products that are not hovered remain static.
 * - Mobile customers can still swipe horizontally.
 * - Clicking the photo opens product details; the expand control opens the lightbox.
 * - Videos never autoplay and require a customer gesture.
 */
export function ProductCardMedia({ name, images, videos = EMPTY_VIDEOS, priority = false, ...rest }: Props) {
  const items = useMemo(() => buildCardMedia(name, images, videos), [name, images, videos]);
  const signature = useMemo(() => items.map((item) => item.id).join("|"), [items]);
  return <Gallery key={signature} name={name} items={items} priority={priority} {...rest} />;
}

function Photo({ src, alt, sizes, contain = false, priority = false }: {
  src?: string;
  alt: string;
  sizes: string;
  contain?: boolean;
  priority?: boolean;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <span className={styles.fallback} role="img" aria-label={`${alt} — image unavailable`}>
        <span aria-hidden="true">H</span>
        <small>HIDI · Photo unavailable</small>
      </span>
    );
  }

  return (
    <Image
      fill
      src={productImageSource(src)}
      unoptimized={!canOptimizeProductImage(productImageSource(src))}
      alt={alt}
      sizes={sizes}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
      draggable={false}
      className={contain ? styles.contain : styles.photo}
      onError={() => setFailed(true)}
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
      }}
    />
  );
}

function InlineVideo({ item, owner }: {
  item: Extract<CardMedia, { kind: "video" }>;
  owner: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [requested, setRequested] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(false);

  useEffect(() => {
    const node = ref.current;
    const ensurePlay = () => {
      if (!node || document.hidden) return;
      setFailed(false);
      setRequested(true);
      node.muted = true;
      node.defaultMuted = true;
      node.loop = true;
      node.playsInline = true;
      if (!node.getAttribute("src")) {
        node.preload = "auto";
        node.src = item.url;
      }
      if (node.paused) void node.play().catch(() => {});
    };

    const visibility = () => {
      if (!document.hidden) ensurePlay();
    };

    document.addEventListener("visibilitychange", visibility);

    const observer = typeof IntersectionObserver !== "undefined"
      ? new IntersectionObserver(([entry]) => {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.1) ensurePlay();
        }, { threshold: [0, 0.1] })
      : null;

    if (box.current) observer?.observe(box.current);
    else ensurePlay();

    return () => {
      observer?.disconnect();
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [item.url, owner]);

  async function play() {
    const node = ref.current;
    if (!node) return;

    setMessage("");
    setFailed(false);
    setRequested(true);
    setBuffering(true);

    if (!node.getAttribute("src")) {
      node.preload = "auto";
      node.src = item.url;
    }

    try {
      await node.play();
    } catch {
      setBuffering(false);
      setMessage("Video could not start. Tap play to retry.");
    }
  }

  return (
    <div className={styles.videoBox} ref={box}>
      {!requested && item.poster && (
        <Photo src={item.poster} alt="" sizes="(max-width:720px) 50vw, 33vw" />
      )}

      <video
        ref={ref}
        className={styles.video}
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        controlsList="nodownload noplaybackrate"
        disablePictureInPicture
        disableRemotePlayback
        onContextMenu={(e) => e.preventDefault()}
        aria-label={item.label}
        onPlay={() => {
          setPlaying(true);
          setBuffering(false);
          setMessage("");
        }}
        onPause={() => {
          if (!document.hidden && !failed) {
            void ref.current?.play().catch(() => setPlaying(false));
          } else {
            setPlaying(false);
            setBuffering(false);
          }
        }}
        onEnded={() => {
          void ref.current?.play().catch(() => setPlaying(false));
        }}
        onWaiting={() => setBuffering(true)}
        onPlaying={() => { setPlaying(true); setBuffering(false); }}
        onError={() => {
          setFailed(true);
          setPlaying(false);
          setBuffering(false);
          setMessage("Video unavailable. Please try again.");
        }}
      >
        {requested && item.captionsUrl && (
          <track kind="captions" src={item.captionsUrl} srcLang="en" label="English" default />
        )}
      </video>

      {!requested && !playing && (
        <button
          type="button"
          className={styles.playCover}
          onClick={play}
          aria-label={`Play ${item.label}`}
        >
          <span className={styles.playDisc}>
            <Play size={24} fill="currentColor" aria-hidden="true" />
          </span>
        </button>
      )}

      {requested && !playing && !failed && (
        <button type="button" className={styles.resume} onClick={play} aria-label={`Play ${item.label}`}>
          <Play size={16} aria-hidden="true" />
          {buffering ? "Loading…" : "Play video"}
        </button>
      )}

      {failed && (
        <div className={styles.videoError}>
          <p role="status">{message}</p>
          <button
            type="button"
            onClick={() => {
              ref.current?.removeAttribute("src");
              void play();
            }}
          >
            Retry video
          </button>
        </div>
      )}

      {!failed && message && <p className={styles.videoMessage} role="status">{message}</p>}
    </div>
  );
}

function Gallery({
  name,
  items,
  soldOut = false,
  intervalMs = DEFAULT_INTERVAL,
  href,
  priority = false,
  sizes = "(max-width:720px) 50vw, (max-width:1050px) 50vw, 33vw",
  showExpand = true,
}: {
  name: string;
  items: CardMedia[];
  sizes?: string;
  showExpand?: boolean;
  soldOut?: boolean;
  intervalMs?: number;
  href: string;
  priority?: boolean;
}) {
  const id = useId();
  const router = useRouter();
  const root = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const expandButton = useRef<HTMLButtonElement>(null);
  const gesture = useRef<{ x: number; y: number; id: number } | null>(null);
  const suppressedClickUntil = useRef(0);

  const [index, setIndex] = useState(0);
  const [hover, setHover] = useState(false);
  const [visible, setVisible] = useState(false);
  const { reduceMotion, saveData, pageVisible } = useMediaEnvironment();
  const [expanded, setExpanded] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [preloadIndex, setPreloadIndex] = useState<number | null>(null);
  const [preloadReady, setPreloadReady] = useState(false);
  const [transitioning, setTransitioning] = useState(false);
  const { zoom, pan: zoomPan, dragging: zoomDragging, reset: resetExpandedView, zoomIn, zoomOut, handlers: zoomHandlers } = useImageZoom();

  const active = items[index];
  const preload = preloadIndex !== null ? items[preloadIndex] : undefined;
  const interval = Number.isFinite(intervalMs) ? Math.max(1000, intervalMs) : DEFAULT_INTERVAL;

  const imageIndexes = useMemo(
    () => items.flatMap((item, itemIndex) => item.kind === "image" ? [itemIndex] : []),
    [items],
  );
  // Only the hovered card rotates. Non-hovered cards remain still.
  // Rotation is photo-only; videos never autoplay or interrupt the loop.
  const rotating = imageIndexes.length > 1
    && active?.kind === "image"
    && !reduceMotion
    && !saveData
    && visible
    && pageVisible
    && !expanded
    && hover;

  useEffect(() => {
    const node = root.current;
    if (!node) return;
    return observeCardVisibility(node, setVisible);
  }, []);

  useEffect(() => {
    if (!rotating || transitioning) {
      if (!hover) {
        setPreloadIndex(null);
        setPreloadReady(false);
        setTransitioning(false);
      }
      return;
    }

    const currentImagePosition = imageIndexes.indexOf(index);
    const nextImagePosition = currentImagePosition < 0
      ? 0
      : (currentImagePosition + 1) % imageIndexes.length;
    const target = imageIndexes[nextImagePosition] ?? null;

    if (target !== preloadIndex) {
      setPreloadIndex(target);
      setPreloadReady(false);
    }
  }, [rotating, transitioning, hover, imageIndexes, index, preloadIndex]);

  useEffect(() => {
    if (!rotating || !preloadReady || preloadIndex === null || transitioning) return;

    const timer = window.setTimeout(() => {
      setTransitioning(true);
    }, interval);

    return () => window.clearTimeout(timer);
  }, [rotating, preloadReady, preloadIndex, transitioning, interval]);

  useEffect(() => {
    if (!transitioning || preloadIndex === null) return;

    const timer = window.setTimeout(() => {
      setIndex(preloadIndex);
      setTransitioning(false);
      setPreloadIndex(null);
      setPreloadReady(false);
    }, 240);

    return () => window.clearTimeout(timer);
  }, [transitioning, preloadIndex]);

  useEffect(() => {
    if (!expanded || !dialog.current) return;

    const node = dialog.current;
    if (!node.open) node.showModal();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      if (node.open) node.close();
      document.body.style.overflow = previousOverflow;
    };
  }, [expanded]);

  useEffect(() => {
    if (!expanded) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        stepExpanded(-1);
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        stepExpanded(1);
      }
      if (event.key === "+" || event.key === "=") {
        event.preventDefault();
        zoomIn();
      }
      if (event.key === "-") {
        event.preventDefault();
        zoomOut();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [expanded, index, imageIndexes]);

  function stepExpanded(step: -1 | 1) {
    if (!imageIndexes.length) return;
    const currentPosition = imageIndexes.indexOf(index);
    const safePosition = currentPosition < 0 ? 0 : currentPosition;
    const nextPosition = (safePosition + step + imageIndexes.length) % imageIndexes.length;
    const target = imageIndexes[nextPosition];
    if (target === undefined) return;
    setIndex(target);
    resetExpandedView();
    const targetItem = items[target];
    if (targetItem) {
      setAnnouncement(`Photo ${target + 1} of ${items.length}: ${targetItem.label}`);
    }
  }

  function choose(next: number) {
    const target = wrapMediaIndex(next, items.length);
    setIndex(target);
    if (items[target]) {
      setAnnouncement(`${items[target].kind === "image" ? "Photo" : "Video"} ${target + 1} of ${items.length}: ${items[target].label}`);
    }
  }

  function openPhoto() {
    if (active?.kind !== "image") return;
    resetExpandedView();
    setExpanded(true);
  }

  function openProduct() {
    if (Date.now() < suppressedClickUntil.current || active?.kind !== "image") return;
    router.push(href);
  }

  function closePhoto() {
    setExpanded(false);
    resetExpandedView();
    expandButton.current?.focus({ preventScroll: true });
  }

  function pointerDown(event: ReactPointerEvent<HTMLButtonElement>) {
    if (event.pointerType === "mouse" || !event.isPrimary) return;
    gesture.current = { x: event.clientX, y: event.clientY, id: event.pointerId };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function pointerUp(event: ReactPointerEvent<HTMLButtonElement>) {
    const start = gesture.current;
    gesture.current = null;
    if (!start || start.id !== event.pointerId) return;

    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;

    if (Math.abs(dx) > 12 || Math.abs(dy) > 12) {
      suppressedClickUntil.current = Date.now() + 500;
    }

    const step = swipeStep(dx, dy);
    if (step) choose(index + step);
  }

  return (
    <div
      className={styles.gallery}
      ref={root}
      role="group"
      aria-roledescription="carousel"
      aria-label={`${name} product media`}
    >
      <div
        className={styles.stage}
        onPointerEnter={event => {
          if (
            event.pointerType === "mouse"
            && window.matchMedia("(hover:hover) and (pointer:fine)").matches
          ) {
            setHover(true);
          }
        }}
        onPointerLeave={() => setHover(false)}
      >
        <div
          className={styles.slide}
          role="group"
          aria-roledescription="slide"
          aria-label={`${index + 1} of ${items.length || 1}`}
        >
          {active?.kind === "video" ? (
            <InlineVideo key={active.id} item={active} owner={id} />
          ) : (
            <div className={styles.photoArea}>
              <button
                type="button"
                className={styles.photoButton}
                disabled={!active}
                onClick={openProduct}
                aria-label={`View details for ${name}`}
                onPointerDown={pointerDown}
                onPointerUp={pointerUp}
                onPointerCancel={() => {
                  gesture.current = null;
                  suppressedClickUntil.current = Date.now() + 500;
                }}
              >
                <Photo
                  key={active?.id ?? "empty"}
                  src={active?.url}
                  alt={active?.label ?? name}
                  sizes={sizes}
                  priority={priority && index === 0}
                />

                {hover && preload?.kind === "image" && (
                  <span className={styles.photoPreload} aria-hidden="true">
                    <Image
                      fill
                      key={preload.id}
                      src={productImageSource(preload.url)}
                      unoptimized={!canOptimizeProductImage(productImageSource(preload.url))}
                      alt=""
                      sizes={sizes}
                      loading="eager"
                      decoding="async"
                      draggable={false}
                      className={`${styles.nextPhotoLayer} ${transitioning ? styles.nextPhotoLayerVisible : ""}`}
                      onLoad={() => setPreloadReady(true)}
                      onError={() => setPreloadReady(true)}
                      style={{
                        position: "absolute",
                        inset: 0,
                        width: "100%",
                        height: "100%",
                      }}
                    />
                  </span>
                )}
              </button>

              {active && showExpand && (
                <button
                  type="button"
                  ref={expandButton}
                  className={styles.expandIcon}
                  onClick={(event) => {
                    event.stopPropagation();
                    openPhoto();
                  }}
                  aria-label={`Expand ${active.label}`}
                  title="Enlarge photo"
                >
                  <Expand size={17} aria-hidden="true" />
                </button>
              )}
            </div>
          )}
        </div>

        {soldOut && <span className={styles.badge}>Sold out</span>}
      </div>

      <p className={styles.srOnly} role="status" aria-live={rotating ? "off" : "polite"}>
        {announcement}
      </p>

      {expanded && active?.kind === "image" && (
        <dialog
          ref={dialog}
          className={styles.lightbox}
          aria-label={`${name} detailed image viewer`}
          onCancel={event => {
            event.preventDefault();
            closePhoto();
          }}
          onClick={event => {
            if (event.target === event.currentTarget) closePhoto();
          }}
        >
          <div className={styles.lightboxInner}>
            <div className={styles.zoomToolbar} aria-label="Zoom controls">
              <button
                type="button"
                className={styles.zoomButton}
                onClick={zoomOut}
                disabled={zoom <= 1}
                aria-label="Zoom out"
              >
                <Minus size={18} />
              </button>
              <span className={styles.zoomLabel}>{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                className={styles.zoomButton}
                onClick={zoomIn}
                disabled={zoom >= 4.2}
                aria-label="Zoom in"
              >
                <Plus size={18} />
              </button>
            </div>

            <div
              className={`${styles.largePhoto} ${zoomDragging ? styles.largePhotoDragging : ""}`}
              {...zoomHandlers}
              title={zoom > 1 ? "Drag to inspect stitching details" : "Double-click or use + to zoom"}
            >
              <div
                className={styles.largePhotoLayer}
                style={{ transform: `translate3d(${zoomPan.x}px, ${zoomPan.y}px, 0) scale(${zoom})` }}
              >
                <Photo key={active.id} src={active.url} alt={active.label} sizes="100vw" contain />
              </div>
            </div>

            <div className={styles.lightboxControls}>
              <button type="button" className={styles.lightboxNav} onClick={() => stepExpanded(-1)} aria-label="Previous product image">
                <ChevronLeft size={23} />
              </button>
              <button
                type="button"
                className={styles.lightboxClose}
                onClick={closePhoto}
                autoFocus
                aria-label="Close enlarged photo"
              >
                <X size={24} />
              </button>
              <button type="button" className={styles.lightboxNav} onClick={() => stepExpanded(1)} aria-label="Next product image">
                <ChevronRight size={23} />
              </button>
            </div>

            <span className={styles.lightboxCounter}>
              {imageIndexes.indexOf(index) + 1} / {imageIndexes.length}
            </span>
            <span className={styles.lightboxHint}>
              Scroll / + to zoom · Drag to inspect · Double-click to reset
            </span>
          </div>
        </dialog>
      )}
    </div>
  );
}
