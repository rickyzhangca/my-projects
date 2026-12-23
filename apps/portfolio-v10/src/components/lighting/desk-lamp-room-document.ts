import { useAtomValue } from "jotai";
import { useEffect, useLayoutEffect } from "react";

import { lightingModeAtom, renderPassAtom } from "@/context/atoms";

import { setLightingMode, setRenderPass } from "./desk-lamp";
import { fallToNight } from "./night-fall";

export const ROOM_FADE_MS = 700;
const DESK_COLOR =
  "color-mix(in oklab, #fff, #080a0e calc(var(--night) * 100%))";

/**
 * What the lamp room sets on the page itself: the lighting mode and render
 * pass on the root element, and the desk colour the body fades to.
 */
export const useRoomDocument = () => {
  const lightingMode = useAtomValue(lightingModeAtom);
  const renderPass = useAtomValue(renderPassAtom);

  useLayoutEffect(() => {
    setLightingMode(lightingMode);
    const root = document.documentElement;
    const wasDay = root.dataset.lighting === "lamp";
    root.classList.toggle("dark", lightingMode === "nocturne");
    root.dataset.lighting = lightingMode;
    if (wasDay && lightingMode === "nocturne") {
      return fallToNight();
    }
  }, [lightingMode]);

  useEffect(
    () => () => {
      const root = document.documentElement;
      root.classList.remove("dark");
      root.dataset.lighting = "off";
      setLightingMode("off");
      setRenderPass("final");
      delete root.dataset.renderPass;
    },
    []
  );

  useLayoutEffect(() => {
    setRenderPass(renderPass);
    const root = document.documentElement;
    if (renderPass === "final") {
      delete root.dataset.renderPass;
    } else {
      root.dataset.renderPass = renderPass;
    }
  }, [renderPass]);

  useEffect(() => {
    const { body } = document;
    const bodyStyle = {
      background: body.style.backgroundColor,
      transition: body.style.transition,
    };
    body.style.transition = `background-color ${ROOM_FADE_MS}ms`;
    const fade = requestAnimationFrame(() => {
      body.style.backgroundColor = DESK_COLOR;
    });
    const settle = window.setTimeout(() => {
      body.style.transition = bodyStyle.transition;
    }, ROOM_FADE_MS + 50);
    return () => {
      cancelAnimationFrame(fade);
      window.clearTimeout(settle);
      body.style.backgroundColor = bodyStyle.background;
      body.style.transition = bodyStyle.transition;
    };
  }, []);
};
