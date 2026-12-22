import { usually } from "@/lab/controls";
import type { Control, Value } from "@/lab/controls";
import { setValue } from "@/lab/state";
import { Select } from "@/panel/ui";

interface InputProps {
  control: Control;
  value: Value;
}

const NumberInput = ({
  label,
  path,
  value,
  limits,
}: {
  label: string;
  path: string;
  value: number;
  limits: { min: number; max: number; step: number };
}) => {
  const set = (text: string) => {
    if (text !== "") {
      setValue(path, Number(text));
    }
  };
  return (
    <>
      <input
        type="range"
        aria-label={label}
        {...limits}
        value={value}
        onChange={(event) => {
          set(event.target.value);
        }}
        className="h-4 min-w-0 flex-1 accent-blue-600"
      />
      <input
        type="number"
        aria-label={`${label}, exact`}
        step={limits.step}
        value={value}
        onChange={(event) => {
          set(event.target.value);
        }}
        className="h-6 w-14 [appearance:textfield] rounded bg-black/[0.06] px-1 text-right text-xs tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:bg-white/10"
      />
    </>
  );
};

const Input = ({ control, value }: InputProps) => {
  const { field, label, path } = control;
  if (field.kind === "number") {
    const { min, max, step } = field;
    return (
      <NumberInput
        label={label}
        path={path}
        value={Number(value)}
        limits={{ min, max, step }}
      />
    );
  }
  if (field.kind === "select") {
    return (
      <Select
        label={label}
        value={String(value)}
        options={field.options.map((option) => [option, option])}
        onChange={(next) => {
          setValue(path, next);
        }}
      />
    );
  }
  if (field.kind === "switch") {
    return (
      <input
        type="checkbox"
        aria-label={label}
        checked={value === true}
        onChange={(event) => {
          setValue(path, event.target.checked);
        }}
        className="ms-auto size-4 accent-blue-600"
      />
    );
  }
  return (
    <input
      type="color"
      aria-label={label}
      value={String(value)}
      onChange={(event) => {
        setValue(path, event.target.value);
      }}
      className="ms-auto h-6 w-10 cursor-pointer"
    />
  );
};

/** One control: blue and with a way back while it is set, else the package's own value. */
export const FieldRow = ({
  control,
  value,
}: {
  control: Control;
  value: Value | undefined;
}) => (
  <div className="flex h-7 items-center gap-2" title={control.field.hint}>
    <button
      type="button"
      disabled={value === undefined}
      aria-label={`Reset ${control.label}`}
      onClick={() => {
        setValue(control.path, undefined);
      }}
      className="w-24 shrink-0 cursor-pointer truncate text-left text-xs outline-none focus-visible:ring-2 focus-visible:ring-blue-500 enabled:font-semibold enabled:text-blue-600 disabled:cursor-default dark:enabled:text-blue-400"
    >
      {control.label}
    </button>
    <Input control={control} value={value ?? usually(control)} />
  </div>
);
