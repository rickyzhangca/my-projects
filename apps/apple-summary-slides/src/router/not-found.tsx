import { Link } from "react-router";

export const meta = () => [
  { title: "Not Found - Apple Summary Slides" },
  { content: "noindex", name: "robots" },
];

export default function NotFoundRoute() {
  return (
    <div className="flex flex-col items-center gap-3 p-16 text-center">
      <h2 className="text-xl font-medium">Page not found</h2>
      <Link
        className="text-blue-500 underline-offset-4 hover:underline"
        to="/all"
      >
        See all slides
      </Link>
    </div>
  );
}
