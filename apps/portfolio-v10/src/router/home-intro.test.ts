import { describe, expect, it } from "vite-plus/test";

import { resumeData } from "@/cards/resume/resume-data";
import aboutContent from "@/content/about.md?raw";

import { HOME_INTRO, HOME_WORK } from "./home-intro";

describe("the home page's words without the canvas", () => {
  it("opens as About does", () => {
    expect(aboutContent.split("\n\n")[1]).toBe(HOME_INTRO);
  });

  it("lists the resume's work", () => {
    expect(HOME_WORK).toStrictEqual(
      resumeData.experiences.map(({ company, title }) => ({ company, title }))
    );
  });
});
