import { clock } from "@/clock/clock";
import type { GlassLab } from "@/lab/api";
import { setLab } from "@/lab/state";
import { SCENES } from "@/scenes";

const lab: GlassLab = {
  clock,
  setValues: (values) => {
    setLab({ values });
  },
  scenes: SCENES.map(({ id, presets }) => ({ id, presets })),
};

export const exposeLab = () => {
  window.glassLab = lab;
};
