interface Props {
  label: string;
  hint: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
}

export const ToggleRow = ({
  label,
  hint,
  checked,
  disabled,
  onChange,
}: Props) => (
  // oxlint-disable-next-line jsx-a11y/control-has-associated-label -- its text is nested deeper than the rule looks
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    disabled={disabled}
    onClick={() => {
      onChange(!checked);
    }}
    className="flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-45"
  >
    <span className="min-w-0">
      <span className="block text-xs font-medium text-white">{label}</span>
      <span className="block truncate text-[10px] text-white/65">{hint}</span>
    </span>
    <span
      aria-hidden
      className={`relative h-4 w-7 shrink-0 rounded-full transition-colors ${
        checked ? "bg-red-400" : "bg-white/20"
      }`}
    >
      <span
        className={`absolute top-0.5 left-0.5 size-3 rounded-full bg-white shadow transition-transform ${
          checked ? "translate-x-3" : ""
        }`}
      />
    </span>
  </button>
);
