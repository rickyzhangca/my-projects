import type { ComponentProps, MouseEvent, ReactNode } from "react";

/** Keeps the focus where it is: an open popup closes when it loses it. */
const keepFocus = (event: MouseEvent) => {
  event.preventDefault();
};

/** The panel's plain button; `on` for one that is a state. */
export const Button = ({
  on = false,
  className = "",
  ...props
}: ComponentProps<"button"> & { on?: boolean }) => (
  <button
    type="button"
    aria-pressed={on}
    onMouseDown={keepFocus}
    className={`h-7 cursor-pointer rounded-md px-2 text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-default disabled:opacity-40 ${on ? "bg-blue-600 text-white" : "bg-black/[0.06] hover:bg-black/10 dark:bg-white/10 dark:hover:bg-white/20"} ${className}`}
    {...props}
  />
);

export const Select = ({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: readonly (readonly [value: string, title: string])[];
  onChange: (value: string) => void;
}) => (
  <select
    aria-label={label}
    value={value}
    onChange={(event) => {
      onChange(event.target.value);
    }}
    className="h-7 min-w-0 flex-1 rounded-md bg-black/[0.06] px-1.5 text-xs outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:bg-white/10"
  >
    {options.map(([key, title]) => (
      <option key={key} value={key}>
        {title}
      </option>
    ))}
  </select>
);

export const Row = ({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) => (
  <div className="flex items-center gap-2">
    <span className="w-20 shrink-0 text-xs opacity-60">{label}</span>
    {children}
  </div>
);
