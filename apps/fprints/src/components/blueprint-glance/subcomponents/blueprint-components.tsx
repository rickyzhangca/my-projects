import { BlueprintComponentIcon } from "@/components/blueprint-glance/subcomponents/blueprint-component-icon";
import type { IBlueprintWrapper } from "@/utils";
import { BlueprintUtils } from "@/utils";

export const BlueprintComponents = ({ data }: { data: IBlueprintWrapper }) => {
  const components = BlueprintUtils.Analysis.countComponents(data);

  if (!components || Object.keys(components).length === 0) {
    return (
      <p className="border-steel-700 text-steel-400 border-t p-2">
        Empty blueprint
      </p>
    );
  }
  return (
    <div className="border-steel-700 flex flex-wrap gap-2 border-t p-2">
      {Object.entries(components).map(([key, value]) => (
        <BlueprintComponentIcon key={key} component={key} count={value} />
      ))}
    </div>
  );
};
