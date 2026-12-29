import { useState } from "react";
import { Link } from "react-router";

import { Button, Input } from "@/ui";
import { BlueprintUtils } from "@/utils";
import type { IBlueprintWrapper } from "@/utils/blueprint/types";

export const Lab = () => {
  const [string, setString] = useState("");
  const [deflated, setDeflated] = useState<any>();
  const [blueprint, setBlueprint] = useState<IBlueprintWrapper>();

  return (
    <div className="text-steel-50 flex flex-col gap-8 p-6">
      <Link to="/">
        <Button variant="secondary">Back to homepage</Button>
      </Link>
      <div className="flex items-center gap-4">
        <p>Blueprint string</p>
        <Input
          containerClassName="flex-1"
          value={string}
          onChange={(e) => {
            setString(e.target.value);
          }}
        />
        <Button
          onClick={() => {
            setDeflated(undefined);
            setBlueprint(undefined);
            const json = BlueprintUtils.Conversion.decodeBase64String(string);
            setDeflated(json);
            setBlueprint(BlueprintUtils.Analysis.validateJson(json).data);
          }}
        >
          Process
        </Button>
      </div>
      <div className="relative flex items-center gap-4">
        <p>JSON</p>
        <pre className="bg-steel-900 max-h-[500px] flex-1 overflow-y-auto rounded-lg p-4 font-mono text-sm whitespace-pre-wrap">
          {JSON.stringify(deflated, null, 2) || "No JSON yet"}
        </pre>
        {deflated && (
          <Button
            className="absolute right-8 bottom-4"
            onClick={async () =>
              navigator.clipboard.writeText(JSON.stringify(deflated))
            }
          >
            Copy
          </Button>
        )}
      </div>
      <div className="flex items-center gap-4">
        <p>Validated</p>
        <pre className="bg-steel-900 max-h-[500px] flex-1 overflow-y-auto rounded-lg p-4 font-mono text-sm whitespace-pre-wrap">
          {typeof blueprint === "string"
            ? blueprint
            : JSON.stringify(blueprint, null, 2) || "No blueprint yet"}
        </pre>
      </div>
    </div>
  );
};
