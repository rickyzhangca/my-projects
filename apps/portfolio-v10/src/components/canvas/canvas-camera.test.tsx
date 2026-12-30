import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vite-plus/test";

import { CanvasCamera } from "./canvas-camera";

const wrapper = vi.hoisted(() => ({ renders: 0 }));

vi.mock("react-zoom-pan-pinch", () => ({
  TransformWrapper: ({ children }: { children: React.ReactNode }) => {
    wrapper.renders += 1;
    return children;
  },
}));

const camera = (content: string, positionX = 0, isPanDisabled = false) => (
  <CanvasCamera
    initialViewport={{ positionX, positionY: 0, scale: 1 }}
    isCoarsePointer={false}
    isPanDisabled={isPanDisabled}
    lockAxisX={false}
  >
    {content}
  </CanvasCamera>
);

it("renders the zoom library again only for a setting it can act on", () => {
  const { rerender } = render(camera("closed"));
  rerender(camera("open", 40));

  expect(screen.getByText("open")).toBeDefined();
  expect(wrapper.renders).toBe(1);

  rerender(camera("open", 40, true));

  expect(wrapper.renders).toBe(2);
});
