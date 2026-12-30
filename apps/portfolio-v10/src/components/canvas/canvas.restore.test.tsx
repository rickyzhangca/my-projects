import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { createStore, Provider } from "jotai";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";

import { fanConfigAtom } from "@/context/atoms";
import {
  getAutoPanTarget,
  getSwagStackAutoPanTarget,
} from "@/lib/canvas/auto-pan";
import { createMockSwagStack } from "@/test-utils/test-helpers";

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
  it("restores focused cards and keeps Escape priority on expanded stacks", () => {
    const streetmap = streetmapItem();
    render(<Canvas initialItems={[streetmap, stack()]} />);
    pan();
    fireEvent.click(screen.getByText(streetmap.id));
    settle();

    expect(screen.getByTestId(streetmap.id).dataset.focused).toBe("true");

    fireEvent.click(screen.getByText("stack"));
    settle();

    expect(screen.getByTestId("stack").dataset.expanded).toBe("true");

    fireEvent.keyDown(window, { key: "Escape" });
    settle();

    expect(screen.getByTestId("stack").dataset.expanded).toBe("false");
    expect(screen.getByTestId(streetmap.id).dataset.focused).toBe("true");

    fireEvent.keyDown(window, { key: "Escape" });
    // The street map folds first; the camera returns 320ms later.
    settle();
    settle();
    settle();

    expect(screen.getByTestId(streetmap.id).dataset.focused).toBe("false");
    expect(transform.current).toEqual(changedViewport);

    fireEvent.click(screen.getByText(streetmap.id));
    settle();
    fireEvent.click(screen.getByText(streetmap.id));
    settle();
    settle();
    settle();

    expect(transform.current).toEqual(changedViewport);
  });
  it("uses the current fan configuration, including swag geometry", () => {
    const store = createStore();
    const swag = createMockSwagStack("swag", 1800, 800);
    render(
      <Provider store={store}>
        <Canvas initialItems={[stack(), swag]} />
      </Provider>
    );
    const nextConfig = { ...store.get(fanConfigAtom), expandGapPx: 50 };
    act(() => store.set(fanConfigAtom, nextConfig));
    fireEvent.click(screen.getByText("stack"));

    expect(vi.mocked(getAutoPanTarget).mock.calls.at(-1)?.[1]).toEqual(
      nextConfig
    );

    fireEvent.click(screen.getByText("swag"));

    expect(vi.mocked(getSwagStackAutoPanTarget).mock.calls.at(-1)?.[4]).toEqual(
      nextConfig
    );
  });

  it("restores the viewport on Escape and ignores cancelled outside gestures", () => {
    render(<Canvas initialItems={[stack()]} />);
    pan();
    fireEvent.click(screen.getByText("stack"));
    settle();

    expect(screen.getByTestId("stack").dataset.expanded).toBe("true");

    fireEvent.pointerDown(document.body, {
      button: 0,
      clientX: 10,
      clientY: 10,
      pointerId: 1,
    });
    fireEvent.pointerCancel(document.body, { pointerId: 1 });
    fireEvent.pointerUp(document.body, {
      clientX: 10,
      clientY: 10,
      pointerId: 1,
    });

    expect(screen.getByTestId("stack").dataset.expanded).toBe("true");

    fireEvent.keyDown(window, { key: "Escape" });
    settle();

    expect(screen.getByTestId("stack").dataset.expanded).toBe("false");
    expect(transform.current).toEqual(changedViewport);
  });
});
