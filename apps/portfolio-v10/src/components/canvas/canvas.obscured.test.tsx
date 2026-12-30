import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";

import { initialItems } from "@/scenes/home-scene";

import { Canvas } from "./canvas";
import { resetTransform } from "./canvas-test-support";

vi.mock("react-zoom-pan-pinch", async () => {
  const { zoomPanMock } = await import("./canvas-test-support");
  return zoomPanMock;
});
vi.mock("@/lib/canvas/auto-pan", async (original) => {
  const actual = await original<typeof import("@/lib/canvas/auto-pan")>();
  return {
    ...actual,
    getAutoPanTarget: vi.fn(actual.getAutoPanTarget),
    getSwagStackAutoPanTarget: vi.fn(actual.getSwagStackAutoPanTarget),
  };
});
vi.mock("./canvas-item", async () => {
  const { canvasItemMock } = await import("./canvas-test-support");
  return { CanvasItemRenderer: canvasItemMock.CanvasItemRenderer };
});
vi.mock("./controls/canvas-controls", () => ({
  CanvasControls: () => null,
}));
vi.mock("@/components/about/about-modal", async () => {
  const { modalMocks } = await import("./canvas-test-support");
  return { AboutModal: modalMocks.AboutModal };
});
vi.mock("@/components/resume/resume-modal", async () => {
  const { modalMocks } = await import("./canvas-test-support");
  return { ResumeModal: modalMocks.ResumeModal };
});
vi.mock("@/components/articles/article-modal", async () => {
  const { modalMocks } = await import("./canvas-test-support");
  return { ArticleModal: modalMocks.ArticleModal };
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  resetTransform();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("Canvas interaction contracts", () => {
  it("marks only the time machine car obscured when another item opens, focuses, or drags", () => {
    render(<Canvas initialItems={initialItems} />);
    const timecar = screen.getByTestId("timecar-item");
    const streetmap = screen.getByTestId("streetmap-item");

    expect(timecar.dataset.obscured).toBe("false");
    expect(streetmap.dataset.obscured).toBe("false");

    // Dragging the car itself leaves it unobscured; dragging another item obscures it.
    fireEvent.mouseDown(screen.getByText("Drag timecar-item"));

    expect(timecar.dataset.obscured).toBe("false");

    fireEvent.mouseUp(screen.getByText("Drag timecar-item"));
    fireEvent.mouseDown(screen.getByText("Drag streetmap-item"));

    expect(timecar.dataset.obscured).toBe("true");
    expect(streetmap.dataset.obscured).toBe("false");

    fireEvent.mouseUp(screen.getByText("Drag streetmap-item"));

    expect(timecar.dataset.obscured).toBe("false");

    // Focusing the street map or expanding a stack obscures the car.
    fireEvent.click(screen.getByText("streetmap-item"));

    expect(timecar.dataset.obscured).toBe("true");

    fireEvent.keyDown(window, { key: "Escape" });

    expect(timecar.dataset.obscured).toBe("false");

    fireEvent.click(screen.getByText("swag-stack"));

    expect(timecar.dataset.obscured).toBe("true");

    fireEvent.keyDown(window, { key: "Escape" });

    expect(timecar.dataset.obscured).toBe("false");
  });
});
