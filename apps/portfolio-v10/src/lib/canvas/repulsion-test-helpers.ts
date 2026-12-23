import { TEST_COVER_BOARD } from "@/test-utils/test-helpers";
import type { CanvasStackItem } from "@/types/canvas";

const COVER_SIZE = { height: 200, width: 200 };

// Helper to create minimal mock stack items
export const createMockGroup = (
  id: string,
  x: number,
  y: number,
  size = COVER_SIZE
): CanvasStackItem => ({
  cover: {
    content: { board: TEST_COVER_BOARD, company: "Test", logo: "" },
    id: `${id}-cover`,
    kind: "cover",
    size,
  },
  id,
  kind: "stack",
  position: { x, y },
  stack: [],
  zIndex: 1,
});
