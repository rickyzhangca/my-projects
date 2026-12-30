import { act, renderHook } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { expect, it, vi } from "vite-plus/test";

import { CanvasSessionContext } from "@/context/canvas-session";

import { useTimecarTrip } from "./use-timecar-trip";

// Its 3D self is not there to take the car along: it leaves by itself.
vi.mock("@/components/time-machine/load-time-machine", () => ({
  loadTimeMachine: () => Promise.reject(new Error("offline")),
}));

const setup = (loadEffect: () => Promise<boolean>) => {
  const openTimeMachine = vi.fn<(trigger: HTMLElement) => void>();
  const session = {
    articleOpen: false,
    canvasVisible: true,
    openTimeMachine,
  } as unknown as Parameters<typeof CanvasSessionContext.Provider>[0]["value"];
  const wrapper = ({ children }: PropsWithChildren) => (
    <CanvasSessionContext.Provider value={session}>
      {children}
    </CanvasSessionContext.Provider>
  );
  const button = { current: document.createElement("button") };
  const { result } = renderHook(
    () => useTimecarTrip(button, false, loadEffect),
    { wrapper }
  );
  return { openTimeMachine, result };
};

it("holds an early click for the effect instead of skipping it", async () => {
  let load: (isThere: boolean) => void = () => undefined;
  const { openTimeMachine, result } = setup(
    () =>
      new Promise((resolve) => {
        load = resolve;
      })
  );
  let departure: Promise<void> | undefined;
  act(() => {
    departure = result.current.depart();
  });

  expect(result.current.isBoarding).toBe(true);

  await act(async () => {
    load(true);
    await departure;
  });

  expect(result.current.trip).toBe("departing");
  expect(openTimeMachine).not.toHaveBeenCalled();
});

it("opens the time machine directly when there is no effect to be had", async () => {
  const { openTimeMachine, result } = setup(() => Promise.resolve(false));
  await act(() => result.current.depart());

  expect(openTimeMachine).toHaveBeenCalledOnce();
  expect(result.current.isBoarding).toBe(false);
});
