import { resumeData } from "@/cards/resume/resume-data";
import aboutContent from "@/content/about.md?raw";
import {
  articles,
  getArticleDate,
  getArticlePath,
} from "@/lib/articles/catalogue";
import { absoluteUrl, PROFILE_LINKS, SITE_NAME } from "@/lib/site";
import { mossProjects } from "@/scenes/data/moss-projects";

const RESUME_DATE = /\d{2}\/\d{4}|Current/gu;

/** From the first day at a company to the last; its roles are newest first. */
const getSpan = (caption: string) => {
  const dates = caption.match(RESUME_DATE) ?? [];
  return `${dates.at(-2)} – ${dates[1]}`;
};

const work = resumeData.experiences.map(
  ({ caption, company, title }) => `- ${company}: ${title}, ${getSpan(caption)}`
);

const writing = articles.flatMap(({ published, slug, translations }) =>
  translations.en
    ? `- [${translations.en.title}](${absoluteUrl(getArticlePath(slug, "en"))}): ${getArticleDate(published)}`
    : []
);

const projects = mossProjects.map(
  ({ summary, title, url }) => `- [${title}](${url}): ${summary}`
);

/** The site in plain text for language models, as https://llmstxt.org lays it out. */
export const getLlmsText = () => {
  const [, intro] = aboutContent.split("\n\n");
  return `${[
    `# ${SITE_NAME}`,
    `> ${intro}`,
    work.join("\n"),
    "## Writing",
    writing.join("\n"),
    "## Side projects",
    projects.join("\n"),
    "## Links",
    [
      `- [Resume](${absoluteUrl("/RickyZhang_Resume.pdf")})`,
      `- [GitHub](${PROFILE_LINKS.github})`,
      `- [LinkedIn](${PROFILE_LINKS.linkedin})`,
      `- [X](${PROFILE_LINKS.x})`,
    ].join("\n"),
  ].join("\n\n")}\n`;
};

/** A route with no page: prerendered into `/llms.txt`. */
export const loader = () =>
  new Response(getLlmsText(), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
