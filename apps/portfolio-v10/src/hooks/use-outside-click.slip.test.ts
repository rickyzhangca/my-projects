import { renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vite-plus/test";

import { useOutsideClick } from "./use-outside-click";

interface Press {
  distance: number;
  milliseconds: number;
  pointerType?: string;
}

const press = ({ distance, milliseconds, pointerType = "mouse" }: Press) => {
  const send = (type: string, clientX: number, timeStamp: number) => {
    const event = new PointerEvent(type, {
      bubbles: true,
      button: 0,
      clientX,
      pointerType,
    });
    Object.defineProperty(event, "timeStamp", { value: timeStamp });
    document.body.dispatchEvent(event);
  };
  send("pointerdown", 0, 1000);
  send("pointermove", distance, 1000 + milliseconds / 2);
  send("pointerup", distance, 1000 + milliseconds);
};

const setup = (isBlank?: () => boolean) => {
  const onClickOutside = vi.fn<() => void>();
  // The whole page is inside, unless `isBlank` says otherwise.
  const getElement = isBlank ? () => document.body : undefined;
  renderHook(() =>
    useOutsideClick({ getElement, isActive: true, isBlank, onClickOutside })
  );
  return onClickOutside;
};

afterEach(() => {
  vi.restoreAllMocks();
});

it("takes a quick press that slides for a click", () => {
  const onClickOutside = setup();
  press({ distance: 15, milliseconds: 120 });
  expect(onClickOutside).toHaveBeenCalledOnce();
});

it.each([
  ["a slow slide", { distance: 15, milliseconds: 600 }],
  ["a quick pan", { distance: 60, milliseconds: 120 }],
  ["a finger's", { distance: 15, milliseconds: 120, pointerType: "touch" }],
])("leaves %s to the desk", (_, input) => {
  const onClickOutside = setup();
  press(input);
  expect(onClickOutside).not.toHaveBeenCalled();
});

it("takes a press inside that lands on nothing for one outside", () => {
  const onBlank = setup(() => true);
  press({ distance: 0, milliseconds: 80 });
  expect(onBlank).toHaveBeenCalledOnce();
});

it("ignores a press inside that lands on something", () => {
  const onContent = setup(() => false);
  press({ distance: 0, milliseconds: 80 });
  expect(onContent).not.toHaveBeenCalled();
});
