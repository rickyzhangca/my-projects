import { useCallback } from "react";

import type { MossProjectSlide } from "@/lib/moss/moss-project";

import { prefersReducedMotion } from "./moss-world-environment";
import type { MossWorldRefs } from "./moss-world-refs";
import { getMossSlide, getMossStill } from "./moss-world-still";
import type { MossSlideSource } from "./renderer/moss-renderer-types";

const getSelectedSlide = (refs: MossWorldRefs) =>
  getMossSlide(refs.activeIndexRef.current, refs.slideIndicesRef.current);

export const loadSelectedMossVideo = (
  refs: MossWorldRefs,
  lifetime: AbortSignal | null,
  onReady: () => void
) => {
  const slide = getSelectedSlide(refs);
  const cache = refs.videoCacheRef.current;
  if (
    !(refs.rendererRef.current && lifetime) ||
    lifetime.aborted ||
    slide?.kind !== "video" ||
    cache.has(slide.src)
  ) {
    return;
  }
  const video = document.createElement("video");
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.preload = "auto";
  const notifySelected = () => {
    if (getSelectedSlide(refs) === slide) {
      onReady();
    }
  };
  video.addEventListener("loadeddata", notifySelected, { signal: lifetime });
  video.addEventListener("canplay", notifySelected, { signal: lifetime });
  cache.set(slide.src, video);
  video.src = slide.src;
};

/** What the screen draws for a project's slide, from whatever has loaded. */
export const getMossSlideSource = (
  refs: MossWorldRefs,
  projectIndex: number,
  slide: MossProjectSlide
): MossSlideSource => {
  const still = getMossStill(slide);
  return {
    image: (still && refs.imageCacheRef.current.get(still)) || null,
    project: projectIndex,
    video:
      slide.kind === "video"
        ? (refs.videoCacheRef.current.get(slide.src) ?? null)
        : null,
  };
};

/** Puts a slide on the screen, and the one it pages away from beside it. */
export const showMossMedia = (
  refs: MossWorldRefs,
  current: MossSlideSource,
  previous: MossSlideSource | null
) => {
  refs.screenProjectsRef.current = [
    current.project,
    previous?.project ?? current.project,
  ];
  refs.rendererRef.current?.setActiveMedia(current, previous);
};

export const useMossMedia = (refs: MossWorldRefs) => {
  const pushActiveMedia = useCallback(() => {
    const renderer = refs.rendererRef.current;
    const slide = getSelectedSlide(refs);
    // A swipe in progress owns the screen until the finger lets go.
    if (!(renderer && slide) || refs.swipeRef.current.active) {
      return;
    }
    const source = getMossSlideSource(refs, refs.activeIndexRef.current, slide);
    const presented = refs.presentedSlideRef.current;
    const playable =
      source.video &&
      source.video.readyState >= 2 &&
      source.video.videoWidth > 0;
    if (!(source.image || playable)) {
      // Keep the last screen until the selected slide can actually be drawn.
      if (!presented) {
        showMossMedia(refs, source, null);
      }
      return;
    }
    if (
      presented?.slide === slide &&
      presented.source.image === source.image &&
      presented.source.video === source.video
    ) {
      return;
    }
    if (presented?.slide !== slide) {
      const direction = refs.pendingSlideDirectionRef.current;
      const animate = presented && direction !== 0 && !prefersReducedMotion();
      refs.previousSlideSourceRef.current = animate ? presented.source : null;
      refs.slideMixRef.current = animate ? 0 : 1;
      refs.slideFromRef.current = 0;
      refs.slideDirRef.current = animate ? direction : 0;
      refs.slideAnimStartRef.current = animate ? performance.now() : null;
    }
    refs.presentedSlideRef.current = { slide, source };
    showMossMedia(refs, source, refs.previousSlideSourceRef.current);
  }, [refs]);

  const syncVideoPlayback = useCallback((): boolean => {
    const activeSlide = getSelectedSlide(refs);
    let playing = false;
    for (const [src, video] of refs.videoCacheRef.current) {
      if (activeSlide?.kind === "video" && activeSlide.src === src) {
        if (video.paused) {
          video.play().catch(() => undefined);
        }
        playing = !(video.paused || video.ended) && video.readyState >= 2;
      } else if (!video.paused) {
        video.pause();
      }
    }
    return playing;
  }, [refs]);
  return { pushActiveMedia, syncVideoPlayback };
};

/** Stops and empties the cached videos and frees the decoded stills. */
export const releaseMossMedia = (
  imageCache: Map<string, HTMLImageElement | ImageBitmap>,
  videoCache: Map<string, HTMLVideoElement>
) => {
  for (const video of videoCache.values()) {
    video.pause();
    video.removeAttribute("src");
    video.load();
  }
  videoCache.clear();
  for (const image of imageCache.values()) {
    if ("close" in image) {
      image.close();
    }
  }
  imageCache.clear();
};
