import { useAtomValue, useStore } from "jotai";
import { type RefObject, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { lampConfigAtom, renderOverlaysAtom } from "@/context/atoms";
import { loadPaperGrain } from "@/lib/paper-grain";
import { hasRenderOverlay } from "@/lib/render-pass";

import { runDeskShadowPlane } from "../desk/desk-shadow-plane";
import { RenderOverlay } from "../render-lab/render-overlay";
import { setLampConfig, wakeLamp } from "./desk-lamp";
import { ROOM_FADE_MS, useRoomDocument } from "./desk-lamp-room-document";
import { drawRoomCanvas, ROOM_CANVAS_SIZE } from "./desk-lamp-room-gradient";
import { useRoomPosition } from "./desk-lamp-room-position";
import { startLampShadows } from "./desk-lamp-shadows";
import { runRoomLight } from "./room-light";

interface DeskLampRoomProps {
  onShadowsCast?: () => void;
  shadowHostRef?: RefObject<HTMLDivElement | null>;
}

export const DeskLampRoom = ({
  onShadowsCast,
  shadowHostRef,
}: DeskLampRoomProps) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lightCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const planeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cameraScaleRef = useRef(1);
  const cameraOriginRef = useRef({ left: 0, top: 0 });
  const [shadowHost, setShadowHost] = useState<HTMLDivElement | null>(
    () => shadowHostRef?.current ?? null
  );
  const planeSettledRef = useRef(!(shadowHostRef?.current ?? null));
  const config = useAtomValue(lampConfigAtom);
  const store = useStore();
  const renderOverlays = useAtomValue(renderOverlaysAtom);
  const onShadowsCastRef = useRef(onShadowsCast);

  useEffect(() => {
    onShadowsCastRef.current = onShadowsCast;
  }, [onShadowsCast]);

  useEffect(() => {
    setShadowHost(shadowHostRef?.current ?? null);
  }, [shadowHostRef]);

  useRoomDocument();

  useEffect(loadPaperGrain, []);

  useEffect(() => {
    setLampConfig(config);
  }, [config]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const draw = () => drawRoomCanvas(canvas, config);
    draw();
    window.addEventListener("resize", draw, { passive: true });
    return () => {
      window.removeEventListener("resize", draw);
    };
  }, [config]);

  useEffect(() => {
    const canvas = lightCanvasRef.current;
    if (!canvas) {
      return;
    }
    return runRoomLight(canvas, config, () => {
      ref.current?.setAttribute("data-lamp-light", "");
    });
  }, [config]);

  useEffect(
    () =>
      startLampShadows(
        () => onShadowsCastRef.current?.(),
        (scale, origin) => {
          cameraScaleRef.current = scale;
          cameraOriginRef.current = origin;
        },
        () => planeSettledRef.current
      ),
    []
  );

  useEffect(() => {
    const canvas = planeCanvasRef.current;
    if (!(shadowHost && canvas)) {
      planeSettledRef.current = true;
      wakeLamp();
      return;
    }
    planeSettledRef.current = false;
    return runDeskShadowPlane(
      canvas,
      store,
      () => cameraScaleRef.current,
      () => cameraOriginRef.current,
      () => {
        planeSettledRef.current = true;
        wakeLamp();
      }
    );
  }, [shadowHost, store]);

  useRoomPosition(ref, canvasRef);

  return (
    <>
      {shadowHost
        ? createPortal(
            <canvas
              className="pointer-events-none absolute inset-0 h-full w-full"
              data-glass-skip=""
              ref={planeCanvasRef}
            />,
            shadowHost
          )
        : null}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-40 overflow-hidden opacity-0 transition-opacity"
        data-glass-skip=""
        data-lamp-room=""
        ref={ref}
        style={{ transitionDuration: `${ROOM_FADE_MS}ms` }}
      >
        <canvas
          className="absolute"
          height={ROOM_CANVAS_SIZE}
          ref={canvasRef}
          style={{ willChange: "transform" }}
          width={ROOM_CANVAS_SIZE}
        />
        <canvas
          className="absolute inset-0 h-full w-full"
          ref={lightCanvasRef}
          style={{ imageRendering: "pixelated" }}
        />
      </div>
      {hasRenderOverlay(renderOverlays) ? (
        <RenderOverlay overlays={renderOverlays} />
      ) : null}
    </>
  );
};
