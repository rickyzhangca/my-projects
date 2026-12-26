import {
  GlassInput,
  GlassInputError,
} from "@my-projects/liquid-glass/glass-input";
import type { GlassInputProps } from "@my-projects/liquid-glass/glass-input";
import type { GlassOptics } from "@my-projects/liquid-glass/glass-layer";
import { Field, FieldLabel } from "@ui-sdk/react/field";

import { group, pick } from "@/lab/controls";
import type { Values } from "@/lab/controls";
import { opticsGroups } from "@/scenes/optics";
import { surfaceField } from "@/scenes/surface";
import type { Scene } from "@/scenes/types";

const InputScene = ({ values }: { values: Values }) => (
  <form
    className="w-72"
    onSubmit={(event) => {
      event.preventDefault();
    }}
  >
    <Field name="email">
      <FieldLabel className="mb-1.5 block text-[13px] font-medium">
        Email
      </FieldLabel>
      <GlassInput
        {...pick<GlassInputProps>(values, "")}
        optics={pick<GlassOptics>(values, "optics")}
        type="email"
        required
        placeholder="name@example.com"
        className="w-full"
      />
      <GlassInputError match="valueMissing">Enter your email.</GlassInputError>
      <GlassInputError match="typeMismatch">
        That is not an email address.
      </GlassInputError>
    </Field>
  </form>
);

export const input: Scene = {
  id: "input",
  title: "Text field",
  about:
    "GlassInput. Type, and its clear button pinches off as a droplet; press Enter with a wrong address, and it shakes.",
  backdrop: "lines",
  groups: [
    group<GlassInputProps>("Glass", "", {
      surface: surfaceField(),
      size: { kind: "select", options: ["sm", "md", "lg"], usual: "md" },
      clearable: { kind: "switch", usual: true },
      shake: { kind: "switch", usual: true },
      tint: { kind: "number", min: 0, max: 1, step: 0.01, usual: 0.74 },
      blur: { kind: "number", min: 0, max: 30, step: 0.5, usual: 3.5 },
    }),
    ...opticsGroups({ shadow: 1.74 }),
  ],
  presets: [
    {
      name: "Icons site, search field",
      values: {
        "optics.shadow": 0,
      },
    },
  ],
  Component: InputScene,
};
