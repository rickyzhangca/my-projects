import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { PaperCardProjection } from "./paper-card-projection";
import { props, reducedMotion } from "./paper-card-projection-test-helpers";

vi.mock("motion/react", async () => {
  const { createFramerMotionMock } =
    await import("./paper-card-projection-test-helpers");
  return createFramerMotionMock();
});

vi.mock("@/components/lighting/paper/lit-paper", () => ({
  PaperLighting: ({ hidden }: { hidden: boolean }) => (
    <div data-testid="paper-lighting" hidden={hidden} />
  ),
}));

afterEach(() => {
  cleanup();
  reducedMotion.mockReturnValue(false);
});

describe("paper card projection", () => {
  it("hides the label but not the preview while that document is open", () => {
    render(
      <PaperCardProjection {...props} label="Resume" open>
        <p>Preview body</p>
      </PaperCardProjection>
    );
    const preview = screen.getByText("Preview body").parentElement;
    const label = screen.getByText("Resume");

    expect(preview?.style.opacity).toBe("");
    expect(label.parentElement?.style.opacity).toBe("0");
  });

  it("gates layout projection on opening state so unrelated re-renders do not FLIP the paper", () => {
    const { container, rerender } = render(
      <PaperCardProjection {...props}>
        <p>Preview body</p>
      </PaperCardProjection>
    );
    const surface = container.querySelector<HTMLElement>(
      "[data-paper-surface]"
    );
    const content = container.querySelector<HTMLElement>(
      "[data-paper-content]"
    );

    expect(surface?.getAttribute("data-layout-dependency")).toBe("false");
    expect(content?.getAttribute("data-layout-dependency")).toBe("false");

    rerender(
      <PaperCardProjection {...props} open>
        <p>Preview body</p>
      </PaperCardProjection>
    );

    expect(surface?.getAttribute("data-layout-dependency")).toBe("true");
    expect(content?.getAttribute("data-layout-dependency")).toBe("true");
  });
});
