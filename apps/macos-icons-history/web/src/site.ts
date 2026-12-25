import type { Site } from "@my-projects/icon-history/site";

export const site: Site = {
  name: "macOS Icon History",
  sibling: {
    name: "iOS Icon History",
    url: "https://ios-icon-history.rickyzhang.me",
  },
  homeApp: "com.apple.finder",
  betaOnlyTitle: "Mac app icons only seen in betas",
  kinds: {
    system: { noun: "system icon", note: "System icon (not an app bundle)" },
    widget: {
      noun: "Dashboard widget",
      note: "Dashboard widget (not an app bundle)",
    },
  },
  origins: {
    recovery:
      "The installer's own system / recoveryOS only (not installed on the Mac)",
    installer: "The Install app that delivers this release",
  },
};
