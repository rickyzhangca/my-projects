import { useEffect, useRef, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router";

import alloFontUrl from "@/assets/fonts/allo/allo-latin-variable.woff2?url";
import { CanvasSessionContext, getOpenItem } from "@/context/canvas-session";
import { SITE_DESCRIPTION, SITE_TITLE } from "@/lib/site";

import "../index.css";
import { FirstDesk } from "./first-desk";
import { useRootArticles } from "./root-articles";
import { renderRootCanvas } from "./root-canvas";
import { useRootLoader } from "./root-loader";
import { PortfolioLoading } from "./root-loading";
import { useRootMossWorld } from "./root-moss";
import { renderRootOverlays } from "./root-overlays";
import { useRootSession } from "./root-session";
import { useRootTimeMachine } from "./root-time-machine";

export { ErrorBoundary } from "./root-error";
export { Layout } from "./root-layout";

export function links() {
  return [
    {
      as: "font",
      crossOrigin: "anonymous" as const,
      href: alloFontUrl,
      rel: "preload",
      type: "font/woff2",
    },
  ];
}

// Fallback for routes without their own meta, such as the SPA shell.
export function meta() {
  return [
    { title: SITE_TITLE },
    { content: SITE_DESCRIPTION, name: "description" },
  ];
}

export default function Root() {
  const location = useLocation();
  const navigate = useNavigate();
  const [hasCanvas, setHasCanvas] = useState<boolean>(false);
  const canvasWindowRef = useRef<HTMLDivElement>(null);
  const openItemId =
    location.pathname === "/" ? getOpenItem(location.state) : null;
  const {
    articleLocales,
    articleOpen,
    handleItemOpened,
    openArticle,
    restoreArticleFocus,
    source,
    suppressArticleFocusRing,
  } = useRootArticles(location, navigate, hasCanvas);

  useEffect(() => {
    if (location.pathname === "/") {
      setHasCanvas(true);
    }
  }, [location.pathname]);
  // The placeholder stays until the canvas starts its entrance, then fades.
  const { handleCanvasEntrance, loader } = useRootLoader();

  const {
    TimeMachine,
    handleTimeMachineApproaching,
    handleTimeMachineClosed,
    handleTimeMachineLanding,
    isTimeMachineLanding,
    isTimeMachineOpen,
    isTimeMachineReturning,
    openTimeMachine,
  } = useRootTimeMachine();
  const {
    MossWorld,
    handleMossAscentComplete,
    handleMossDescentStart,
    handleMossRequestClose,
    mossDeskState,
    mossWorldState,
    openMossWorld,
  } = useRootMossWorld();

  const showCanvas = location.pathname === "/" || articleOpen;
  const showTimeMachine =
    isTimeMachineOpen && TimeMachine !== null && location.pathname === "/";
  const showMossWorld =
    mossWorldState !== null && MossWorld !== null && location.pathname === "/";
  const mossHoldsDesk =
    mossDeskState !== null && MossWorld !== null && location.pathname === "/";
  const mossCoversDesk = showMossWorld && mossWorldState?.phase === "open";
  const session = useRootSession({
    articleLocales,
    articleOpen,
    handleCanvasEntrance,
    handleItemOpened,
    hasCanvas,
    isTimeMachineLanding,
    isTimeMachineReturning,
    mossHidesControls: mossHoldsDesk,
    mossPhase: mossDeskState?.phase,
    openArticle,
    openItemId,
    openMossWorld,
    openTimeMachine,
    restoreArticleFocus,
    showCanvas,
    showMossWorld: mossHoldsDesk,
    showTimeMachine,
    source,
    suppressArticleFocusRing,
  });

  return (
    <CanvasSessionContext.Provider value={session}>
      {/* One element from the first paint until the canvas takes over, so
          the spinner's delay counts from the first paint and never restarts.
          It sits behind the canvas, which stays transparent until its cards
          rise over it; an error screen in the canvas covers it. */}
      {location.pathname === "/" && loader !== "gone" ? (
        <>
          <FirstDesk />
          <PortfolioLoading leaving={loader === "leaving"} />
        </>
      ) : null}
      {hasCanvas
        ? renderRootCanvas({
            articleOpen,
            canvasWindowRef,
            mossCoversDesk,
            showCanvas,
            showMossWorld: mossHoldsDesk,
            showTimeMachine,
          })
        : null}
      {renderRootOverlays({
        canvasWindowRef,
        mossCoversDesk,
        mossHandlers: {
          onAscentComplete: handleMossAscentComplete,
          onDescentStart: handleMossDescentStart,
          onRequestClose: handleMossRequestClose,
        },
        MossWorld,
        mossWorldState,
        showMossWorld,
        showTimeMachine,
        TimeMachine,
        timeMachineHandlers: {
          onApproaching: handleTimeMachineApproaching,
          onClosed: handleTimeMachineClosed,
          onLanding: handleTimeMachineLanding,
        },
      })}
      <Outlet />
    </CanvasSessionContext.Provider>
  );
}
