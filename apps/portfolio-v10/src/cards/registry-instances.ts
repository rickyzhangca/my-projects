import type {
  ArticleCardContent,
  CoverCardContent,
  FolderCoverCardContent,
  Id1CardContent,
  ProfilePicCardContent,
  ProjectCardContent,
  StickyNoteCardContent,
  SwagCoverCardContent,
} from "./registry-content";
import type {
  AboutCardContent,
  ResumeData,
  StreetmapCardContent,
  TimecarCardContent,
} from "./registry-content-extra";
import type { InteractionPolicy } from "./registry-policies";

// ============================================================================
// Card Definition Types
// ============================================================================

/**
 * Base card instance interface - all cards have id, size, and content
 */
interface BaseCardInstance {
  id: string;
  size: {
    width?: number;
    height?: number;
  };
}

/**
 * Card instance for each kind
 */
export interface CoverCardInstance extends BaseCardInstance {
  content: CoverCardContent;
  kind: "cover";
}

export interface ArticleCardInstance extends BaseCardInstance {
  content: ArticleCardContent;
  kind: "article";
}

export interface FolderCoverCardInstance extends BaseCardInstance {
  content: FolderCoverCardContent;
  kind: "folder-cover";
}

export interface ProjectCardInstance extends BaseCardInstance {
  content: ProjectCardContent;
  kind: "project";
}

interface ResumeCardInstance extends BaseCardInstance {
  content: ResumeData;
  kind: "resume";
}

interface AboutCardInstance extends BaseCardInstance {
  content: AboutCardContent;
  kind: "about";
}

interface Id1CardInstance extends BaseCardInstance {
  content: Id1CardContent;
  kind: "id1";
}

export interface StickyNoteCardInstance extends BaseCardInstance {
  content: StickyNoteCardContent;
  kind: "stickynote";
}

interface ProfilePicCardInstance extends BaseCardInstance {
  content: ProfilePicCardContent;
  kind: "profilepic";
}

export interface FunProjectCardInstance extends BaseCardInstance {
  content: Record<string, never>;
  kind: "funproject";
}

export interface SwagCoverCardInstance extends BaseCardInstance {
  content: SwagCoverCardContent;
  kind: "swagcover";
}

interface StreetmapCardInstance extends BaseCardInstance {
  content: StreetmapCardContent;
  kind: "streetmap";
}

interface TimecarCardInstance extends BaseCardInstance {
  content: TimecarCardContent;
  kind: "timecar";
}

/**
 * Union of all card instances
 */
export type CardInstance =
  | ArticleCardInstance
  | FolderCoverCardInstance
  | CoverCardInstance
  | ProjectCardInstance
  | ResumeCardInstance
  | AboutCardInstance
  | Id1CardInstance
  | StickyNoteCardInstance
  | ProfilePicCardInstance
  | FunProjectCardInstance
  | SwagCoverCardInstance
  | StreetmapCardInstance
  | TimecarCardInstance;

/**
 * Card kind union type
 */
export type CardKind = CardInstance["kind"];

/** How the canvas treats a kind of card; `render-card.tsx` draws it. */
export interface LazyCardDefinition<K extends CardKind = CardKind> {
  interactionPolicy: InteractionPolicy;
  kind: K;
}
