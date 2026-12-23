import { Suspense } from "react";

import { CanvasCloseButton } from "./canvas-close-button";
import { CanvasExperienceNotice } from "./canvas-experience-notice";
import { CanvasControls } from "./canvas-lazy";
import type { CanvasSceneState } from "./canvas-scene-view";
import { CanvasToolbarFrame } from "./canvas-toolbar-frame";

/**
 * The fixed controls over the scene: the desktop toolbar, the experience
 * notice and the touch Close button.
 */
export const renderCanvasChrome = ({
  controlsHidden,
  entrance,
  handleCloseClick,
  isContentOpen,
  isCoarsePointer,
  lightweight,
  lightingMode,
  session,
  showCloseButton,
  toolbarHiddenBy,
}: CanvasSceneState) => (
  <>
    {lightweight ? null : (
      <CanvasToolbarFrame
        hidden={controlsHidden === true}
        inert={
          entrance === "waiting" ||
          isContentOpen ||
          session.mossWorldOpen === true
        }
        isMapReturn={toolbarHiddenBy === "map"}
        isTimeMachineOpen={session.timeMachineOpen === true}
      >
        <Suspense fallback={null}>
          <CanvasControls />
        </Suspense>
      </CanvasToolbarFrame>
    )}
    <CanvasExperienceNotice
      entrance={entrance}
      hidden={controlsHidden || session.timeMachineOpen === true}
      lightingMode={lightingMode}
      lightweight={lightweight}
    />
    <CanvasCloseButton
      available={isCoarsePointer && entrance === "done"}
      onClick={handleCloseClick}
      show={showCloseButton}
    />
  </>
);
