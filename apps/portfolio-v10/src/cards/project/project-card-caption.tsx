import { motion } from "motion/react";

import { LAMP_LIFT } from "@/components/lighting/lamp/lamp-shadows";
import { LampSprite } from "@/components/lighting/lamp/lamp-sprite";
import { tw } from "@/lib/utils";

const CAPTION_CLOSE_TRANSITION = {
  opacity: { duration: 0.08, ease: "easeOut" },
  y: { duration: 0.1, ease: "easeIn" },
} as const;

interface ProjectCaptionProps {
  captionDelay: number;
  description: string;
  isExpanded: boolean;
  isLampOn: boolean;
}

/** The note under a print: it rises in once the stack is laid out. */
export const ProjectCaption = ({
  captionDelay,
  description,
  isExpanded,
  isLampOn,
}: ProjectCaptionProps) => (
  <motion.div
    animate={{
      opacity: isExpanded ? 1 : 0,
      y: isExpanded ? 0 : -6,
    }}
    className="relative isolate"
    data-lamp-shadow={isExpanded ? LAMP_LIFT.caption : undefined}
    initial={false}
    transition={
      isExpanded
        ? {
            opacity: {
              delay: captionDelay + 0.03,
              duration: 0.2,
              ease: "easeOut",
            },
            y: {
              damping: 36,
              delay: captionDelay + 0.03,
              stiffness: 380,
              type: "spring",
            },
          }
        : CAPTION_CLOSE_TRANSITION
    }
  >
    {isExpanded ? <LampSprite outline="box" /> : null}
    <p
      className={tw(
        "no-pan text-foreground1/[calc(100%_-_10%*var(--night))] rounded-[3px] bg-[color-mix(in_oklab,#faf9f6,#151a24_var(--night-amount))] px-3.5 py-2.5 text-[13px] leading-relaxed ring-1 ring-[rgb(255_255_255/calc(0.06*var(--night)))]",
        isLampOn
          ? "shadow-[0_0.5px_3px_rgb(28_36_59/calc(0.2_+_0.3*var(--night)))]"
          : "shadow-2xl",
        isExpanded && "pointer-events-auto"
      )}
    >
      {description}
    </p>
  </motion.div>
);
