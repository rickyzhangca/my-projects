import { isRouteErrorResponse, useRouteError } from "react-router";

/** What a route that fails to load (or does not exist) shows instead. */
export function ErrorBoundary() {
  const error = useRouteError();
  const notFound = isRouteErrorResponse(error) && error.status === 404;
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-8 text-center">
      <h1 className="text-3xl font-medium">
        {notFound ? "Article not found" : "This page couldn’t load"}
      </h1>
      <p className="text-foreground2">
        {notFound
          ? "Return to the portfolio to find an article in the Thoughts folder."
          : "Return to the portfolio or reload to retry."}
      </p>
      <a className="bg-foreground1 rounded-full px-5 py-3 text-white" href="/">
        Return to portfolio
      </a>
    </main>
  );
}
