import { bindPersistentLayer } from "@ui-sdk/core";
import { useState } from "react";

import { setLab, showScene, useLab } from "@/lab/state";
import { Actions } from "@/panel/actions";
import { FieldRow } from "@/panel/field";
import { Transport } from "@/panel/transport";
import { Button, Row, Select } from "@/panel/ui";
import { sceneOf, SCENES } from "@/scenes";
import { BACKDROPS } from "@/scenes/types";

const titled = (name: string) =>
  [name, name.charAt(0).toUpperCase() + name.slice(1)] as const;

const presetOf = (values: object, presets: { values: object }[]) => {
  const now = JSON.stringify(values);
  return presets.findIndex((preset) => JSON.stringify(preset.values) === now);
};

/** Without WebGL2 the kit is set up another way from the start, so that takes a new page. */
const toggleWebgl = (off: boolean) => {
  const next = new URL(location.href);
  if (off) {
    next.searchParams.delete("webgl");
  } else {
    next.searchParams.set("webgl", "off");
  }
  location.replace(next);
};

/** A press in the panel is not one outside a popup: stepping through its opening leaves it open. */
const besidePopups = (panel: HTMLElement) => bindPersistentLayer(panel);

export const Panel = () => {
  const { scene: id, backdrop, dark, compare, values } = useLab();
  // On a narrow window: all of it, or its first rows.
  const [open, setOpen] = useState(false);
  const scene = sceneOf(id);
  const off = new URLSearchParams(location.search).get("webgl") === "off";
  return (
    <aside
      ref={besidePopups}
      data-glass-skip=""
      aria-label="Controls"
      className={`fixed z-20 flex flex-col gap-3 overflow-x-hidden overflow-y-auto border-black/10 bg-white p-4 text-sm max-lg:inset-x-0 max-lg:bottom-0 max-lg:rounded-t-2xl max-lg:border-t lg:inset-y-0 lg:right-0 lg:w-80 lg:border-s dark:border-white/10 dark:bg-neutral-900 ${open ? "max-lg:max-h-[60vh]" : "max-lg:max-h-28 max-lg:overflow-hidden"}`}
    >
      <div className="flex gap-1">
        <Select
          label="Scene"
          value={id}
          options={SCENES.map((s) => [s.id, s.title])}
          onChange={showScene}
        />
        <Button
          className="lg:hidden"
          aria-expanded={open}
          onClick={() => {
            setOpen(!open);
          }}
        >
          {open ? "Less" : "More"}
        </Button>
      </div>
      <Transport />
      <p className="text-xs/4 opacity-60">{scene.about}</p>
      <Row label="Backdrop">
        <Select
          label="Backdrop"
          value={backdrop}
          options={BACKDROPS.map(titled)}
          onChange={(name) => {
            setLab({ backdrop: BACKDROPS.find((b) => b === name) });
          }}
        />
      </Row>
      {scene.presets.length > 0 && (
        <Row label="Preset">
          <Select
            label="Preset"
            value={
              Object.keys(values).length === 0
                ? "none"
                : `${presetOf(values, scene.presets)}`
            }
            options={[
              ["none", "Package defaults"],
              ...scene.presets.map((p, i) => [`${i}`, p.name] as const),
              ["-1", "Custom"],
            ]}
            onChange={(key) => {
              setLab({ values: scene.presets[Number(key)]?.values ?? {} });
            }}
          />
        </Row>
      )}
      <div className="flex gap-1">
        <Button
          on={dark}
          onClick={() => {
            setLab({ dark: !dark });
          }}
        >
          Dark
        </Button>
        <Button
          on={compare}
          onClick={() => {
            setLab({ compare: !compare });
          }}
        >
          Compare
        </Button>
        <Button
          on={off}
          onClick={() => {
            toggleWebgl(off);
          }}
        >
          No WebGL
        </Button>
      </div>
      <Actions
        values={values}
        onReset={() => {
          setLab({ values: {} });
        }}
      />
      {scene.groups.map((group, i) => (
        <details
          key={`${id} ${group.title}`}
          open={i < 2}
          className="border-t border-black/10 pt-2 dark:border-white/10"
        >
          <summary className="cursor-pointer py-1 text-xs font-semibold">
            {group.title}
          </summary>
          {group.controls.map((control) => (
            <FieldRow
              key={control.path}
              control={control}
              value={values[control.path]}
            />
          ))}
        </details>
      ))}
    </aside>
  );
};
