import { useState } from "react";

import { realTimeout } from "@/clock/real";
import { toCode } from "@/lab/controls";
import type { Values } from "@/lab/controls";
import { write, labState } from "@/lab/state";
import { Button } from "@/panel/ui";

const Copy = ({ label, text }: { label: string; text: () => string }) => {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(text());
    setCopied(true);
    realTimeout(() => {
      setCopied(false);
    }, 1200);
  };
  return (
    <Button
      onClick={() => {
        void copy();
      }}
    >
      {copied ? "Copied" : label}
    </Button>
  );
};

/** Takes what has been set out of the playground. */
export const Actions = ({
  values,
  onReset,
}: {
  values: Values;
  onReset: () => void;
}) => (
  <div className="flex gap-1">
    <Copy label="Copy props" text={() => toCode(values)} />
    <Copy
      label="Copy link"
      text={() => `${location.origin}${location.pathname}${write(labState())}`}
    />
    <Button
      className="ms-auto"
      disabled={Object.keys(values).length === 0}
      onClick={onReset}
    >
      Reset
    </Button>
  </div>
);
