import { CheckSquareIcon, SquareIcon } from "lucide-react";
import { useCallback, useMemo } from "react";

import { useBlueprintFormStore } from "@/components/blueprint-form/BlueprintForm";
import { BlueprintComponents } from "@/components/blueprint-glance/subcomponents/blueprint-components";
import { BlueprintWrapperIcon } from "@/components/blueprint-glance/subcomponents/blueprint-wrapper-icon";
import { DeconstructionPlannerComponents } from "@/components/blueprint-glance/subcomponents/deconstruction-planner-components";
import { UpgradePlannerComponents } from "@/components/blueprint-glance/subcomponents/upgrade-planner-components";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Button,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/ui";
import type { IBlueprintBook, IBlueprintWrapper } from "@/utils";
import { BlueprintUtils, tw } from "@/utils";

import { CopyButton } from "../copy-button";
import { SwapBlueprintButton } from "../swap-blueprint-button";

const FpsrSelectButton = ({ path }: { path: string }) => {
  const selectedFpsrPath = useBlueprintFormStore(
    (state) => state.selectedFpsrPath
  );
  const setSelectedFpsrPath = useBlueprintFormStore(
    (state) => state.setSelectedFpsrPath
  );
  const selected = selectedFpsrPath === path;

  return (
    <Tooltip delayDuration={750}>
      <TooltipTrigger
        type="button"
        onClick={(e) => {
          e.preventDefault();
        }}
      >
        <Button
          type="button"
          variant="headless"
          className={tw(
            "p-2 transition duration-75 hover:opacity-100",
            selected ? "opacity-100" : "opacity-40"
          )}
          onClick={(e) => {
            e.preventDefault();
            if (!selected) {
              setSelectedFpsrPath(path);
            }
          }}
          data-umami-event="select-fpsr-blueprint"
        >
          {selected ? (
            <CheckSquareIcon
              className="size-4 shrink-0"
              absoluteStrokeWidth
              strokeWidth={2.5}
            />
          ) : (
            <SquareIcon
              className="size-4 shrink-0"
              absoluteStrokeWidth
              strokeWidth={2.5}
            />
          )}
        </Button>
      </TooltipTrigger>
      <TooltipContent
        onPointerDownOutside={(e) => {
          e.preventDefault();
        }}
      >
        Use for screenshot
      </TooltipContent>
    </Tooltip>
  );
};

const _BlueprintGlance = ({
  isChild,
  blueprintData,
  onCopy,
  hideSwap,
  enableFpsrSelect,
  path,
}: BlueprintGlanceProps) => {
  const type =
    BlueprintUtils.Analysis.getBlueprintType(blueprintData) || "blueprint";

  const { label } = BlueprintUtils.Analysis.cleanUpLabel(
    blueprintData[type].label ?? ""
  );

  const handleEncode = useCallback(() => {
    try {
      return BlueprintUtils.Conversion.encodeBase64String(blueprintData);
    } catch (error) {
      console.error("Failed to encode blueprint:", error);
      return "";
    }
  }, [blueprintData]);

  const encodedString = useMemo(handleEncode, [handleEncode]);

  const leafPath =
    type === "blueprint"
      ? path
        ? `${path}/blueprint`
        : "blueprint"
      : undefined;

  return (
    <div
      className={tw(
        "border-steel-800 bg-steel-900 flex flex-col rounded-md border",
        isChild ? "ml-6" : ""
      )}
    >
      <div className="text-steel-50 flex items-center justify-between gap-2 p-2 text-sm">
        <div className="flex items-center gap-2">
          <BlueprintWrapperIcon data={blueprintData} />
          {label ?? "Untitled"}
        </div>
        <div className="flex items-center">
          {!hideSwap && <SwapBlueprintButton blueprintData={blueprintData} />}
          {enableFpsrSelect && leafPath && <FpsrSelectButton path={leafPath} />}
          <CopyButton
            hideText
            variant="headless"
            content={encodedString}
            onCopy={onCopy}
            umamiEvent="copied-blueprint"
            className="p-2 opacity-40 transition duration-75 hover:opacity-100"
          />
        </div>
      </div>
      {type === "blueprint" && <BlueprintComponents data={blueprintData} />}
      {type === "upgrade_planner" && (
        <UpgradePlannerComponents data={blueprintData} />
      )}
      {type === "deconstruction_planner" && (
        <DeconstructionPlannerComponents data={blueprintData} />
      )}
    </div>
  );
};

interface BlueprintGlanceProps {
  hideSwap?: boolean;
  isChild?: boolean;
  onCopy?: () => void;
  blueprintData: IBlueprintWrapper;
  enableFpsrSelect?: boolean;
  path?: string;
}

export const BlueprintGlance = ({
  blueprintData,
  isChild,
  onCopy,
  hideSwap,
  enableFpsrSelect,
  path,
}: BlueprintGlanceProps) => {
  if (Object.keys(blueprintData).length === 0) {
    return null;
  }

  if (
    BlueprintUtils.Analysis.getBlueprintType(blueprintData) === "blueprint_book"
  ) {
    const book = blueprintData.blueprint_book as IBlueprintBook;
    const { label } = BlueprintUtils.Analysis.cleanUpLabel(
      book.label ?? "Untitled"
    );

    const currentPath = path ? `${path}/book` : "book";

    const handleEncode = useCallback(() => {
      try {
        return BlueprintUtils.Conversion.encodeBase64String(blueprintData);
      } catch (error) {
        console.error("Failed to encode blueprint book:", error);
        return "";
      }
    }, [blueprintData]);

    const encodedString = useMemo(() => handleEncode(), [handleEncode]);

    return (
      <Accordion type="single" collapsible className={isChild ? "ml-6" : ""}>
        <AccordionItem value={book.label ?? "Untitled"}>
          <AccordionTrigger className="text-steel-50 py-2 pr-3 pl-2">
            <div className="flex w-full items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BlueprintWrapperIcon data={blueprintData} />
                {label}
              </div>
              <div className="flex items-center">
                {!hideSwap && (
                  <SwapBlueprintButton blueprintData={blueprintData} />
                )}
                <CopyButton
                  hideText
                  variant="headless"
                  content={encodedString}
                  onCopy={onCopy}
                  umamiEvent="copied-blueprint-book"
                  className="p-2 opacity-40 transition duration-75 hover:opacity-100"
                />
              </div>
            </div>
          </AccordionTrigger>
          <AccordionContent className="flex flex-col gap-1">
            {book.blueprints.map((blueprint, i) => (
              <BlueprintGlance
                key={i}
                hideSwap={hideSwap}
                blueprintData={blueprint}
                isChild
                onCopy={onCopy}
                enableFpsrSelect={enableFpsrSelect}
                path={`${currentPath}/${i}`}
              />
            ))}
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    );
  }

  return (
    <_BlueprintGlance
      hideSwap={hideSwap}
      isChild={isChild}
      blueprintData={blueprintData}
      onCopy={onCopy}
      enableFpsrSelect={enableFpsrSelect}
      path={path}
    />
  );
};
