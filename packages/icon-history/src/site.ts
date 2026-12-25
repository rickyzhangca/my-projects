/** What one archive's site says of itself: the rest is in its data. */
export interface Site {
  /** The name in the sidebar, titles and link previews. */
  name: string;
  /** The other archive's site, linked at the foot of the sidebar. */
  sibling: { name: string; url: string };
  /** The app the home page shows, whose icon also stands for each release: its bundle ID. */
  homeApp: string;
  /** The title of the page of icons only betas had, where the archive has betas. */
  betaOnlyTitle?: string;
  /** Whether its icons fill their pictures, as an iPhone's do; a Mac's have a margin. */
  edgeToEdge?: boolean;
  /** What an entry is when it is not an app, by App.kind: in a sentence, and as a card notes it. */
  kinds: Record<string, { noun: string; note: string }>;
  /** Where an icon was found, by Icon.origin. */
  origins: Record<string, string>;
}
