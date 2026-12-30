// The home page's words without the canvas. Every route loads this file, so it
// repeats a few lines of the resume and About instead of importing them;
// home-intro.test.ts holds the two together.
export const HOME_INTRO =
  "I'm Ricky, a design engineer at GitHub. I work on design systems and tools for people who design and build software.";

export const HOME_WORK = [
  { company: "GitHub", title: "Senior Design Engineer" },
  { company: "Wealthsimple", title: "Design Engineer, Design System" },
  { company: "Mintlify", title: "Design Engineer" },
  { company: "RBC", title: "UX Engineer, AIOps" },
  { company: "Mosaic Manufacturing", title: "Product Designer" },
] as const;

export const HOME_WEBGPU_NOTE =
  "This site is a desk lit in real time with WebGPU, and the light is a big part of the design. Without WebGPU you get a simplified version, and without JavaScript only this text. To see the real one, or take a screenshot of it, use a desktop browser with WebGPU and a GPU, and wait for the desk to appear.";
