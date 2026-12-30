export const EMAIL = "ricky.zhang@queensu.ca";
export const CONTENT = {
  email: EMAIL,
  links: {
    github: "https://github.com/rickyzhangca",
    linkedin: "https://www.linkedin.com/in/ricky-zhang/",
    twitter: "https://x.com/rickyrickyriri",
  },
};

export const mockClipboard = (writeText: (text: string) => Promise<void>) => {
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText },
  });
};
