import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";

import { Id1Card } from "./id1-card";
import { CONTENT, EMAIL, mockClipboard } from "./id1-card-test-helpers";

const readout = () =>
  document.querySelector("[data-id1-readout]")?.textContent ?? "";
const showsEventually = (text: string, timeout = 1000) =>
  waitFor(() => expect(readout()).toBe(text), { timeout });

describe(Id1Card, () => {
  let writeText: ReturnType<typeof vi.fn<(text: string) => Promise<void>>>;

  beforeEach(() => {
    writeText = vi.fn<(text: string) => Promise<void>>(() => Promise.resolve());
    mockClipboard(writeText);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("reads the address at rest", () => {
    render(<Id1Card content={CONTENT} />);

    expect(readout()).toBe(EMAIL);
  });

  it("copies the address from the display window", async () => {
    render(<Id1Card content={CONTENT} />);
    fireEvent.click(screen.getByRole("button", { name: `Copy ${EMAIL}` }));

    expect(writeText).toHaveBeenCalledWith(EMAIL);

    await showsEventually("COPIED");

    expect(screen.getByRole("status").textContent).toBe("Email address copied");
  });

  it("copies the address from the round copy button", async () => {
    render(<Id1Card content={CONTENT} />);
    fireEvent.click(screen.getByRole("button", { name: "Copy email address" }));

    expect(writeText).toHaveBeenCalledWith(EMAIL);

    await showsEventually("COPIED");
  });

  it("returns to the address after COPIED", async () => {
    render(<Id1Card content={CONTENT} />);
    fireEvent.click(screen.getByRole("button", { name: "Copy email address" }));
    await showsEventually("COPIED");
    await showsEventually(EMAIL, 2000);
  });

  it("says so when the clipboard refuses", async () => {
    mockClipboard(() => Promise.reject(new Error("denied")));
    render(<Id1Card content={CONTENT} />);
    fireEvent.click(screen.getByRole("button", { name: "Copy email address" }));
    await showsEventually("COPY FAILED");
  });

  it.each([
    ["Send email", "SEND MAIL ↗"],
    ["LinkedIn", "/in/ricky-zhang ↗"],
    ["Twitter", "@rickyrickyriri ↗"],
    ["GitHub", "@rickyzhangca ↗"],
  ])("reads what the %s paddle does while it is hovered", (name, text) => {
    render(<Id1Card content={CONTENT} />);
    const paddle = screen.getByRole("link", { name });
    fireEvent.pointerEnter(paddle);

    expect(readout()).toBe(text);

    fireEvent.pointerLeave(paddle);

    expect(readout()).toBe(EMAIL);
  });

  it("latches straight from one paddle's readout to the next", () => {
    render(<Id1Card content={CONTENT} />);
    const linkedin = screen.getByRole("link", { name: "LinkedIn" });
    const github = screen.getByRole("link", { name: "GitHub" });
    fireEvent.pointerEnter(linkedin);
    fireEvent.pointerEnter(github);
    fireEvent.pointerLeave(linkedin);

    expect(readout()).toBe("@rickyzhangca ↗");
  });

  it("offers the copy while the copy button is hovered, the address over the display", () => {
    render(<Id1Card content={CONTENT} />);
    const copy = screen.getByRole("button", { name: "Copy email address" });
    fireEvent.pointerEnter(copy);

    expect(readout()).toBe("COPY EMAIL");

    fireEvent.pointerLeave(copy);
    fireEvent.pointerEnter(
      screen.getByRole("button", { name: `Copy ${EMAIL}` })
    );

    expect(readout()).toBe(EMAIL);
  });

  it("opens the profiles in a new tab and mail in place", () => {
    render(<Id1Card content={CONTENT} />);
    for (const [name, href] of [
      ["LinkedIn", CONTENT.links.linkedin],
      ["Twitter", CONTENT.links.twitter],
      ["GitHub", CONTENT.links.github],
    ] as const) {
      const link = screen.getByRole("link", { name });

      expect(link.getAttribute("href")).toBe(href);
      expect(link.getAttribute("target")).toBe("_blank");
      expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    }
    const mail = screen.getByRole("link", { name: "Send email" });

    expect(mail.getAttribute("href")).toBe(`mailto:${EMAIL}`);
    expect(mail.hasAttribute("target")).toBe(false);
  });
});
