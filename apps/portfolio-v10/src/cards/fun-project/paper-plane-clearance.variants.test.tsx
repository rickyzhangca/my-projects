import { act, render } from "@testing-library/react";
import { createStore, Provider } from "jotai";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { DesktopCanvasContentProvider } from "@/components/canvas/desktop-canvas-content";
import { FunProjectGroup } from "@/components/groups/fun-project/fun-project-group";
import { paperPlaneVariantAtom, planeClearanceAtom } from "@/context/atoms";
import { createMockFunStack } from "@/test-utils/test-helpers";

import { measurePlaneClearance } from "./paper-plane-clearance";
import { createScene } from "./paper-plane-clearance-test-helpers";

describe("paper plane hover and variant clearance", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("clears both higher and lower items overlapping the unfolded flat sheet in sheet mode", () => {
    const planeEl = createScene(6, [
      { id: "lower", rect: new DOMRect(620, 430, 160, 120), zIndex: 1 },
      { id: "far", rect: new DOMRect(1200, 900, 160, 160), zIndex: 9 },
    ]);
    const { offsets } = measurePlaneClearance(planeEl, "basic-dart", "sheet");

    expect(offsets.has("lower")).toBe(true);
    expect(offsets.has("far")).toBe(false);
  });

  it("raises the plane and applies morph repulsion when switching variants", () => {
    vi.useFakeTimers();
    const store = createStore();
    const onBringToFront = vi.fn();
    render(
      <Provider store={store}>
        <DesktopCanvasContentProvider>
          <FunProjectGroup
            dragDisabled={false}
            item={createMockFunStack("fun-projects-stack")}
            onBringToFront={onBringToFront}
            onPositionUpdate={vi.fn()}
            repulsionOffset={{ x: 0, y: 0 }}
            scale={1}
          />
        </DesktopCanvasContentProvider>
      </Provider>
    );

    expect(store.get(planeClearanceAtom)).toBeNull();

    act(() => store.set(paperPlaneVariantAtom, "basic-dart"));

    expect(store.get(planeClearanceAtom)?.kind).toBe("morph");
    expect(onBringToFront).toHaveBeenCalledOnce();

    act(() => {
      vi.advanceTimersByTime(500);
    });

    expect(store.get(planeClearanceAtom)).toBeNull();
  });
});
