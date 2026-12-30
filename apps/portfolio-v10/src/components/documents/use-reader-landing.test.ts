import { act, cleanup, renderHook } from "@testing-library/react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";

import { useReaderLanding } from "./use-reader-landing";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("reader landing", () => {
  it("clips the text in flight and always lets it go", () => {
    const { result } = renderHook(() => useReaderLanding());
    act(() => result.current.startLanding());

    expect(result.current.landingClass).toBe("reader-text-landing");

    // Without any word from the animation, which may have been interrupted.
    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(result.current.landingClass).toBe("reader-text-landed");
  });

  it("never clips a page already open when its layout changes", () => {
    const { result } = renderHook(() => useReaderLanding());

    expect(result.current.landingClass).toBeUndefined();

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    act(() => result.current.startLanding());

    expect(result.current.landingClass).toBeUndefined();
  });

  it("does not clip a landed page again", () => {
    const { result } = renderHook(() => useReaderLanding());
    act(() => result.current.startLanding());
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    act(() => result.current.startLanding());

    expect(result.current.landingClass).toBe("reader-text-landed");
  });
});
