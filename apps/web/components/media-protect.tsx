"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

const MEDIA_SELECTOR =
  "img, video, picture, .hero-media, .hidi-ad-reel, .portrait-gallery__frame, .pdp-gallery, .product-art";

function protectVideoElement(video: HTMLVideoElement) {
  if (video.dataset.hidiProtected === "true") return;
  video.dataset.hidiProtected = "true";
  video.setAttribute("controlsList", "nodownload noplaybackrate");
  video.disablePictureInPicture = true;
  if ("disableRemotePlayback" in video) {
    (video as HTMLVideoElement & { disableRemotePlayback?: boolean }).disableRemotePlayback = true;
  }
  video.draggable = false;
}

export function MediaProtect() {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname.startsWith("/admin")) return;

    const isProtectedMediaTarget = (target: EventTarget | null) =>
      target instanceof Element && Boolean(target.closest(MEDIA_SELECTOR));

    const onContextMenu = (event: MouseEvent) => {
      if (isProtectedMediaTarget(event.target)) {
        event.preventDefault();
      }
    };

    const onDragStart = (event: DragEvent) => {
      if (isProtectedMediaTarget(event.target)) {
        event.preventDefault();
      }
    };

    const onVideoEvent = (event: Event) => {
      if (event.target instanceof HTMLVideoElement) {
        protectVideoElement(event.target);
      }
    };

    document.querySelectorAll<HTMLVideoElement>("video").forEach(protectVideoElement);
    document.querySelectorAll<HTMLImageElement>("img").forEach((img) => {
      img.draggable = false;
    });

    document.addEventListener("contextmenu", onContextMenu, true);
    document.addEventListener("dragstart", onDragStart, true);
    document.addEventListener("play", onVideoEvent, true);
    document.addEventListener("loadedmetadata", onVideoEvent, true);

    return () => {
      document.removeEventListener("contextmenu", onContextMenu, true);
      document.removeEventListener("dragstart", onDragStart, true);
      document.removeEventListener("play", onVideoEvent, true);
      document.removeEventListener("loadedmetadata", onVideoEvent, true);
    };
  }, [pathname]);

  return null;
}
