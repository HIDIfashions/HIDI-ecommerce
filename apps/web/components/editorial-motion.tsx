"use client";
import Image from "next/image";
import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import styles from "./editorial-motion.module.css";
type Connection = EventTarget & { saveData?: boolean; effectiveType?: string };
function useMotionPreference() {
  const [allowed, setAllowed] = useState(false);
  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const connection = (navigator as Navigator & { connection?: Connection }).connection;
    const update = () => setAllowed(!media.matches && !connection?.saveData && !/^(slow-)?2g$/.test(connection?.effectiveType ?? ""));
    update(); media.addEventListener("change", update); connection?.addEventListener("change", update);
    return () => { media.removeEventListener("change", update); connection?.removeEventListener("change", update); };
  }, []);
  return allowed;
}
/** Only supply a licensed HIDI campaign URL. Ambient photography is not fabric footage. */
export function AmbientHero({ videoSrc }: { videoSrc?: string }) {
  const allowed = useMotionPreference();
  const mediaRef = useRef<HTMLDivElement>(null), videoRef = useRef<HTMLVideoElement>(null);
  const [paused, setPaused] = useState(false), [visible, setVisible] = useState(true), [pageVisible, setPageVisible] = useState(true);
  const [loadVideo, setLoadVideo] = useState(false), [playing, setPlaying] = useState(false), [failed, setFailed] = useState(false);
  const source = videoSrc && (/^\/(?!\/)/.test(videoSrc) || /^https:\/\//.test(videoSrc)) ? videoSrc : undefined;
  const running = allowed && !paused && visible && pageVisible;
  useEffect(() => {
    const onVisibility = () => setPageVisible(!document.hidden);
    onVisibility(); document.addEventListener("visibilitychange", onVisibility);
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.05 });
    if (mediaRef.current) observer.observe(mediaRef.current);
    return () => { observer.disconnect(); document.removeEventListener("visibilitychange", onVisibility); };
  }, []);
  useEffect(() => {
    if (!running || !source || failed || loadVideo) return;
    const timer = window.setTimeout(() => setLoadVideo(true), 650);
    return () => window.clearTimeout(timer);
  }, [running, source, failed, loadVideo]);
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !loadVideo || failed) return;
    if (!running) { video.pause(); return; }
    video.muted = true; void video.play().catch(() => setPlaying(false));
  }, [running, loadVideo, failed]);
  return <>
    <div ref={mediaRef} className={styles.media} data-hidi-campaign data-motion={running ? "running" : "paused"} data-video-playing={playing && !failed}>
      <Image src="/brand/hidi-hero-green-garden-fullbody.webp" alt="HIDI garden campaign, full-length Indian wear styling" fill priority sizes="100vw" className={styles.poster} />
      {source && !failed && <video ref={videoRef} className={styles.video} src={loadVideo ? source : undefined} muted loop playsInline preload="none" controlsList="nodownload noplaybackrate" disablePictureInPicture disableRemotePlayback aria-hidden="true" tabIndex={-1} onContextMenu={e => e.preventDefault()} onPlaying={() => setPlaying(true)} onError={() => { setFailed(true); setPlaying(false); }} />}
    </div>
    {allowed && <button type="button" className={styles.motionControl} data-hidi-motion-control onClick={() => setPaused(value => !value)} aria-label={paused ? "Play ambient motion" : "Pause ambient motion"} aria-pressed={paused}>{paused ? <Play size={15} aria-hidden="true" /> : <Pause size={15} aria-hidden="true" />}<span>Motion {paused ? "off" : "on"}</span></button>}
  </>;
}
const announcements = [
  { kind: "text", lead: "Flat 15% OFF on All Storefront Styles", badge: "Auto Applied" },
  { kind: "text", lead: "Earn 2 Reward Points on Every ₹100 Spent", badge: "1 Point = ₹1" },
  { kind: "silver", badge: "Silver Coin Rewards" },
  { kind: "text", lead: "Flat ₹250 OFF on Your First Order", badge: "Use Code: WELCOME250" },
  { kind: "text", lead: "Free Delivery on Orders Above ₹3,000", badge: "Free Shipping ₹3,000+" },
] as const;

export function AnnouncementTicker() {
  const allowed = useMotionPreference();
  const [paused, setPaused] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  useEffect(() => {
    const sync = () => setPageVisible(!document.hidden);
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);
  const scrolling = allowed;
  const active = scrolling && !paused && !interacting && pageVisible;

  const renderItems = (hidden = false) => (
    <div className={styles.marqueeGroup} aria-hidden={hidden || undefined}>
      {announcements.map((item, i) => (
        <span key={i} className={styles.marqueeItem}>
          <span className={styles.marqueeGem} aria-hidden="true">✦</span>
          {item.kind === "silver" ? (
            <span>
              Shop above ₹5,000 &amp; earn <strong className={styles.marqueeBadge}>2g Silver Coin</strong>{" "}
              <span className={styles.marqueeGem} aria-hidden="true">✦</span>{" "}
              Shop above ₹10,000 &amp; earn <strong className={styles.marqueeBadge}>5g Silver Coin</strong>{" "}
              <span className={styles.marqueeGem} aria-hidden="true">✦</span>{" "}
              Shop above ₹15,000 &amp; earn <strong className={styles.marqueeBadge}>10g Silver Coin</strong>
            </span>
          ) : (
            <span>{item.lead}</span>
          )}
          <span className={styles.marqueeSep} aria-hidden="true">|</span>
          <strong className={styles.marqueeBadge}>{item.badge}</strong>
        </span>
      ))}
    </div>
  );

  return (
    <div
      className={styles.announcement}
      role="region"
      aria-label="HIDI shopping services"
      data-marquee-running={active ? "true" : "false"}
      onMouseEnter={() => setInteracting(true)}
      onMouseLeave={() => setInteracting(false)}
      onFocusCapture={() => setInteracting(true)}
      onBlurCapture={() => setInteracting(false)}
    >
      <div className={styles.marqueeViewport}>
        <div
          className={scrolling ? `${styles.marqueeTrack} ${styles.marqueeAnimated}` : styles.marqueeTrack}
          style={scrolling && !active ? { animationPlayState: "paused" } : undefined}
        >
          {renderItems(false)}
          {renderItems(true)}
        </div>
      </div>
      {allowed && (
        <button
          type="button"
          className={styles.announcementToggle}
          onClick={() => setPaused((value) => !value)}
          aria-label={paused ? "Play announcements" : "Pause announcements"}
          aria-pressed={paused}
        >
          {paused ? <Play size={12} aria-hidden="true" /> : <Pause size={12} aria-hidden="true" />}
        </button>
      )}
    </div>
  );
}
