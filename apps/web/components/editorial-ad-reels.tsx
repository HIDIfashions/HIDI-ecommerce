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
  const [loadingIds, setLoadingIds] = useState<Record<string, boolean>>({});
  const [playingIds, setPlayingIds] = useState<Record<string, boolean>>({});
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const cardRefs = useRef<Record<string, HTMLElement | null>>({});
  const userPausedRef = useRef<Record<string, boolean>>({});
  const inViewRef = useRef<Record<string, boolean>>({});
  const fineHover = typeof matchMedia === "function" && matchMedia("(hover: hover) and (pointer: fine)").matches;
  const reducedMotion = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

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

  const activateVideo = (id: string) => {
    setActiveIds((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
    setLoadingIds((prev) => ({ ...prev, [id]: true }));
    window.requestAnimationFrame(() => {
      const video = videoRefs.current[id];
      if (video && video.paused && !document.hidden) {
        video.preload = "auto";
        void video.play().catch(() => {
          setLoadingIds((prev) => ({ ...prev, [id]: false }));
        });
      }
    });
  };

  useEffect(() => {
    const timers = new Map<string, number>();
    const scheduleActivate = (id: string, idx: number) => {
      if (idx === 0) {
        activateVideo(id);
        return;
      }
      const prev = timers.get(id);
      if (prev !== undefined) window.clearTimeout(prev);
      timers.set(
        id,
        window.setTimeout(() => {
          timers.delete(id);
          if (inViewRef.current[id] && !document.hidden && !userPausedRef.current[id]) {
            activateVideo(id);
          }
        }, 900),
      );
    };
    if (typeof IntersectionObserver === "undefined") {
      if (!reducedMotion && !document.hidden) {
        items.forEach((item, idx) => {
          inViewRef.current[item.id] = true;
          if (!userPausedRef.current[item.id]) scheduleActivate(item.id, idx);
        });
      }
      return () => {
        timers.forEach((t) => window.clearTimeout(t));
      };
    }
    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = (entry.target as HTMLElement).dataset.reelId;
          if (!id) continue;
          const idx = items.findIndex((x) => x.id === id);
          const video = videoRefs.current[id];
          if (entry.isIntersecting) {
            setActiveIds((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
            inViewRef.current[id] = true;
            if (!reducedMotion && !document.hidden && !userPausedRef.current[id] && (!video || video.paused)) {
              scheduleActivate(id, idx === -1 ? 1 : idx);
            }
          } else {
            inViewRef.current[id] = false;
            const pending = timers.get(id);
            if (pending !== undefined) {
              window.clearTimeout(pending);
              timers.delete(id);
            }
            if (video && !video.paused) video.pause();
          }
        }
      },
      { rootMargin: "650px 0px", threshold: 0.08 },
    );
    for (const item of items) {
      const card = cardRefs.current[item.id];
      if (card) obs.observe(card);
    }
    const onVis = () => {
      if (document.hidden) {
        timers.forEach((t) => window.clearTimeout(t));
        timers.clear();
        for (const item of items) videoRefs.current[item.id]?.pause();
      } else if (!reducedMotion) {
        items.forEach((item, idx) => {
          if (inViewRef.current[item.id] && !userPausedRef.current[item.id]) scheduleActivate(item.id, idx);
        });
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      obs.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [items, reducedMotion]);

  const toggleSound = (id: string) => {
    const nextId = unmutedId === id ? null : id;
    setUnmutedId(nextId);
    for (const item of items) {
      const video = videoRefs.current[item.id];
      if (!video) continue;
      video.muted = item.id !== nextId;
    }
    if (nextId) {
      userPausedRef.current[nextId] = false;
      activateVideo(nextId);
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
          const isImageCard = /\.(?:jpe?g|png|webp|avif)(?:[?#]|$)/i.test(item.videoUrl);
          if (isImageCard) {
            return (
              <article className={styles.card} key={item.id} data-reel-id={item.id}>
                <img className={styles.poster} src={item.videoUrl} width={540} height={900} alt={item.title || `HIDI spotlight ${idx + 1}`} loading="lazy" decoding="async" draggable={false} />
                <div className={styles.scrim} aria-hidden="true" />
                <div className={styles.body}>
                  <span className={styles.cardEyebrow}>{item.eyebrow}</span>
                  <h3 className={styles.cardTitle}>{item.title}</h3>
                  <Link className={styles.cta} href={item.href}>
                    {item.ctaLabel} <span aria-hidden="true">↗</span>
                  </Link>
                </div>
              </article>
            );
          }
          const isUnmuted = unmutedId === item.id;
          const fallbackPoster = DEFAULT_REELS[idx]?.posterUrl;
          const realPoster = (item.posterUrl && !item.posterUrl.startsWith("/products/") ? item.posterUrl : undefined) || fallbackPoster;
          const videoSrc = realPoster || item.videoUrl.includes("#") ? item.videoUrl : `${item.videoUrl}#t=0.01`;
          const isVisible = Boolean(activeIds[item.id]);
          const isPlaying = Boolean(playingIds[item.id]);
          const markReady = () => setReadyIds((prev) => (prev[item.id] ? prev : { ...prev, [item.id]: true }));
          return (
            <article
              className={styles.card}
              key={item.id}
              data-reel-id={item.id}
              data-playing={isPlaying ? "true" : undefined}
              ref={(el) => { cardRefs.current[item.id] = el; }}
              onPointerEnter={(e) => {
                if (fineHover && !reducedMotion && e.pointerType === "mouse" && !document.hidden && !userPausedRef.current[item.id] && (!videoRefs.current[item.id] || videoRefs.current[item.id]!.paused)) {
                  activateVideo(item.id);
                }
              }}
            >
              {realPoster ? <img className={styles.poster} src={realPoster} width={540} height={900} alt={item.title || `HIDI campaign video ${idx + 1}`} loading="eager" fetchPriority={idx <= 1 ? "high" : undefined} decoding="async" draggable={false} /> : null}
              <video
                ref={(el) => { videoRefs.current[item.id] = el; }}
                src={isVisible ? videoSrc : undefined}
                muted={!isUnmuted}
                loop
                playsInline
                preload={isVisible ? "auto" : "none"}
                controlsList="nodownload noplaybackrate"
                disablePictureInPicture
                disableRemotePlayback
                onContextMenu={(e) => e.preventDefault()}
                data-ready={readyIds[item.id] ? "true" : undefined}
                onLoadedData={(e) => {
                  const v = e.currentTarget;
                  if (!realPoster && v.readyState >= 2 && v.videoWidth > 0) markReady();
                }}
                onTimeUpdate={(e) => {
                  const v = e.currentTarget;
                  if (!v.paused && v.currentTime > 0 && v.videoWidth > 0) markReady();
                }}
                onWaiting={() => setLoadingIds((prev) => ({ ...prev, [item.id]: true }))}
                onPlaying={(e) => {
                  const v = e.currentTarget as HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number };
                  if (typeof v.requestVideoFrameCallback === "function") {
                    v.requestVideoFrameCallback(() => markReady());
                  } else {
                    window.requestAnimationFrame(() => markReady());
                  }
                  setLoadingIds((prev) => ({ ...prev, [item.id]: false }));
                  setPlayingIds((prev) => ({ ...prev, [item.id]: true }));
                }}
                onPause={(e) => {
                  const v = e.currentTarget;
                  if (inViewRef.current[item.id] && !document.hidden) {
                    void v.play().catch(() => {});
                    return;
                  }
                  setLoadingIds((prev) => ({ ...prev, [item.id]: false }));
                  setPlayingIds((prev) => ({ ...prev, [item.id]: false }));
                }}
                onError={() => {
                  setLoadingIds((prev) => ({ ...prev, [item.id]: false }));
                  setPlayingIds((prev) => ({ ...prev, [item.id]: false }));
                }}
                aria-label={item.title || `HIDI campaign video ${idx + 1}`}
                onClick={(e) => {
                  const v = e.currentTarget;
                  if (!isVisible || v.paused) {
                    userPausedRef.current[item.id] = false;
                    activateVideo(item.id);
                  } else {
                    toggleSound(item.id);
                  }
                }}
              >
                <track kind="captions" src="data:text/vtt;charset=utf-8,WEBVTT%0A%0A" srcLang="en" label="English" default />
              </video>
              <div className={styles.scrim} aria-hidden="true" />
              <span className={styles.playBadge} aria-hidden="true">{loadingIds[item.id] ? "Loading…" : "▶ Play"}</span>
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
