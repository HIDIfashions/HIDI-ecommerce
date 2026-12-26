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
    videoUrl: "/api/hidi/hero-asset/brand/hero/media/20261011/1791716760991-e92e5c8a-9f8a-46d9-8cad-c6ba3cd9e0cb.mp4",
    eyebrow: "DAILY DOSE",
    title: "Everyday Kurta Sets",
    ctaLabel: "Shop Daily Dose",
    href: "/collections/casual-wear",
  },
  {
    id: "ad-video-5",
    videoUrl: "/media-performance/assets/hero-av1-b8ce8a98433c0031-1920.mp4",
    eyebrow: "TWIN TALES",
    title: "Co-ord & Kurta Stories",
    ctaLabel: "Shop Twin Tales",
    href: "/collections/twin-tales",
  },
  {
    id: "ad-video-4",
    videoUrl: "/assets/video/hidi-hero-desktop-luminous-v1.mp4",
    eyebrow: "ANANYA\u2019S CLOSET",
    title: "Crafted to Move With You",
    ctaLabel: "Shop Ananya\u2019s Closet",
    href: "/collections/ananyas-pick",
  },
  {
    id: "ad-video-3",
    videoUrl: "/media-performance/assets/hero-av1-8774287eb27ac5cd-1280.mp4",
    eyebrow: "PRETTY LITTLE PLANS",
    title: "Occasion Ready Sets",
    ctaLabel: "Shop Pretty Little Plans",
    href: "/collections/occasional-wear",
  },
  {
    id: "ad-video-2",
    videoUrl: "/video/discover-hidi.mp4",
    eyebrow: "CHILL VIBES",
    title: "Effortless Workwear",
    ctaLabel: "Shop Chill Vibes",
    href: "/collections/work-wear",
  },
];

export function EditorialAdReels() {
  const [items, setItems] = useState<readonly AdReelItem[] | null>(null);
  const [unmutedId, setUnmutedId] = useState<string | null>(null);
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});

  useEffect(() => {
    let active = true;
    fetch("/api/hidi/landing-media-config", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        if (Array.isArray(data?.adVideos?.items) && data.adVideos.items.length === 5) {
          setItems(data.adVideos.items);
        } else {
          setItems(DEFAULT_REELS);
        }
      })
      .catch(() => {
        if (active) setItems(DEFAULT_REELS);
      });
    return () => { active = false; };
  }, []);

  const toggleSound = (id: string) => {
    if (!items) return;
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
        {items ? items.map((item, idx) => {
          const isUnmuted = unmutedId === item.id;
          const videoSrc = item.videoUrl.includes("#") ? item.videoUrl : `${item.videoUrl}#t=0.01`;
          return (
            <article className={styles.card} key={item.id}>
              <video
                ref={(el) => { videoRefs.current[item.id] = el; }}
                src={videoSrc}
                muted={!isUnmuted}
                autoPlay
                loop
                playsInline
                preload="auto"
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
        }) : Array.from({ length: 5 }, (_, idx) => (
          <article className={styles.card} key={`loading-${idx}`} aria-hidden="true" />
        ))}
      </div>
    </section>
  );
}
