import { describe, expect, it } from "vite-plus/test";

import { resumeData } from "@/cards/resume/resume-data";
import { articles } from "@/lib/articles/catalogue";
import { mossProjects } from "@/scenes/data/moss-projects";

import { getLlmsText } from "./llms";

describe(getLlmsText, () => {
  const text = getLlmsText();

  it("opens with the name and a summary", () => {
    expect(text).toMatch(/^# Ricky Zhang\n\n> I'm Ricky, .+\n\n/u);
  });

  it("gives each company one span, from its first role to its last", () => {
    expect(text).toContain("Senior Design Engineer, 03/2026 – Current\n");
    expect(text).toContain("Product Designer, 05/2020 – 02/2023\n");
  });

  it("lists every article in English, and every project", () => {
    for (const { slug } of articles) {
      expect(text).toContain(`(https://rickyzhang.me/writing/en/${slug}): `);
    }
    for (const { url } of mossProjects) {
      expect(text).toContain(`(${url}): `);
    }

    expect(text).not.toMatch(/\p{Script=Han}/u);
  });

  it("leaves out the phone number and the address on the resume", () => {
    expect(text).not.toContain(resumeData.header.phone);
    expect(text).not.toContain(resumeData.header.email);
  });
});
