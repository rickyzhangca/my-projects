import { screenView } from "./map-coords";
import type { Viewer } from "./map-coords";
import { metresPerPx } from "./tile-index";
import type { TileIndex } from "./tile-index";
import { loadIndex } from "./transit-data";
import type { Mode, TransitIndex } from "./transit-data";
import { drawMode } from "./transit-draw";
import { TransitGL } from "./transit-gl";
import type { View } from "./transit-gl";
import { createModeData, fetchNear, upload } from "./transit-mode";
import type { ModeData } from "./transit-mode";
import { MAX_GROUPS } from "./transit-shaders";
import { ORDER, rgba, STYLES } from "./transit-style";

// The transit layers over the drawn map (subway and LRT, streetcar, regional trains), drawn on the GPU as a custom layer of the map,
// every frame the map draws, from scripts/transit.py's data: sharp at any zoom, nothing to wait for while zooming.
// Each mode loads the chunks of its data near the view.

export type TransitMode = Mode;

export class Transit {
  private readonly viewer: Viewer;
  private readonly world: number;
  /** Map metres per map px. */
  private readonly mpp: number;
  private readonly base: string;
  private readonly onFailed: (mode: Mode) => void;
  private readonly id = "transit";
  private gl: TransitGL | null = null;
  private readonly data = new Map<Mode, ModeData>();
  private on = new Set<Mode>();
  private destroyed = false;

  constructor(
    viewer: Viewer,
    tiles: TileIndex,
    onFailed: (mode: Mode) => void
  ) {
    this.viewer = viewer;
    this.world = tiles.meta.world;
    this.mpp = metresPerPx(tiles.meta);
    this.base = new URL(tiles.base, location.href).href;
    this.onFailed = onFailed;
    this.addLayer();
    // When the WebGL context is lost and back, MapLibre rebuilds its style without custom layers.
    viewer.on("style.load", this.addLayer);
    void this.load();
  }

  /** Which modes show. */
  show(on: Record<Mode, boolean>) {
    this.on = new Set(ORDER.filter((m) => on[m]));
    if (!this.gl) {
      this.failAll();
      return;
    }
    // Loaded, but from data without this mode.
    if (this.data.size) {
      for (const m of this.on) {
        if (!this.data.has(m)) {
          this.onFailed(m);
        }
      }
    }
    this.redraw();
  }

  destroy() {
    this.destroyed = true;
    this.viewer.off("style.load", this.addLayer);
    // (No style while the context is lost.)
    if (Boolean(this.viewer.style) && this.viewer.getLayer(this.id)) {
      this.viewer.removeLayer(this.id);
    }
  }

  private async load() {
    let index: TransitIndex;
    try {
      index = await loadIndex(this.base);
    } catch {
      this.failAll();
      return;
    }
    for (const mode of ORDER) {
      const modeIndex = index.modes[mode];
      if (!modeIndex) {
        if (this.on.has(mode)) {
          this.onFailed(mode);
        }
        continue;
      }
      this.data.set(mode, createModeData(modeIndex));
    }
    for (const [mode, d] of this.data) {
      for (const [i, g] of d.index.lines.slice(0, MAX_GROUPS).entries()) {
        d.colours.set(rgba(g.colour ?? STYLES[mode].colour), i * 4);
        d.dashed[i] = g.state === "building" ? 1 : 0;
      }
    }
    this.redraw();
  }

  /** Over everything else drawn in the map. MapLibre calls onAdd with its context. */
  private readonly addLayer = () => {
    if (this.viewer.getLayer(this.id)) {
      return;
    }
    this.viewer.addLayer({
      id: this.id,
      type: "custom",
      renderingMode: "2d",
      onAdd: (_map, gl) => {
        this.start(gl);
      },
      render: () => {
        this.draw();
      },
    });
  };

  /** (Re)creates the GPU side: at first, and when the context comes back after being lost. */
  private start(gl: WebGLRenderingContext | WebGL2RenderingContext) {
    this.gl = gl instanceof WebGL2RenderingContext ? new TransitGL(gl) : null;
    for (const d of this.data.values()) {
      d.lines = undefined;
      d.links = undefined;
      d.stops = undefined;
      d.dirty = true;
    }
  }

  private failAll() {
    for (const mode of this.on) {
      this.onFailed(mode);
    }
  }

  private redraw() {
    if (!this.destroyed) {
      this.viewer.triggerRepaint();
    }
  }

  private view(): View {
    const { x0, y0, k, w, h, dpr } = screenView(this.viewer, this.world);
    return { origin: [x0, y0], k, size: [w, h], dpr };
  }

  /** Asks for the mode's chunks near the view. */
  private fetch(mode: Mode, d: ModeData, view: View) {
    fetchNear(
      this.base,
      d,
      view,
      () => {
        this.redraw();
      },
      () => {
        if (this.on.has(mode) && !this.destroyed) {
          this.onFailed(mode);
        }
      }
    );
  }

  private draw() {
    const { gl } = this;
    if (!gl || this.destroyed || gl.gl.isContextLost() || this.on.size === 0) {
      return;
    }
    const view = this.view();
    gl.begin();
    for (const mode of ORDER) {
      const d = this.data.get(mode);
      if (!d || !this.on.has(mode)) {
        continue;
      }
      this.fetch(mode, d, view);
      if (d.dirty) {
        upload(gl, d);
      }
      drawMode(gl, mode, d, view, this.mpp);
    }
  }
}
