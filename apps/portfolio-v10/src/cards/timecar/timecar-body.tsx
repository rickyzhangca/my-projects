import { type RefObject, useContext, useEffect, useMemo, useRef } from "react";

import type { TimecarCardContent } from "@/cards/registry";
import type { CarGlow } from "@/components/lighting/car/car-glow";
import { preloadLampData } from "@/components/lighting/gpu/lamp-data";
import { isLampVisible } from "@/components/lighting/lamp/lamp-shadows";
import {
  LampDeskContext,
  preloadLampTexture,
} from "@/components/lighting/lamp/use-lamp-desk";
import {
  onTimecarPictureWanted,
  putTimecarLayer,
} from "@/lib/time-machine/timecar-picture";
import { tw } from "@/lib/utils";

interface TimecarBodyProps {
  bodyRef: RefObject<HTMLDivElement | null>;
  content: TimecarCardContent;
  glow: CarGlow;
  height: number;
  isDomHidden: boolean;
  isLampOn: boolean;
  onLitFail: () => void;
  onLitReady: () => void;
  parked: boolean;
  width: number;
}

export const TimecarBody = ({
  bodyRef,
  content,
  glow,
  height,
  isDomHidden,
  isLampOn,
  onLitFail,
  onLitReady,
  parked,
  width,
}: TimecarBodyProps) => {
  const desk = useContext(LampDeskContext);
  const imageRef = useRef<HTMLImageElement | null>(null);
  // The photo itself, until the lamp has drawn the car over it.
  useEffect(
    () =>
      onTimecarPictureWanted(() =>
        putTimecarLayer("body", imageRef.current, {
          height,
          left: 0,
          top: 0,
          width,
        })
      ),
    [height, width]
  );
  const maps = useMemo(
    () => ({
      normal: content.normalMap,
      photo: content.image,
      prt: content.prtMap,
      surface: content.surfaceMap,
    }),
    [content.image, content.normalMap, content.prtMap, content.surfaceMap]
  );
  useEffect(() => {
    const element = bodyRef.current;
    if (
      isLampOn &&
      element &&
      isLampVisible(element.getBoundingClientRect(), 0)
    ) {
      preloadLampTexture(maps.photo);
      for (const url of [maps.normal, maps.surface, maps.prt]) {
        preloadLampData(url);
      }
    }
  }, [bodyRef, isLampOn, maps]);
  return (
    <div className="relative h-full w-full" ref={bodyRef}>
      <img
        alt=""
        className={tw(
          "pointer-events-none h-full w-full select-none",
          isDomHidden && "opacity-0"
        )}
        decoding="async"
        draggable={false}
        height={height}
        ref={imageRef}
        sizes={`${width}px`}
        src={content.image}
        srcSet={`${content.image2x} ${width * 2}w, ${content.image} ${width * 3}w`}
        width={width}
      />
      {desk ? (
        <desk.LitCar
          glow={glow}
          maps={maps}
          onFail={onLitFail}
          onReady={onLitReady}
          parked={parked}
        />
      ) : null}
    </div>
  );
};
