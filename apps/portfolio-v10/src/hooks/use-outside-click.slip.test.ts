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

it("closes on the click when the release never came through", () => {
  const onClickOutside = setup();
  const at = { bubbles: true, button: 0, clientX: 40, detail: 1 };
  document.body.dispatchEvent(new PointerEvent("pointerdown", at));
  window.dispatchEvent(new Event("blur"));
  document.body.dispatchEvent(new MouseEvent("click", at));

  expect(onClickOutside).toHaveBeenCalledOnce();
});

it("answers a press once, and never the click that ends a pan", () => {
  const onClickOutside = setup();
  const click = (clientX: number) =>
    document.body.dispatchEvent(
      new MouseEvent("click", { bubbles: true, clientX, detail: 1 })
    );
  press({ distance: 0, milliseconds: 80 });
  click(0);

  expect(onClickOutside).toHaveBeenCalledOnce();

  press({ distance: 60, milliseconds: 120 });
  click(60);

  expect(onClickOutside).toHaveBeenCalledOnce();
});
