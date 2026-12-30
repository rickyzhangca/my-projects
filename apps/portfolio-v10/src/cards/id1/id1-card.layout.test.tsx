import { fireEvent, render, screen } from "@testing-library/react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";

import { Id1Card } from "./id1-card";
import { CONTENT, mockClipboard } from "./id1-card-test-helpers";

describe(Id1Card, () => {
  let writeText: ReturnType<typeof vi.fn<(text: string) => Promise<void>>>;

  beforeEach(() => {
    writeText = vi.fn<(text: string) => Promise<void>>(() => Promise.resolve());
    mockClipboard(writeText);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("keeps every control out of the card's drag", () => {
    render(<Id1Card content={CONTENT} />);
    const controls = [
      ...screen.getAllByRole("button"),
      ...screen.getAllByRole("link"),
    ];

    expect(controls).toHaveLength(6);

    for (const control of controls) {
      expect(control.classList.contains("no-drag")).toBe(true);
      expect(control.classList.contains("cursor-pointer")).toBe(true);
    }
  });

  it("draws the Univers TE40 Light ID–9 wordmark SVG, omits the LED, and stacks Copy above Mail", () => {
    render(<Id1Card content={CONTENT} />);
    const wordmark = document.querySelector("[data-id1-part='wordmark']");

    expect(wordmark?.textContent).toBe("");

    const svg = wordmark?.querySelector("svg");

    expect(svg?.getAttribute("aria-hidden")).toBe("true");
    expect(svg?.getAttribute("viewBox")).toBe("0 0 24.36 10");
    expect(document.querySelector("[data-id1-part='led']")).toBeNull();

    const copy = document.querySelector<HTMLElement>("[data-id1-part='copy']");
    const mail = document.querySelector<HTMLElement>("[data-id1-part='mail']");

    expect(copy?.style.left).toBe(mail?.style.left);
    expect(Number.parseFloat(copy?.style.top ?? "0")).toBeLessThan(
      Number.parseFloat(mail?.style.top ?? "0")
    );
  });
  it("backlights its legends from the room's night", () => {
    render(<Id1Card content={CONTENT} />);
    const root = document.querySelector<HTMLElement>("[data-id1]");

    expect(root?.style.getPropertyValue("--id1-backlight")).toBe(
      "var(--night-surface, 0)"
    );

    const legend = () =>
      screen
        .getByRole("link", { name: "LinkedIn" })
        .querySelector<HTMLElement>("[data-id1-legend]");

    expect(legend()?.style.getPropertyValue("--id1-key")).toBe("0.000");

    fireEvent.pointerDown(screen.getByRole("link", { name: "LinkedIn" }), {
      button: 0,
    });

    expect(legend()?.style.getPropertyValue("--id1-key")).toBe("1.000");
  });
});
