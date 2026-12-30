import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";

import { getCanvasLayout } from "@/lib/canvas/canvas-layout";

import { Canvas } from "./canvas";
import { streetmapItem } from "./canvas-scene-fixtures";
import {
  changedViewport,
  pan,
  resetTransform,
  settle,
  stack,
  transform,
} from "./canvas-test-support";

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

// The Close button's face is a chunk of its own, slow to load on a busy
// machine: not something for each test's own time to wait for.
beforeAll(() => import("./canvas-close-face"), 30_000);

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
  describe("Canvas on touch screens", () => {
    const originalMatchMedia = window.matchMedia;
    // The button's glass loads on demand.
    const loadCloseFace = () =>
      act(async () => {
        await vi.dynamicImportSettled();
      });

    beforeEach(() => {
      window.matchMedia = vi.fn(() => ({
        addEventListener: vi.fn(),
        matches: true,
        removeEventListener: vi.fn(),
      })) as unknown as typeof window.matchMedia;
    });

    afterEach(() => {
      window.matchMedia = originalMatchMedia;
    });

    it("offers a close button, since touch has no Escape key", async () => {
      render(<Canvas initialItems={[stack()]} />);

      expect(screen.queryByRole("button", { name: "Close" })).toBeNull();

      pan();
      fireEvent.click(screen.getByText("stack"));
      settle();

      expect(screen.getByTestId("stack").dataset.expanded).toBe("true");

      act(() => {
        vi.advanceTimersByTime(400);
      });
      await loadCloseFace();
      fireEvent.click(screen.getByRole("button", { name: "Close" }));
      settle();

      expect(screen.getByTestId("stack").dataset.expanded).toBe("false");
      // The camera returns to where the visitor left it.
      expect(transform.current).toEqual(changedViewport);
    });

    it("ignores the tap's replayed click landing on the Close button as it appears", async () => {
      render(<Canvas initialItems={[stack()]} />);
      fireEvent.click(screen.getByText("stack"));
      await loadCloseFace();
      fireEvent.click(screen.getByRole("button", { name: "Close" }));

      expect(screen.getByTestId("stack").dataset.expanded).toBe("true");
    });

    it("keeps cards from being dragged so swipes always pan", () => {
      render(<Canvas initialItems={[stack()]} />);

      expect(screen.getByTestId("stack").dataset.dragDisabled).toBe("true");
    });

    it("lets a mouse drag cards", () => {
      window.matchMedia = vi.fn(() => ({
        addEventListener: vi.fn(),
        matches: false,
        removeEventListener: vi.fn(),
      })) as unknown as typeof window.matchMedia;
      render(<Canvas initialItems={[stack()]} />);

      expect(screen.getByTestId("stack").dataset.dragDisabled).toBe("false");
    });

    it("pans vertically only in the single-column layout, except around a focused card", () => {
      const streetmap = streetmapItem();
      render(
        <Canvas
          initialItems={[streetmap, stack()]}
          layout={getCanvasLayout(390)}
        />
      );

      expect(transform.lockAxisX).toBe(true);

      fireEvent.click(screen.getByText("stack"));

      expect(transform.lockAxisX).toBe(true);

      fireEvent.keyDown(window, { key: "Escape" });
      settle();
      fireEvent.click(screen.getByText(streetmap.id));

      expect(transform.lockAxisX).toBe(false);
    });

    it("ignores sideways wheel and trackpad movement in the single-column layout", () => {
      render(<Canvas initialItems={[stack()]} layout={getCanvasLayout(390)} />);
      fireEvent.wheel(screen.getByText("stack"), { deltaX: 40, deltaY: 25 });

      expect(transform.current.positionX).toBe(0);
      expect(transform.current.positionY).toBe(-25);
    });

    it("stops scrolling at the end of the single column instead of into empty canvas", () => {
      render(<Canvas initialItems={[stack()]} layout={getCanvasLayout(390)} />);
      fireEvent.wheel(screen.getByText("stack"), { deltaY: 5000 });

      // The folder is 100px tall at y=800; the end margin is 48px.
      expect(transform.current.positionY).toBe(window.innerHeight - 48 - 900);

      fireEvent.wheel(screen.getByText("stack"), { deltaY: -9000 });

      expect(transform.current.positionY).toBe(0);
    });
  });
});
