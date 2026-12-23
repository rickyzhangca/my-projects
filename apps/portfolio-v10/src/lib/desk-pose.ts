/**
 * Where a desk item has been put on screen without being moved on the desk:
 * thrown aside by the toy car, and lifted off the desk by the time machine's
 * camera. Both write the same style, so they do it here: a lifted item is
 * moved by who lifted it, which reads its pose, and gets that back after.
 */
export interface DeskPose {
  origin: string;
  transform: string;
}

interface Entry {
  isLifted: boolean;
  /** Its own inline style, given back once it is left alone. */
  own: DeskPose;
  pose: DeskPose | null;
}

const entries = new Map<HTMLElement, Entry>();

const getEntry = (root: HTMLElement) => {
  const known = entries.get(root);
  if (known) {
    return known;
  }
  const { transform, transformOrigin } = root.style;
  const entry: Entry = {
    isLifted: false,
    own: { origin: transformOrigin, transform },
    pose: null,
  };
  entries.set(root, entry);
  return entry;
};

const settle = (root: HTMLElement, { isLifted, own, pose }: Entry) => {
  if (isLifted) {
    return;
  }
  const { origin, transform } = pose ?? own;
  root.style.transformOrigin = origin;
  root.style.transform = transform;
  if (!pose) {
    entries.delete(root);
  }
};

/** Puts an item somewhere; null puts it back. */
export const poseDeskItem = (root: HTMLElement, pose: DeskPose | null) => {
  if (pose || entries.has(root)) {
    const entry = getEntry(root);
    entry.pose = pose;
    settle(root, entry);
  }
};

/** Where an item was put, or its own style. */
export const getDeskPose = (root: HTMLElement) => {
  const entry = entries.get(root);
  return entry ? (entry.pose ?? entry.own) : null;
};

/** Takes over an item's transform, about its own corner. */
export const liftDeskItem = (root: HTMLElement) => {
  const entry = getEntry(root);
  if (!entry.isLifted) {
    entry.isLifted = true;
    root.style.transformOrigin = "0 0";
  }
};

export const layDeskItem = (root: HTMLElement) => {
  const entry = entries.get(root);
  if (entry) {
    entry.isLifted = false;
    settle(root, entry);
  }
};
