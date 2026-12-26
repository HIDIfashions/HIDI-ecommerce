"use client";
import Link from "next/link";
import { Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import styles from "./editorial-ad-reels.module.css";

interface AdReelItem {
  id: string;
  videoUrl: string;
  posterUrl?: string;
  eyebrow: string;
  title: string;
  ctaLabel: string;
  href: string;
}

const DEFAULT_REELS: readonly AdReelItem[] = [
  {
    id: "ad-video-1",
    videoUrl: "/api/hidi/hero-asset/brand/hero/media/20261226/1798271615456-25a11a98-b261-4022-94e4-cd2af82aa9f5.mp4",
    posterUrl: "/brand/reel-posters/daily-dose.webp?v=20261226",
    eyebrow: "DAILY DOSE",
    title: "Everyday Kurta Sets",
    ctaLabel: "Shop Daily Dose",
    href: "/collections/casual-wear",
  },
  {
    id: "ad-video-5",
    videoUrl: "/api/hidi/hero-asset/brand/hero/media/20261226/1798270795199-503029e4-4b8b-4c48-81cd-0ee9077e5137.mp4",
    posterUrl: "/brand/reel-posters/twin-tales.webp?v=20261226",
    eyebrow: "TWIN TALES",
    title: "Co-ord & Kurta Stories",
    ctaLabel: "Shop Twin Tales",
    href: "/collections/twin-tales",
  },
  {
    id: "ad-video-4",
    videoUrl: "/api/hidi/hero-asset/brand/hero/media/20261226/1798271427791-bf3ee52d-991d-43bb-8ea6-25518365d229.mp4",
    posterUrl: "/brand/reel-posters/ananyas-closet.webp?v=20261226",
    eyebrow: "ANANYA\u2019S CLOSET",
    title: "Crafted to Move With You",
    ctaLabel: "Shop Ananya\u2019s Closet",
    href: "/collections/ananyas-pick",
  },
  {
    id: "ad-video-3",
    videoUrl: "/api/hidi/hero-asset/brand/hero/media/20261226/1798270951150-66a4f292-da9d-4ae4-8413-09f5a3ffa71a.mp4",
    posterUrl: "/brand/reel-posters/pretty-little-plans.webp?v=20261226",
    eyebrow: "PRETTY LITTLE PLANS",
    title: "Occasion Ready Sets",
    ctaLabel: "Shop Pretty Little Plans",
    href: "/collections/occasional-wear",
  },
  {
    id: "ad-video-2",
    videoUrl: "/api/hidi/hero-asset/brand/hero/media/20261226/1798271665146-9b68c819-271b-4204-b2d0-eaf42d6fbded.mp4",
    posterUrl: "/brand/reel-posters/chill-vibes.webp?v=20261226",
    eyebrow: "CHILL VIBES",
    title: "Effortless Workwear",
    ctaLabel: "Shop Chill Vibes",
    href: "/collections/work-wear",
  },
];

export function EditorialAdReels() {
  const [items, setItems] = useState<readonly AdReelItem[]>(DEFAULT_REELS);
  const [unmutedId, setUnmutedId] = useState<string | null>(null);
  const [readyIds, setReadyIds] = useState<Record<string, boolean>>({});
  const [activeIds, setActiveIds] = useState<Record<string, boolean>>({});
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const cardRefs = useRef<Record<string, HTMLElement | null>>({});

  useEffect(() => {
    let active = true;
    fetch("/api/hidi/landing-media-config", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        if (Array.isArray(data?.adVideos?.items) && data.adVideos.items.length === 5) {
          setItems(data.adVideos.items);
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") {
      const all: Record<string, boolean> = {};
      for (const item of items) all[item.id] = true;
      setActiveIds(all);
      return;
    }
    const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = (entry.target as HTMLElement).dataset.reelId;
          if (!id) continue;
          const video = videoRefs.current[id];
          if (entry.isIntersecting) {
            setActiveIds((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
            if (video && !reduced && !document.hidden && video.src) {
              void video.play().catch(() => {});
            }
          } else if (video && !video.paused) {
            video.pause();
          }
        }
      },
      { rootMargin: "200px 0px", threshold: 0.1 },
    );
    for (const item of items) {
      const card = cardRefs.current[item.id];
      if (card) obs.observe(card);
    }
    const onVis = () => {
      if (document.hidden) {
        for (const item of items) videoRefs.current[item.id]?.pause();
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      obs.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [items]);

  const toggleSound = (id: string) => {
    const nextId = unmutedId === id ? null : id;
    setUnmutedId(nextId);
    for (const item of items) {
      const video = videoRefs.current[item.id];
      if (!video) continue;
      video.muted = item.id !== nextId;
      if (item.id === nextId && video.paused) void video.play().catch(() => {});
    }
  };

  return (
    <section className={styles.section} data-hidi-ad-reels="true" aria-label="HIDI campaign videos">
      <header className={styles.head}>
        <p className={styles.eyebrow}>IN THE SPOTLIGHT</p>
        <h2 className={styles.title}>Your Style, <em>Your Story.</em></h2>
      </header>
      <div className={styles.grid}>
        {items.map((item, idx) => {
          const isUnmuted = unmutedId === item.id;
          const videoSrc = item.videoUrl.includes("#") ? item.videoUrl : `${item.videoUrl}#t=0.01`;
          const realPoster = item.posterUrl && !item.posterUrl.startsWith("/products/") ? item.posterUrl : undefined;
          const isVisible = Boolean(activeIds[item.id]);
          const markReady = () => setReadyIds((prev) => (prev[item.id] ? prev : { ...prev, [item.id]: true }));
          return (
            <article className={styles.card} key={item.id} data-reel-id={item.id} ref={(el) => { cardRefs.current[item.id] = el; }}>
              {realPoster ? <img className={styles.poster} src={realPoster} alt={item.title || `HIDI campaign video ${idx + 1}`} loading="eager" decoding="async" draggable={false} /> : null}
              <video
                ref={(el) => { videoRefs.current[item.id] = el; }}
                src={isVisible ? videoSrc : undefined}
                poster={realPoster}
                muted={!isUnmuted}
                autoPlay={isVisible}
                loop
                playsInline
                preload={isVisible ? "metadata" : "none"}
                controlsList="nodownload noplaybackrate"
                disablePictureInPicture
                disableRemotePlayback
                onContextMenu={(e) => e.preventDefault()}
                data-ready={!realPoster || readyIds[item.id] ? "true" : undefined}
                onLoadedData={markReady}
                onPlaying={markReady}
                aria-label={item.title || `HIDI campaign video ${idx + 1}`}
                onClick={(e) => {
                  const v = e.currentTarget;
                  if (v.paused) void v.play().catch(() => {});
                  else v.pause();
                }}
              />
              <div className={styles.scrim} aria-hidden="true" />
              <button
                type="button"
                className={styles.sound}
                onClick={() => toggleSound(item.id)}
                aria-label={isUnmuted ? `Mute video ${idx + 1}` : `Unmute video ${idx + 1}`}
                aria-pressed={isUnmuted}
              >
                {isUnmuted ? <Volume2 size={16} aria-hidden="true" /> : <VolumeX size={16} aria-hidden="true" />}
              </button>
              <div className={styles.body}>
                <span className={styles.cardEyebrow}>{item.eyebrow}</span>
                <h3 className={styles.cardTitle}>{item.title}</h3>
                <Link className={styles.cta} href={item.href}>
                  {item.ctaLabel} <span aria-hidden="true">↗</span>
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
