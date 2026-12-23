import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { chromium } from "@playwright/test";

import { createLaminateTile } from "../src/components/lighting/desk/desk-laminate-tile.ts";
import { TOTAL_FLOATS } from "../src/components/lighting/desk/desk-shadow-plane-entrance.ts";
import {
  type LaminateReliefRequest,
  renderLaminateRelief,
} from "./compare-bakes-page.ts";
import { loadShader } from "./shaders.ts";

const PAGE = "https://compare-bakes.test/";
const ALBEDO = /LAMINATE_DAY_ALBEDO = vec3f\(([\d.]+)/u;
const root = fileURLToPath(new URL("..", import.meta.url));

/** The app works its laminate out; the comparison wants it as a picture. */
const writeLaminate = () => {
  const { data, size } = createLaminateTile();
  const folder = join(root, "test-results", "compare-bakes");
  const path = join(folder, "desk-laminate.webp");
  const rgb = Buffer.alloc(size * size * 3);
  for (let i = 0; i < size * size; i += 1) {
    rgb.set(data.subarray(i * 4, i * 4 + 3), i * 3);
  }
  mkdirSync(folder, { recursive: true });
  execFileSync("cwebp", ["-quiet", "-lossless", "-o", path, "--", "-"], {
    input: Buffer.concat([Buffer.from(`P6\n${size} ${size}\n255\n`), rgb]),
  });
  return path;
};

export const prepareRelief = async (oak: boolean, lights: number[][]) => {
  const material = oak ? "white-oak" : "desk-laminate";
  const path = oak
    ? join(root, "src/assets/desk/white-oak.webp")
    : writeLaminate();
  const shader = await loadShader("desk/desk-shadow-shader");
  const albedo = Number(shader.match(ALBEDO)?.[1]);
  if (!(albedo > 0)) {
    throw new Error("Could not read desk albedo");
  }
  if (
    lights.some((light) => light.length !== 3 || !light.every(Number.isFinite))
  ) {
    throw new Error("Expected --light x,y,z");
  }
  return {
    material,
    path,
    request: { albedo, lights, oak, shader, totalFloats: TOTAL_FLOATS },
  };
};

export const renderChromium = async (
  path: string,
  request: LaminateReliefRequest
) => {
  const browser = await chromium.launch({
    args: ["--enable-unsafe-webgpu", "--enable-gpu", "--ignore-gpu-blocklist"],
  });
  try {
    const page = await browser.newPage();
    // WebGPU needs a secure context: an https page served from here.
    await page.route(PAGE, (route) =>
      route.fulfill({
        body: "<!doctype html><title>compare</title>",
        contentType: "text/html",
      })
    );
    await page.goto(PAGE);
    const frames = await page.evaluate(renderLaminateRelief, {
      ...request,
      surface: { image: readFileSync(path).toString("base64") },
    });
    return frames.map((frame) => Float32Array.from(frame));
  } finally {
    await browser.close();
  }
};
