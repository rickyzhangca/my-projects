import { ArrowUpRightIcon } from "@phosphor-icons/react";
import { useAtomValue } from "jotai";
import { memo, useCallback, useState } from "react";

import type { ProjectCardContent } from "@/cards/registry";
import {
  getProjectPreview,
  getResponsiveImageSources,
} from "@/cards/responsive-image";
import { LAMP_LIFT } from "@/components/lighting/lamp/lamp-shadows";
import { LampSprite } from "@/components/lighting/lamp/lamp-sprite";
import { PaperLighting } from "@/components/lighting/paper/lit-paper";
import { deskLampAtom } from "@/context/atoms";
import { tw } from "@/lib/utils";

import { ProjectCaption } from "./project-card-caption";

/** Crisp physical darkroom photo print corner radius, in CSS px. */
const PRINT_RADIUS = 4;

const DEFAULT_CAPTION_DELAY_S = 0.08;

/**
 * The stylesheet shadow without the lamp, drawn by a pseudo-element under
 * the print's group rather than by each body, so the label's shadow never
 * falls on the print it belongs to.
 */
const PRINT_SHADOW =
  "before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:rounded-[inherit] before:shadow-3xl";

/**
 * How a print meets the desk under the lamp: a hairline of its cut edge and
 * the tight dark along it. Under both bodies too, so the two read as one
 * sheet; it depends on nothing that moves, so it is painted once.
 */
const PRINT_CONTACT = tw(
  "before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:rounded-[inherit] before:transition-opacity before:duration-300",
  "before:shadow-[0_0_0_0.5px_rgb(28_36_59/0.1),0_0.5px_3px_rgb(28_36_59/calc(0.22_+_0.3*var(--night)))]"
);

interface ProjectCardProps {
  captionDelay?: number;
  content: ProjectCardContent;
  isExpanded?: boolean;
  isFlying?: boolean;
  priority?: boolean;
}

const ProjectCardComponent = ({
  captionDelay = DEFAULT_CAPTION_DELAY_S,
  content,
  isExpanded = true,
  isFlying = false,
  priority = false,
}: ProjectCardProps) => {
  const [imageError, setImageError] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  const handleImageError = useCallback(() => setImageError(true), []);
  const handleImageLoad = useCallback(() => setImageLoaded(true), []);
  const showFullImage = isExpanded || isFlying || priority;
  const { src, srcSet } = showFullImage
    ? getResponsiveImageSources(content.image)
    : { src: getProjectPreview(content.image), srcSet: undefined };
  // Under the lamp every screenshot casts the lamp's shadow, laid out or
  // tucked; the fixed downward shadow would point a different way.
  const isLampOn = useAtomValue(deskLampAtom);
  const restingShadow = isLampOn
    ? tw(PRINT_CONTACT, isFlying && "before:opacity-0")
    : PRINT_SHADOW;

  return (
    <div
      className={tw(
        "flex h-full flex-col gap-1.5",
        isExpanded
          ? "[--print-frame:color-mix(in_oklab,#f4f4f1,#2b2b2a_var(--night-amount))]"
          : "[--print-frame:color-mix(in_oklab,#eaeae6,#2b2b2a_var(--night-amount))]"
      )}
    >
      {/*
       * One print: the label is a tab of the print's own frame, part of the
       * same sheet, so the two cast one shadow and move as one. The shadows
       * sit under both bodies in this isolated group, so neither shades the
       * other where they join.
       */}
      <div
        className={tw(
          "relative isolate flex flex-col items-start",
          !(isExpanded || isLampOn) &&
            "print-drop-shadow drop-shadow-[0_2px_6px_rgba(0,0,0,0.14)]"
        )}
        // No contact shadow: the lamp draws it as a box-shadow of the
        // border box, which here spans the blank corner beside the label.
        data-lamp-shadow={isExpanded ? LAMP_LIFT.card : LAMP_LIFT.screenshot}
      >
        <LampSprite outline="boxes" />
        {/* Isolated, so the lamp's canvas over the print stays under the label. */}
        <div className="relative isolate w-full rounded-[4px]">
          <div
            className={tw(
              "no-pan rounded-[4px] border-[5px] border-(--print-frame) bg-[color-mix(in_oklab,#f4f4f1,#161616_var(--night-amount))] transition-[border-color] duration-300",
              isExpanded && restingShadow
            )}
          >
            {imageError ? (
              <div className="text-foreground2 flex items-center justify-center p-12">
                No Image
              </div>
            ) : (
              <img
                alt={content.title}
                className={tw(
                  // FIXME: should support maintaining aspect ratio
                  "aspect-square w-full rounded-xs object-cover outline-1 -outline-offset-1 outline-black/5 transition-[opacity,filter] duration-300",
                  isExpanded
                    ? "brightness-[calc(1_-_0.14*var(--night))] contrast-[calc(1_+_0.03*var(--night))]"
                    : "brightness-[calc(0.92_-_0.14*var(--night))] saturate-[calc(0.96_-_0.08*var(--night))]",
                  imageLoaded ? "opacity-100" : "opacity-0"
                )}
                fetchPriority={showFullImage ? "auto" : "low"}
                height="200"
                loading={priority ? "eager" : "lazy"}
                onError={handleImageError}
                onLoad={handleImageLoad}
                src={src}
                srcSet={srcSet}
                width="200"
              />
            )}
          </div>
          <PaperLighting
            covered={!isExpanded || isFlying}
            kind="photo"
            radius={PRINT_RADIUS}
          />
        </div>
        {/* Rises over the frame's bottom edge, hiding the print's rounded corner there. */}
        <div
          className={tw(
            "no-pan relative -mt-[5px] flex items-center gap-3 rounded-b-[4px] bg-(--print-frame) px-3.5 py-2 text-[13px] text-[color-mix(in_oklab,#1f2633,#e4e4e1_var(--night-ink-amount))]",
            isExpanded && restingShadow
          )}
        >
          <span className="font-medium">{content.title}</span>
          {content.link?.url ? (
            <div className="flex items-center gap-1">
              <a
                className="no-drag text-accent flex items-center gap-1"
                href={content.link.url}
                rel="noopener noreferrer"
                target="_blank"
              >
                {content.link.icon ?? (
                  <ArrowUpRightIcon
                    weight={content.link.label ? "regular" : "bold"}
                  />
                )}
                {content.link.label ? (
                  <span className="text-xs">{content.link.label}</span>
                ) : null}
              </a>
            </div>
          ) : null}
          {/* The concave fillet where the tab's right side meets the print. */}
          <span
            aria-hidden="true"
            className="absolute top-[5px] left-full size-1 bg-[radial-gradient(circle_at_100%_100%,transparent_3.5px,var(--print-frame)_4px)]"
          />
        </div>
      </div>
      {content.description ? (
        <ProjectCaption
          captionDelay={captionDelay}
          description={content.description}
          isExpanded={isExpanded}
          isLampOn={isLampOn}
        />
      ) : null}
    </div>
  );
};

export const ProjectCard = memo(ProjectCardComponent);
