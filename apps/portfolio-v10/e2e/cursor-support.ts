import { expect, type Locator } from "@playwright/test";

export const expectCheckboxLabelGaps = async (
  group: Locator,
  count: number
) => {
  const checkboxes = group.getByRole("checkbox");

  await expect(checkboxes).toHaveCount(count);
  await expect
    .poll(() =>
      checkboxes.evaluateAll((elements) =>
        elements.map((checkbox) => {
          const label =
            checkbox instanceof HTMLButtonElement ? checkbox.labels?.[0] : null;
          if (!label?.firstElementChild) {
            throw new Error("Checkbox is missing its label text");
          }
          return (
            (label.firstElementChild.getBoundingClientRect().left -
              checkbox.getBoundingClientRect().right) /
            (checkbox.getBoundingClientRect().width / checkbox.clientWidth)
          );
        })
      )
    )
    .toEqual(Array.from({ length: count }, () => expect.closeTo(8, 1)));
};
