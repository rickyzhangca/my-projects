import { PROFILE_LINKS, SITE_NAME } from "@/lib/site";

import { HOME_INTRO, HOME_WEBGPU_NOTE, HOME_WORK } from "./home-intro";

// Phosphor's SpinnerIcon (regular weight), inlined: the icon component would
// bring all six weights into every route's first load.
const SPINNER_PATH =
  "M136,32V64a8,8,0,0,1-16,0V32a8,8,0,0,1,16,0Zm37.25,58.75a8,8,0,0,0,5.66-2.35l22.63-22.62a8,8,0,0,0-11.32-11.32L167.6,77.09a8,8,0,0,0,5.65,13.66ZM224,120H192a8,8,0,0,0,0,16h32a8,8,0,0,0,0-16Zm-45.09,47.6a8,8,0,0,0-11.31,11.31l22.62,22.63a8,8,0,0,0,11.32-11.32ZM128,184a8,8,0,0,0-8,8v32a8,8,0,0,0,16,0V192A8,8,0,0,0,128,184ZM77.09,167.6,54.46,190.22a8,8,0,0,0,11.32,11.32L88.4,178.91A8,8,0,0,0,77.09,167.6ZM72,128a8,8,0,0,0-8-8H32a8,8,0,0,0,0,16H64A8,8,0,0,0,72,128ZM65.78,54.46A8,8,0,0,0,54.46,65.78L77.09,88.4A8,8,0,0,0,88.4,77.09Z";

// The canvas is client-only, so this placeholder is all that prerendered HTML
// holds for the home page. Its words and links tell crawlers and readers
// without JavaScript who Ricky is and what they are missing.
export function PortfolioLoading({ leaving }: { leaving: boolean }) {
  return (
    <main
      aria-busy={!leaving}
      aria-hidden={leaving || undefined}
      className={`text-foreground2 fixed inset-0 flex flex-col items-center overflow-y-auto p-6 transition-[opacity,transform] duration-300 ease-out ${
        leaving ? "scale-95 opacity-0" : ""
      }`}
    >
      {/* Nothing shows on a normal load; a slow one gets a spinner and the
          words after three seconds (motion.css). */}
      <svg
        aria-hidden="true"
        className="portfolio-spinner mt-auto shrink-0"
        fill="currentColor"
        height={24}
        viewBox="0 0 256 256"
        width={24}
      >
        <path d={SPINNER_PATH} />
      </svg>
      <p className="sr-only">Opening Ricky’s portfolio…</p>
      <div className="portfolio-intro text-foreground1 mt-6 mb-auto flex max-w-md flex-col gap-4 text-sm">
        <p className="font-semibold">{SITE_NAME}</p>
        <p>{HOME_INTRO}</p>
        <ul>
          {HOME_WORK.map(({ company, title }) => (
            <li key={company}>
              {company}: {title}
            </li>
          ))}
        </ul>
        <p>{HOME_WEBGPU_NOTE}</p>
        <nav aria-label="Site index">
          <ul className="flex flex-wrap gap-x-4 gap-y-2">
            <li>
              <a
                className="underline underline-offset-4"
                href="/RickyZhang_Resume.pdf"
              >
                Resume
              </a>
            </li>
            <li>
              <a
                className="underline underline-offset-4"
                href={PROFILE_LINKS.github}
              >
                GitHub
              </a>
            </li>
            <li>
              <a
                className="underline underline-offset-4"
                href={PROFILE_LINKS.linkedin}
              >
                LinkedIn
              </a>
            </li>
            <li>
              <a
                className="underline underline-offset-4"
                href={PROFILE_LINKS.x}
              >
                X
              </a>
            </li>
          </ul>
        </nav>
      </div>
    </main>
  );
}
