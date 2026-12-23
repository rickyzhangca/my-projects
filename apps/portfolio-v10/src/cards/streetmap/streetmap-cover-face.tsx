import type { StreetmapCardContent } from "@/cards/registry";
import { PANEL_HEIGHT, PANEL_WIDTH } from "@/lib/map/map-fold";

/**
 * The rest of the folded sheet peeking out under the cover, in px and deg:
 * sixteen layers of paper are never trimmed to one edge.
 */
const STACK_LAYERS = [
  { key: "deep", turn: 0.35, x: 1.4, y: 2.1 },
  { key: "middle", turn: -0.25, x: 1.9, y: 1.1 },
  { key: "near", turn: 0.15, x: 0.7, y: 1.5 },
] as const;

/** Paper grain: fractal noise, tiled. */
const PAPER_GRAIN = `url("data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><filter id="g"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0.2 0 0 0 0 0.15 0 0 0 0 0.05 0 0 0 1.6 -0.5"/></filter><rect width="96" height="96" filter="url(#g)"/></svg>'
)}")`;

/**
 * The folded map as it lies on the desk: the edges of the sheets under the
 * cover, and the printed cover on card stock.
 */
export const StreetmapCoverFace = ({
  content,
}: {
  content: StreetmapCardContent;
}) => (
  <>
    {/* The folded sheet under the cover: its layers never quite line up. */}
    {STACK_LAYERS.map((layer) => (
      <div
        aria-hidden
        className="absolute inset-0 rounded-[1px] bg-[linear-gradient(135deg,#f6f2e7,#e6dfcd)] shadow-[0_0_0_0.5px_rgba(60,48,30,0.22)] brightness-[calc(1_-_0.42*var(--night))]"
        key={layer.key}
        style={{
          transform: `translate(${layer.x}px, ${layer.y}px) rotate(${layer.turn}deg)`,
        }}
      />
    ))}
    <div className="absolute inset-0 overflow-hidden rounded-[1px] bg-[#ffd21f] shadow-[0_0_0_0.5px_rgba(0,0,0,0.1)]">
      <img
        alt="Tiny Toronto street map"
        className="pointer-events-none h-full w-full select-none"
        decoding="async"
        draggable={false}
        height={PANEL_HEIGHT}
        sizes={`${PANEL_WIDTH}px`}
        src={content.cover}
        srcSet={`${content.cover2x} 240w, ${content.cover} 360w`}
        width={PANEL_WIDTH}
      />
      {/* Card stock: a fine grain, and a sheet that bulges a little. */}
      <div
        aria-hidden
        className="absolute inset-0 opacity-[0.07]"
        style={{ backgroundImage: PAPER_GRAIN, backgroundSize: "96px" }}
      />
      <div
        aria-hidden
        className="absolute inset-0 bg-[linear-gradient(160deg,rgba(255,255,255,0.14),rgba(255,255,255,0)_38%,rgba(0,0,0,0)_62%,rgba(40,28,10,0.08))]"
      />
      {/* Fold edges: the left and the bottom round over, the right is cut. */}
      <div
        aria-hidden
        className="absolute inset-y-0 left-0 w-[3px] bg-[linear-gradient(90deg,rgba(40,28,10,0.22),rgba(255,255,255,0.22)_55%,rgba(255,255,255,0))]"
      />
      <div
        aria-hidden
        className="absolute inset-x-0 bottom-0 h-[4px] bg-[linear-gradient(0deg,rgba(40,28,10,0.24),rgba(40,28,10,0.06)_45%,rgba(255,255,255,0.12)_70%,rgba(255,255,255,0))]"
      />
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 h-[2px] bg-[linear-gradient(180deg,rgba(255,255,255,0.3),rgba(255,255,255,0))]"
      />
      <div
        aria-hidden
        className="absolute inset-y-0 right-0 w-px bg-[rgba(40,28,10,0.14)]"
      />
    </div>
  </>
);
