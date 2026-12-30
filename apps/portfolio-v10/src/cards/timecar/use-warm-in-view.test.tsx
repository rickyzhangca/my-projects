import { act, cleanup, render } from "@testing-library/react";
import { useRef } from "react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";

vi.mock("@/hooks/page-idle", () => ({
  whenPageIdle: () => Promise.resolve(),
}));

import { useWarmInView } from "./use-warm-in-view";

let see: (isIntersecting: boolean) => void;

const Car = ({
  isPaused = false,
  warm,
}: {
  isPaused?: boolean;
  warm: () => void;
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  useWarmInView(ref, warm, isPaused);
  return <div ref={ref} />;
};

const setConnection = (connection: object | undefined) =>
  Object.defineProperty(navigator, "connection", {
    configurable: true,
    value: connection,
  });

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: IntersectionObserverCallback) {
        see = (isIntersecting) =>
          callback(
            [{ isIntersecting } as IntersectionObserverEntry],
            this as unknown as IntersectionObserver
          );
      }
      disconnect = vi.fn();
      observe = vi.fn();
    }
  );
});

afterEach(() => {
  cleanup();
  setConnection(undefined);
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe(useWarmInView, () => {
  it("warms once the car has rested in view", async () => {
    const warm = vi.fn();
    render(<Car warm={warm} />);
    see(true);
    await act(() => vi.advanceTimersByTimeAsync(300));

    expect(warm).not.toHaveBeenCalled();

    await act(() => vi.advanceTimersByTimeAsync(600));

    expect(warm).toHaveBeenCalledOnce();
  });

  it("does not for a car only passed over", async () => {
    const warm = vi.fn();
    render(<Car warm={warm} />);
    see(true);
    await act(() => vi.advanceTimersByTimeAsync(300));
    see(false);
    await act(() => vi.advanceTimersByTimeAsync(2000));

    expect(warm).not.toHaveBeenCalled();
  });

  it("waits for a held or scrolled desk to rest", async () => {
    const warm = vi.fn<() => void>();
    render(<Car warm={warm} />);
    see(true);
    window.dispatchEvent(new Event("pointerdown"));
    await act(() => vi.advanceTimersByTimeAsync(5000));

    expect(warm).not.toHaveBeenCalled();

    window.dispatchEvent(new Event("pointerup"));
    await act(() => vi.advanceTimersByTimeAsync(500));
    window.dispatchEvent(new Event("wheel"));
    await act(() => vi.advanceTimersByTimeAsync(500));

    expect(warm).not.toHaveBeenCalled();

    await act(() => vi.advanceTimersByTimeAsync(300));

    expect(warm).toHaveBeenCalledOnce();
  });

  it("waits while something else is open", async () => {
    const warm = vi.fn();
    const { rerender } = render(<Car warm={warm} />);
    see(true);
    await act(() => vi.advanceTimersByTimeAsync(300));
    rerender(<Car isPaused warm={warm} />);
    await act(() => vi.advanceTimersByTimeAsync(5000));

    expect(warm).not.toHaveBeenCalled();

    rerender(<Car warm={warm} />);
    see(true);
    await act(() => vi.advanceTimersByTimeAsync(900));

    expect(warm).toHaveBeenCalledOnce();
  });

  it("leaves it to the hover on a slow or metered connection", () => {
    for (const connection of [{ saveData: true }, { effectiveType: "3g" }]) {
      setConnection(connection);
      const observe = vi.spyOn(window, "IntersectionObserver");
      render(<Car warm={vi.fn()} />);

      expect(observe).not.toHaveBeenCalled();
    }
  });
});
