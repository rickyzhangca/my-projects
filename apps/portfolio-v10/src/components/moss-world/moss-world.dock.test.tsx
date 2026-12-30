import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";

import { mossProjects } from "@/scenes/data/moss-projects";

const pauseLampMock = vi.hoisted(() => vi.fn());
const syncPausedLampNowMock = vi.hoisted(() => vi.fn());
const createMossRendererMock = vi.hoisted(() => vi.fn());
const captureDeskSnapshotMock = vi.hoisted(() =>
  vi.fn(() => document.createElement("canvas"))
);

vi.mock("@/components/lighting/lamp/desk-lamp", () => ({
  pauseLamp: pauseLampMock,
  syncPausedLampNow: syncPausedLampNowMock,
}));

vi.mock("./renderer/moss-renderer", () => ({
  createMossRenderer: createMossRendererMock,
}));

// happy-dom never upgrades NumberFlow's element; the year's roll is the
// browser's to check.
vi.mock("@number-flow/react", () => ({
  default: ({ value }: { value: number }) => <span>{value}</span>,
}));
vi.mock("./sweep/moss-sweep", () => ({
  captureDeskSnapshot: captureDeskSnapshotMock,
}));

import { MossWorld } from "./moss-world";

describe(MossWorld, () => {
  beforeEach(() => {
    vi.spyOn(window, "fetch").mockImplementation(
      () => new Promise<Response>(() => undefined)
    );
    pauseLampMock.mockReset();
    captureDeskSnapshotMock.mockClear();
    createMossRendererMock.mockResolvedValue(null);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("switches projects via the 11-icon dock, arrow keys, and digit keys", () => {
    const onRequestClose = vi.fn();
    render(<MossWorld initialIndex={0} onRequestClose={onRequestClose} />);

    expect(screen.getByText(mossProjects[0].title)).not.toBeNull();

    // All 11 mini app icons render in the dock with aria-current on the active project.
    const dockButtons = document.querySelectorAll<HTMLButtonElement>(
      "[data-moss-dock-item]"
    );

    expect(dockButtons).toHaveLength(11);
    expect(dockButtons[0]?.getAttribute("aria-current")).toBe("true");
    expect(dockButtons[4]?.getAttribute("aria-current")).toBeNull();

    // Clicking icon 5 switches directly.
    fireEvent.click(
      screen.getByRole("button", { name: mossProjects[4].title })
    );

    expect(screen.getByText(mossProjects[4].title)).not.toBeNull();
    expect(dockButtons[4]?.getAttribute("aria-current")).toBe("true");
    expect(dockButtons[0]?.getAttribute("aria-current")).toBeNull();

    // Jump to project 1, then wrap backward to project 11 via ArrowLeft.
    fireEvent.keyDown(window, { key: "1" });

    expect(screen.getByText(mossProjects[0].title)).not.toBeNull();

    fireEvent.keyDown(window, { key: "ArrowLeft" });

    expect(screen.getByText(mossProjects[10].title)).not.toBeNull();
    expect(dockButtons[10]?.getAttribute("aria-current")).toBe("true");

    // ArrowRight wraps forward from 11 to 1.
    fireEvent.keyDown(window, { key: "ArrowRight" });

    expect(screen.getByText(mossProjects[0].title)).not.toBeNull();
    expect(dockButtons[0]?.getAttribute("aria-current")).toBe("true");

    // Digit keys jump directly to a project.
    fireEvent.keyDown(window, { key: "8" });

    expect(screen.getByText(mossProjects[7].title)).not.toBeNull();
    expect(dockButtons[7]?.getAttribute("aria-current")).toBe("true");
  });

  it("shows one picture per project on the fallback screen", async () => {
    render(<MossWorld initialIndex={9} onRequestClose={vi.fn()} />);

    await waitFor(() => {
      expect(
        document.querySelector("[data-moss-fallback-screen]")
      ).not.toBeNull();
    });

    expect(screen.queryByRole("tablist")).toBeNull();
    expect(
      screen.getByAltText("Mirror Actual Size — Actual size wrapper")
    ).not.toBeNull();
    expect(
      screen.queryByRole("button", { name: "Next project slide" })
    ).toBeNull();
  });
});
