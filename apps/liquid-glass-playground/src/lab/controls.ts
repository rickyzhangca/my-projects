// What a scene lets you change. A control's `path` is the name of the prop it sets ("tint",
// "optics.refraction"), checked against the props themselves, and only what has been changed is
// set: the rest stays the package's own default.
export type Value = boolean | number | string;
export type Values = Readonly<Record<string, Value>>;

/** `usual` is what the control shows while it is not set. */
export type Field =
  | {
      kind: "number";
      min: number;
      max: number;
      step: number;
      usual: number;
      hint?: string;
    }
  | { kind: "switch"; usual: boolean; hint?: string }
  | { kind: "select"; options: readonly string[]; usual: string; hint?: string }
  | { kind: "color"; usual: string; hint?: string };

export interface Control {
  path: string;
  label: string;
  field: Field;
}

export interface Group {
  title: string;
  controls: Control[];
}

const labelOf = (key: string) => {
  const words = key.replaceAll(/[A-Z]/gu, (letter) => ` ${letter}`);
  return words.charAt(0).toUpperCase() + words.slice(1).toLowerCase();
};

/** The controls of some props of T, at `path` in the scene's values ("" for the top). */
// oxlint-disable-next-line typescript/no-unnecessary-type-parameters -- named by the caller, to check the props' names
export const group = <T extends object>(
  title: string,
  path: string,
  fields: Partial<Record<keyof T & string, Field>>
): Group => ({
  title,
  controls: Object.entries<Field | undefined>(fields).flatMap(([key, field]) =>
    field
      ? [{ path: path ? `${path}.${key}` : key, label: labelOf(key), field }]
      : []
  ),
});

/** The props at `path` that have been set, and no others: an unset one must not hide a default. */
export const pick = <T extends object>(
  values: Values,
  path: string
): Partial<T> => {
  const start = path ? `${path}.` : "";
  const set = Object.entries(values).flatMap(([key, value]) => {
    const name = key.slice(start.length);
    return key.startsWith(start) && !name.includes(".") ? [[name, value]] : [];
  });
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- group() took these names and kinds from T
  return Object.fromEntries(set) as Partial<T>;
};

export const usually = (control: Control): Value => control.field.usual;

/** A value as the address has it, or undefined where it is not one of this control's. */
export const parse = (field: Field, text: string): Value | undefined => {
  if (field.kind === "number") {
    const number = Number(text);
    return text !== "" && Number.isFinite(number) ? number : undefined;
  }
  if (field.kind === "switch") {
    return text === "true";
  }
  if (field.kind === "select") {
    return field.options.includes(text) ? text : undefined;
  }
  return text;
};

/** The values as nested props, to paste into code. */
export const toCode = (values: Values): string => {
  const root: Record<string, unknown> = {};
  for (const [path, value] of Object.entries(values)) {
    const keys = path.split(".");
    let at = root;
    for (const key of keys.slice(0, -1)) {
      const next = at[key];
      const child =
        typeof next === "object" && next !== null ? { ...next } : {};
      at[key] = child;
      at = child;
    }
    at[keys.at(-1) ?? path] = value;
  }
  return JSON.stringify(root, null, 2).replaceAll(/"([A-Za-z]\w*)":/gu, "$1:");
};
