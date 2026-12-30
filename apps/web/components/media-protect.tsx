"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

const MEDIA_SELECTOR =
  "img, video, picture, .hero, .hero-media, .hero-shade, .hidi-ad-reel, .hidi-collection-card, .portrait-gallery__frame, .pdp-gallery, .product-art, .editorial-card, [role=dialog]";

function protectVideoElement(video: HTMLVideoElement) {
  if (video.dataset.hidiProtected === "true") return;
  video.dataset.hidiProtected = "true";
  video.setAttribute("controlsList", "nodownload noplaybackrate noremoteplayback");
  video.disablePictureInPicture = true;
  if ("disableRemotePlayback" in video) {
    (video as HTMLVideoElement & { disableRemotePlayback?: boolean }).disableRemotePlayback = true;
  }
  video.draggable = false;
}

function sweepProtectedMedia(root: ParentNode) {
  root.querySelectorAll<HTMLVideoElement>("video").forEach(protectVideoElement);
  root.querySelectorAll<HTMLImageElement>("img").forEach((img) => {
    img.draggable = false;
  });
}

export function MediaProtect() {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname.startsWith("/admin")) return;

    const isProtectedMediaTarget = (target: EventTarget | null) =>
      target instanceof Element && Boolean(target.closest(MEDIA_SELECTOR));

    const preventIfMedia = (event: Event) => {
      if (isProtectedMediaTarget(event.target)) {
        event.preventDefault();
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "s") {
        event.preventDefault();
      }
    };

    const onVideoEvent = (event: Event) => {
      if (event.target instanceof HTMLVideoElement) {
        protectVideoElement(event.target);
      }
    };

    sweepProtectedMedia(document);

    const observer = typeof MutationObserver !== "undefined"
      ? new MutationObserver((mutations) => {
          for (const mutation of mutations) {
            for (const node of mutation.addedNodes) {
              if (!(node instanceof Element)) continue;
              if (node instanceof HTMLVideoElement) protectVideoElement(node);
              else if (node instanceof HTMLImageElement) node.draggable = false;
              else sweepProtectedMedia(node);
            }
          }
        })
      : null;

    if (observer && document.body) {
      observer.observe(document.body, { childList: true, subtree: true });
    }

    document.addEventListener("contextmenu", preventIfMedia, true);
    document.addEventListener("dragstart", preventIfMedia, true);
    document.addEventListener("selectstart", preventIfMedia, true);
    document.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("play", onVideoEvent, true);
    document.addEventListener("loadedmetadata", onVideoEvent, true);

    return () => {
      observer?.disconnect();
      document.removeEventListener("contextmenu", preventIfMedia, true);
      document.removeEventListener("dragstart", preventIfMedia, true);
      document.removeEventListener("selectstart", preventIfMedia, true);
      document.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("play", onVideoEvent, true);
      document.removeEventListener("loadedmetadata", onVideoEvent, true);
    };
  }, [pathname]);

  return null;
}
