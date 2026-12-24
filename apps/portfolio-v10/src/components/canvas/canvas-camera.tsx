import {
  createContext,
  memo,
  type ReactNode,
  type Ref,
  useContext,
  useMemo,
  useState,
} from "react";
import {
  type ReactZoomPanPinchProps,
  type ReactZoomPanPinchRef,
  TransformWrapper,
} from "react-zoom-pan-pinch";

import type { ViewportState } from "@/types/canvas";

const SceneContext = createContext<ReactNode>(null);

const Scene = () => useContext(SceneContext);
const scene = <Scene />;

/**
 * `react-zoom-pan-pinch` measures its boxes again whenever its wrapper
 * renders, which lays the whole desk out in the middle of a click. So it
 * renders only when a setting it can act on changes: every object it is given
 * stays the same one, and its children, new with every render of the desk,
 * reach it through a context.
 */
const Wrapper = memo(TransformWrapper);

const OFF = { disabled: true };
const DOUBLE_CLICK_OFF = { disabled: true, mode: "zoomIn" } as const;
// A finger has no empty gutter to grab: swipes must pan from cards too.
const PAN_FROM_ANYWHERE: string[] = [];
const PAN_FROM_THE_DESK = ["no-pan"];

interface CanvasCameraProps extends Pick<
  ReactZoomPanPinchProps,
  "onPanningStop" | "onTransform" | "onZoomStop"
> {
  children: ReactNode;
  /** Where the camera starts; it moves itself from there on. */
  initialViewport: ViewportState;
  isCoarsePointer: boolean;
  isPanDisabled: boolean;
  lockAxisX: boolean;
  ref?: Ref<ReactZoomPanPinchRef>;
}

/** The desk's camera: pans and zooms the `TransformComponent` inside it. */
export const CanvasCamera = ({
  children,
  initialViewport,
  isCoarsePointer,
  isPanDisabled,
  lockAxisX,
  ...handlers
}: CanvasCameraProps) => {
  const [start] = useState(initialViewport);
  const panning = useMemo(
    () => ({
      disabled: isPanDisabled,
      excluded: isCoarsePointer ? PAN_FROM_ANYWHERE : PAN_FROM_THE_DESK,
      lockAxisX,
      velocityDisabled: false,
    }),
    [isCoarsePointer, isPanDisabled, lockAxisX]
  );
  return (
    <SceneContext.Provider value={children}>
      <Wrapper
        {...handlers}
        centerOnInit={false}
        doubleClick={DOUBLE_CLICK_OFF}
        initialPositionX={start.positionX}
        initialPositionY={start.positionY}
        initialScale={1}
        limitToBounds={false}
        maxScale={3}
        minScale={0.3}
        panning={panning}
        pinch={OFF}
        wheel={OFF}
      >
        {scene}
      </Wrapper>
    </SceneContext.Provider>
  );
};
