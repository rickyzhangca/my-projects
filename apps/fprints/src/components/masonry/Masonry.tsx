import { Children } from "react";
import type { ReactNode } from "react";

interface MasonryProps {
  columns: number;
  children: ReactNode;
}

/** Deals its children out over equal columns, left to right. */
export const Masonry = ({ columns, children }: MasonryProps) => {
  // oxlint-disable-next-line react/no-react-children -- pages mix lists with cards that may be missing
  const items = Children.toArray(children);
  return (
    <div className="flex w-full gap-4">
      {Array.from({ length: columns }, (_, column) => (
        <div key={column} className="flex w-0 flex-1 flex-col gap-4">
          {items.filter((_item, index) => index % columns === column)}
        </div>
      ))}
    </div>
  );
};
